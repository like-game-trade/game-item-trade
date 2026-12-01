// src/routes/item.js  —— 道具管理（全部仅管理员）
const express = require('express');
const router = express.Router();

const { executeQuery, withTransaction, sql } = require('../config/db');
const { authRequired, requireRole } = require('../middleware/auth');
const { ok, HttpError } = require('../utils/respond');
const { requireFields, toText, toNumber, toInt } = require('../utils/validate');
const { addToBackpack } = require('../services/tradeService');

router.use(authRequired, requireRole('admin'));

function parseItemPayload(body) {
    requireFields(body, ['item_name', 'seller', 'category_name', 'price', 'stock']);
    return {
        itemName: toText(body.item_name, '道具名称', { max: 100 }),
        seller: toText(body.seller, '出售者', { max: 50 }),
        category: toText(body.category_name, '分类', { max: 50 }),
        price: toNumber(body.price, '售价', { min: 0, max: 100000000 }),
        stock: toInt(body.stock, '库存', { min: 0, max: 99999 })
    };
}

async function listItems() {
    return executeQuery('SELECT * FROM game_items ORDER BY item_id DESC');
}

// 查询全部
router.get('/', async (req, res) => {
    const keyword = typeof req.query.keyword === 'string' ? req.query.keyword.trim() : '';
    const hasPage = req.query.page !== undefined;

    // 兼容旧调用（如交易管理里的道具下拉框）：不传 page 时仍返回数组
    if (!hasPage) {
        const items = keyword
            ? await executeQuery(
                'SELECT * FROM game_items WHERE item_name LIKE @keyword ORDER BY item_id DESC',
                { keyword: `%${keyword}%` }
            )
            : await listItems();
        return ok(res, items);
    }

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const pageSize = Math.min(50, Math.max(1, Number.parseInt(req.query.pageSize, 10) || 10));
    const startRow = (page - 1) * pageSize + 1;
    const endRow = page * pageSize;
    const where = keyword ? 'WHERE item_name LIKE @keyword' : '';
    const params = keyword ? { keyword: `%${keyword}%` } : {};

    const countRows = await executeQuery(`SELECT COUNT(*) AS total FROM game_items ${where}`, params);
    const total = Number(countRows[0].total);

    const rows = await executeQuery(
        `WITH numbered AS (
            SELECT *, ROW_NUMBER() OVER (ORDER BY item_id DESC) AS row_num
            FROM game_items ${where}
        )
        SELECT * FROM numbered WHERE row_num BETWEEN @startRow AND @endRow`,
        { ...params, startRow, endRow }
    );

    const list = rows.map((row) => {
        const item = { ...row };
        delete item.row_num;
        return item;
    });

    ok(res, {
        list,
        total,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
        keyword
    });
});


// 搜索
router.get('/search', async (req, res) => {
    const keyword = typeof req.query.keyword === 'string' ? req.query.keyword.trim() : '';
    if (!keyword) return ok(res, await listItems());
    const items = await executeQuery(
        'SELECT * FROM game_items WHERE item_name LIKE @keyword ORDER BY item_id DESC',
        { keyword: `%${keyword}%` }
    );
    ok(res, items);
});

// 新增
router.post('/', async (req, res) => {
    const data = parseItemPayload(req.body);
    await executeQuery(
        `INSERT INTO game_items (item_name, seller, category_name, price, stock, owner_type, source_type)
         VALUES (@name, @seller, @category, @price, @stock, 'admin', 'admin')`,
        { name: data.itemName, seller: data.seller, category: data.category, price: data.price, stock: data.stock }
    );
    ok(res, await listItems(), '上架成功');
});

// 管理员下架（先处理关联数据，避免外键报错）
router.delete('/admin/remove/:item_id', async (req, res) => {
    const itemId = toInt(req.params.item_id, '道具ID', { min: 1 });

    const message = await withTransaction(async (transaction, bind) => {
        const result = await bind(transaction.request(), { id: { value: itemId, type: sql.Int } })
            .query('SELECT * FROM game_items WITH (UPDLOCK, HOLDLOCK) WHERE item_id = @id');
        const item = result.recordset[0];
        if (!item) throw new HttpError(404, '道具不存在');

        if (item.owner_type === 'player' && item.owner_id) {
            await addToBackpack(transaction, bind, Number(item.owner_id), item.item_name, item.category_name, Number(item.stock));
        }

        await bind(transaction.request(), { id: { value: itemId, type: sql.Int } })
            .query('DELETE FROM restock_records WHERE item_id = @id');
        await bind(transaction.request(), { id: { value: itemId, type: sql.Int } })
            .query('UPDATE trade_records SET item_id = NULL WHERE item_id = @id');
        await bind(transaction.request(), { id: { value: itemId, type: sql.Int } })
            .query('DELETE FROM game_items WHERE item_id = @id');

        return item.owner_type === 'player' ? '已下架，道具已退回玩家背包' : '已下架';
    });

    ok(res, await listItems(), message);
});

// 编辑
router.put('/:item_id', async (req, res) => {
    const itemId = toInt(req.params.item_id, '道具ID', { min: 1 });
    const data = parseItemPayload(req.body);

    const existing = await executeQuery('SELECT item_id FROM game_items WHERE item_id = @id', { id: itemId });
    if (existing.length === 0) throw new HttpError(404, '道具不存在');

    await executeQuery(
        `UPDATE game_items
         SET item_name = @name, seller = @seller, category_name = @category,
             price = @price, stock = @stock
         WHERE item_id = @id`,
        { id: itemId, name: data.itemName, seller: data.seller, category: data.category, price: data.price, stock: data.stock }
    );
    ok(res, await listItems(), '更新成功');
});

// 删除（无退回逻辑，仅管理员）
router.delete('/:item_id', async (req, res) => {
    const itemId = toInt(req.params.item_id, '道具ID', { min: 1 });

    await withTransaction(async (transaction, bind) => {
        const result = await bind(transaction.request(), { id: { value: itemId, type: sql.Int } })
            .query('SELECT item_id FROM game_items WITH (UPDLOCK, HOLDLOCK) WHERE item_id = @id');
        if (result.recordset.length === 0) throw new HttpError(404, '道具不存在');

        await bind(transaction.request(), { id: { value: itemId, type: sql.Int } })
            .query('DELETE FROM restock_records WHERE item_id = @id');
        await bind(transaction.request(), { id: { value: itemId, type: sql.Int } })
            .query('UPDATE trade_records SET item_id = NULL WHERE item_id = @id');
        await bind(transaction.request(), { id: { value: itemId, type: sql.Int } })
            .query('DELETE FROM game_items WHERE item_id = @id');
    });

    ok(res, await listItems(), '下架成功');
});

module.exports = router;

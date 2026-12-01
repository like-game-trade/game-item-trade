// src/routes/trade.js —— 交易与补货记录（仅管理员）
const express = require('express');
const router = express.Router();

const { executeQuery, withTransaction, sql } = require('../config/db');
const { authRequired, requireRole } = require('../middleware/auth');
const { ok, HttpError } = require('../utils/respond');
const { requireFields, toInt, toText } = require('../utils/validate');
const tradeService = require('../services/tradeService');

router.use(authRequired, requireRole('admin'));

async function listTradeRecords() {
    return executeQuery('SELECT * FROM trade_records ORDER BY record_id DESC');
}

async function listRestockRecords() {
    return executeQuery('SELECT * FROM restock_records ORDER BY restock_id DESC');
}

// ========== 出售记录 ==========
router.get('/', async (req, res) => {
    ok(res, await listTradeRecords());
});

// ========== 管理员代售（与玩家购买走同一事务逻辑：扣买家金币 + 进背包） ==========
router.post('/', async (req, res) => {
    requireFields(req.body, ['item_id']);

    let buyerId = null;
    if (req.body.buyer_id !== undefined && req.body.buyer_id !== '') {
        buyerId = toInt(req.body.buyer_id, '购买者ID', { min: 1 });
    } else {
        requireFields(req.body, ['buyer']);
        const keyword = toText(req.body.buyer, '购买者', { max: 50 });
        const rows = await executeQuery(
            'SELECT player_id FROM players WHERE player_account = @keyword OR player_name = @keyword',
            { keyword }
        );
        if (rows.length === 0) throw new HttpError(404, '购买者不存在');
        buyerId = rows[0].player_id;
    }

    const result = await tradeService.purchase({
        buyerId,
        itemId: req.body.item_id,
        quantity: req.body.quantity
    });

    ok(res, { records: await listTradeRecords(), newGold: result.newGold }, '出售成功');
});

// ========== 补货记录 ==========
router.get('/restock', async (req, res) => {
    ok(res, await listRestockRecords());
});

// ========== 管理员补货（直接加库存 + 写日志） ==========
router.put('/restock/:item_id', async (req, res) => {
    const itemId = toInt(req.params.item_id, '道具ID', { min: 1 });
    const qty = toInt(req.body.quantity === undefined ? 1 : req.body.quantity, '补货数量', { min: 1, max: 9999 });

    await withTransaction(async (transaction, bind) => {
        const result = await bind(transaction.request(), { id: { value: itemId, type: sql.Int } })
            .query('SELECT * FROM game_items WITH (UPDLOCK, HOLDLOCK) WHERE item_id = @id');
        const item = result.recordset[0];
        if (!item) throw new HttpError(404, '道具不存在');

        await bind(transaction.request(), {
            id: { value: itemId, type: sql.Int },
            num: { value: qty, type: sql.Int }
        }).query('UPDATE game_items SET stock = stock + @num WHERE item_id = @id');

        await bind(transaction.request(), {
            item_id: { value: itemId, type: sql.Int },
            item_name: { value: item.item_name, type: sql.NVarChar(100) },
            restock_date: { value: new Date().toISOString().slice(0, 10), type: sql.Date },
            quantity: { value: qty, type: sql.Int },
            admin_id: { value: req.user.id, type: sql.Int }
        }).query(`INSERT INTO restock_records (item_id, item_name, restock_date, quantity, admin_id, operator_type)
                  VALUES (@item_id, @item_name, @restock_date, @quantity, @admin_id, 'admin')`);
    });

    ok(res, await listRestockRecords(), '补货成功');
});

module.exports = router;

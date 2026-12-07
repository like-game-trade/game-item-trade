// src/routes/player.js
const express = require('express');
const bcrypt = require('bcryptjs');
const router = express.Router();

const { executeQuery, withTransaction, sql } = require('../config/db');
const { signToken, authRequired, requireRole, requireSelf } = require('../middleware/auth');
const { ok, HttpError } = require('../utils/respond');
const { requireFields, toText, toInt } = require('../utils/validate');
const tradeService = require('../services/tradeService');
const mailService = require('../services/mailService');

const playerOnly = [authRequired, requireRole('player')];

// ========== 注册（公开） ==========
router.post('/register', async (req, res) => {
    requireFields(req.body, ['player_account', 'player_pwd', 'player_name']);
    const account = toText(req.body.player_account, '账号', { min: 2, max: 20 });
    const pwd = toText(req.body.player_pwd, '密码', { min: 6, max: 50 });
    const name = toText(req.body.player_name, '姓名', { min: 1, max: 20 });
    if (!/^[A-Za-z0-9_]+$/.test(account)) throw new HttpError(400, '账号只能包含字母、数字、下划线');

    const exist = await executeQuery('SELECT player_id FROM players WHERE player_account = @account', { account });
    if (exist.length > 0) throw new HttpError(409, '该账号已被注册');

    const hashed = bcrypt.hashSync(pwd, bcrypt.genSaltSync(10));

    // 建号 + 发放新手大礼包必须在同一事务内，避免出现「有账号但没礼包」的中间状态
    const playerId = await withTransaction(async (transaction, bind) => {
        const inserted = await bind(transaction.request(), {
            account: { value: account, type: sql.VarChar(50) },
            pwd: { value: hashed, type: sql.VarChar(255) },
            name: { value: name, type: sql.NVarChar(20) }
        }).query(`INSERT INTO players (player_account, player_pwd, player_name, gold)
                  OUTPUT INSERTED.player_id
                  VALUES (@account, @pwd, @name, 10000)`);

        const newPlayerId = inserted.recordset[0].player_id;
        await mailService.createStarterMail(transaction, bind, newPlayerId);
        return newPlayerId;
    });

    ok(res, { player_id: playerId }, '注册成功');
});

// ========== 登录（公开） ==========
router.post('/login', async (req, res) => {
    requireFields(req.body, ['player_account', 'player_pwd']);
    const account = toText(req.body.player_account, '账号', { min: 1, max: 50 });
    const pwd = String(req.body.player_pwd);

    const rows = await executeQuery('SELECT * FROM players WHERE player_account = @account', { account });
    if (rows.length === 0) throw new HttpError(401, '账号或密码错误');

    const player = rows[0];
    if (!bcrypt.compareSync(pwd, player.player_pwd)) throw new HttpError(401, '账号或密码错误');

    const token = signToken({ id: player.player_id, role: 'player', name: player.player_name });
    ok(res, {
        token,
        player_id: player.player_id,
        player_account: player.player_account,
        player_name: player.player_name,
        gold: player.gold
    }, '登录成功');
});

// ========== 当前登录玩家的信息（用于刷新金币） ==========
router.get('/me', playerOnly, async (req, res) => {
    const rows = await executeQuery(
        'SELECT player_id, player_account, player_name, gold FROM players WHERE player_id = @id',
        { id: req.user.id }
    );
    if (rows.length === 0) throw new HttpError(404, '玩家不存在');
    ok(res, rows[0]);
});

// ========== 我的道具 ==========
router.get('/my-items/:player_id', playerOnly, requireSelf(), async (req, res) => {
    const items = await executeQuery(
        `SELECT * FROM game_items
         WHERE owner_id = @id AND owner_type = 'player'
         ORDER BY item_id DESC`,
        { id: req.user.id }
    );
    ok(res, items);
});

// ========== 编辑我上架的道具（校验归属） ==========
router.put('/items/:item_id', playerOnly, async (req, res) => {
    requireFields(req.body, ['item_name', 'category_name', 'price', 'stock']);
    const result = await tradeService.updatePlayerItem({
        playerId: req.user.id,
        itemId: req.params.item_id,
        itemName: req.body.item_name,
        categoryName: req.body.category_name,
        price: req.body.price,
        stock: req.body.stock
    });
    ok(res, result, '修改成功');
});

// ========== 我的交易记录（按 buyer_id，兼容历史数据） ==========
router.get('/my-trades/:player_id', playerOnly, requireSelf(), async (req, res) => {
    const rows = await executeQuery(
        `SELECT tr.*
         FROM trade_records tr
         WHERE tr.buyer_id = @id
            OR (tr.buyer_id IS NULL AND tr.buyer = (SELECT player_name FROM players WHERE player_id = @id))
         ORDER BY tr.record_id DESC`,
        { id: req.user.id }
    );
    ok(res, rows);
});

// ========== 商城列表 ==========
router.get('/shop/:player_id', playerOnly, requireSelf(), async (req, res) => {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const pageSize = Math.min(50, Math.max(1, Number.parseInt(req.query.pageSize, 10) || 10));
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const startRow = (page - 1) * pageSize + 1;
    const endRow = page * pageSize;

    const conditions = ["stock > 0", "NOT (owner_id = @id AND owner_type = 'player')"];
    const params = { id: req.user.id };
    if (category) {
        conditions.push('category_name = @category');
        params.category = category;
    }
    const where = conditions.join(' AND ');

    const countRows = await executeQuery(`SELECT COUNT(*) AS total FROM game_items WHERE ${where}`, params);
    const total = Number(countRows[0].total);

    const rows = await executeQuery(
        `WITH numbered AS (
            SELECT *, ROW_NUMBER() OVER (
                ORDER BY CASE WHEN category_name = @favorite THEN 0 ELSE 1 END, item_id DESC
            ) AS row_num
            FROM game_items
            WHERE ${where}
        )
        SELECT * FROM numbered WHERE row_num BETWEEN @startRow AND @endRow`,
        { ...params, favorite: '宝物', startRow, endRow }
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
        category
    });
});


// ========== 购买（buyer_id 以 token 为准） ==========
router.post('/buy', playerOnly, async (req, res) => {
    requireFields(req.body, ['item_id']);
    if (req.body.buyer_id !== undefined && Number(req.body.buyer_id) !== req.user.id) {
        throw new HttpError(403, '只能购买给自己');
    }
    const result = await tradeService.purchase({
        buyerId: req.user.id,
        itemId: req.body.item_id,
        quantity: req.body.quantity
    });
    ok(res, result, '购买成功');
});

// ========== 我的背包 ==========
router.get('/backpack/:player_id', playerOnly, requireSelf(), async (req, res) => {
    const items = await executeQuery(
        `SELECT * FROM player_backpack
         WHERE player_id = @id AND quantity > 0
         ORDER BY backpack_id DESC`,
        { id: req.user.id }
    );
    ok(res, items);
});

// ========== 从背包上架 ==========
router.post('/backpack/sell', playerOnly, async (req, res) => {
    requireFields(req.body, ['backpack_id', 'price', 'stock']);
    const result = await tradeService.sellFromBackpack({
        playerId: req.user.id,
        backpackId: req.body.backpack_id,
        price: req.body.price,
        stock: req.body.stock
    });
    ok(res, result, '上架成功');
});

// ========== 取消上架（退回背包） ==========
router.delete('/backpack/unsell/:item_id', playerOnly, async (req, res) => {
    const result = await tradeService.unsell({
        playerId: req.user.id,
        itemId: req.params.item_id
    });
    ok(res, result, '已取消上架，道具已退回背包');
});

// ========== 补货（从背包扣减） ==========
router.put('/restock/:item_id', playerOnly, async (req, res) => {
    const result = await tradeService.restock({
        playerId: req.user.id,
        itemId: req.params.item_id,
        quantity: req.body.quantity
    });
    ok(res, result, '补货成功');
});

module.exports = router;

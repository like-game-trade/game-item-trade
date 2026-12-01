// src/routes/player.js
const express = require('express');
const bcrypt = require('bcryptjs');
const router = express.Router();

const { executeQuery } = require('../config/db');
const { signToken, authRequired, requireRole, requireSelf } = require('../middleware/auth');
const { ok, HttpError } = require('../utils/respond');
const { requireFields, toText, toInt } = require('../utils/validate');
const tradeService = require('../services/tradeService');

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
    await executeQuery(
        `INSERT INTO players (player_account, player_pwd, player_name, gold)
         VALUES (@account, @pwd, @name, 10000)`,
        { account, pwd: hashed, name }
    );
    ok(res, undefined, '注册成功');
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
    const items = await executeQuery(
        `SELECT * FROM game_items
         WHERE stock > 0
           AND NOT (owner_id = @id AND owner_type = 'player')
         ORDER BY item_id DESC`,
        { id: req.user.id }
    );
    ok(res, items);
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

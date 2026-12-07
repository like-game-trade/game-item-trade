// src/routes/admin.js
const express = require('express');
const bcrypt = require('bcryptjs');
const router = express.Router();

const { executeQuery } = require('../config/db');
const { signToken, authRequired, requireRole } = require('../middleware/auth');
const { ok, HttpError } = require('../utils/respond');
const { requireFields, toText } = require('../utils/validate');
const { deletePlayer } = require('../services/tradeService');
const mailService = require('../services/mailService');

const adminOnly = [authRequired, requireRole('admin')];

// ========== 创建管理员（必须由已登录管理员调用） ==========
router.post('/register', adminOnly, async (req, res) => {
    requireFields(req.body, ['admin_account', 'admin_pwd', 'admin_name']);
    const account = toText(req.body.admin_account, '管理员账号', { min: 2, max: 50 });
    const pwd = toText(req.body.admin_pwd, '密码', { min: 6, max: 50 });
    const name = toText(req.body.admin_name, '姓名', { min: 1, max: 20 });

    const exist = await executeQuery('SELECT id FROM admin WHERE admin_account = @account', { account });
    if (exist.length > 0) throw new HttpError(409, '该管理员账号已存在');

    const hashed = bcrypt.hashSync(pwd, bcrypt.genSaltSync(10));
    await executeQuery(
        `INSERT INTO admin (admin_account, admin_pwd, admin_name, role)
         VALUES (@account, @pwd, @name, 'admin')`,
        { account, pwd: hashed, name }
    );
    ok(res, undefined, '管理员创建成功');
});

// ========== 登录 ==========
router.post('/login', async (req, res) => {
    requireFields(req.body, ['admin_account', 'admin_pwd']);
    const account = toText(req.body.admin_account, '账号', { min: 1, max: 50 });
    const pwd = String(req.body.admin_pwd);

    const rows = await executeQuery('SELECT * FROM admin WHERE admin_account = @account', { account });
    if (rows.length === 0) throw new HttpError(401, '账号或密码错误');

    const admin = rows[0];
    if (!bcrypt.compareSync(pwd, admin.admin_pwd)) throw new HttpError(401, '账号或密码错误');
    if (admin.role !== 'admin') throw new HttpError(403, '该账号没有管理员权限');

    const token = signToken({ id: admin.id, role: 'admin', name: admin.admin_name });
    ok(res, {
        token,
        id: admin.id,
        admin_account: admin.admin_account,
        admin_name: admin.admin_name,
        role: 'admin'
    }, '登录成功');
});

// ========== 管理员发信（可多选玩家，玩家侧发件人显示「系统管理员」） ==========
router.post('/mail/send', adminOnly, async (req, res) => {
    const result = await mailService.sendAdminMail(req.body);
    ok(res, result, `邮件已发送给 ${result.sent} 位玩家`);
});

// ========== 玩家列表 ==========
router.get('/players', adminOnly, async (req, res) => {
    const players = await executeQuery(
        `SELECT player_id, player_account, player_name, gold, created_at
         FROM players ORDER BY player_id DESC`
    );
    ok(res, players);
});

// ========== 注销玩家（事务） ==========
router.delete('/players/:player_id', adminOnly, async (req, res) => {
    const result = await deletePlayer(req.params.player_id);
    ok(res, { players: result.players }, `玩家「${result.playerName}」已注销（交易记录已保留）`);
});

module.exports = router;

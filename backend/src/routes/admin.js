// src/routes/admin.js
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { executeQuery } = require('../config/db');

// ========== 注册接口（支持管理员/玩家） ==========
router.post('/register', async (req, res) => {
    try {
        const { admin_account, admin_pwd, admin_name, role = 'admin' } = req.body;

        if (!admin_account || !admin_pwd || !admin_name) {
            return res.status(400).json({
                code: 400,
                message: '所有字段均为必填项'
            });
        }

        // 检查账号是否已存在
        const existUsers = await executeQuery(
            'SELECT * FROM admin WHERE admin_account = @account',
            { account: admin_account }
        );

        if (existUsers.length > 0) {
            return res.status(409).json({
                code: 409,
                message: '该账号已被注册'
            });
        }

        // 密码加密
        const salt = bcrypt.genSaltSync(10);
        const hashedPwd = bcrypt.hashSync(admin_pwd, salt);

        // 插入用户（带角色）
        await executeQuery(
            `INSERT INTO admin (admin_account, admin_pwd, admin_name, role) 
             VALUES (@account, @pwd, @name, @role)`,
            {
                account: admin_account,
                pwd: hashedPwd,
                name: admin_name,
                role: role
            }
        );

        res.json({
            code: 200,
            message: '注册成功'
        });

    } catch (err) {
        console.error('注册失败:', err);
        res.status(500).json({
            code: 500,
            message: '服务器内部错误'
        });
    }
});

// ========== 登录接口 ==========
router.post('/login', async (req, res) => {
    try {
        const { admin_account, admin_pwd } = req.body;

        if (!admin_account || !admin_pwd) {
            return res.status(400).json({
                code: 400,
                message: '账号和密码不能为空'
            });
        }

        const users = await executeQuery(
            'SELECT * FROM admin WHERE admin_account = @account',
            { account: admin_account }
        );

        if (users.length === 0) {
            return res.json({
                code: 401,
                message: '账号不存在'
            });
        }

        const admin = users[0];

        // 密码比对
        const isMatch = bcrypt.compareSync(admin_pwd, admin.admin_pwd);

        if (!isMatch) {
            return res.json({
                code: 401,
                message: '密码错误'
            });
        }

        // 登录成功（返回角色信息）
        res.json({
            code: 200,
            message: '登录成功',
            data: {
                id: admin.id,
                admin_account: admin.admin_account,
                admin_name: admin.admin_name,
                role: admin.role || 'admin'  // 返回角色
            }
        });

    } catch (err) {
        console.error('登录失败:', err);
        res.status(500).json({
            code: 500,
            message: '服务器内部错误'
        });
    }
});
// ========== 管理员获取所有玩家列表 ==========
router.get('/players', async (req, res) => {
    try {
        const players = await executeQuery(
            `SELECT player_id, player_account, player_name, gold, created_at 
            FROM players 
            ORDER BY player_id DESC`
        );
        res.json({ code: 200, data: players });
    } catch (err) {
        console.error('获取玩家列表失败:', err);
        res.status(500).json({ code: 500, message: err.message });
    }
});

// ========== 注销玩家 ==========
router.delete('/players/:player_id', async (req, res) => {
    try {
        const { player_id } = req.params;
        const pid = parseInt(player_id);

        // 检查玩家是否存在
        const players = await executeQuery(
            'SELECT * FROM players WHERE player_id = @id',
            { id: pid }
        );

        if (players.length === 0) {
            return res.status(404).json({ code: 404, message: '玩家不存在' });
        }

        const player = players[0];

        // 1. 查出该玩家上架的所有道具
        const playerItems = await executeQuery(
            `SELECT item_id FROM game_items 
             WHERE owner_id = @id AND owner_type = 'player'`,
            { id: pid }
        );

        // 2. 删除这些道具关联的补货记录（补货记录是操作日志，随道具一起删）
        for (const row of playerItems) {
            await executeQuery(
                'DELETE FROM restock_records WHERE item_id = @id',
                { id: row.item_id }
            );
        }

        // 3. 交易记录保留，但要把 item_id 置空（避免外键冲突）
        //    使用 UPDATE 而不是 DELETE，保留历史记录
        for (const row of playerItems) {
            await executeQuery(
                'UPDATE trade_records SET item_id = NULL WHERE item_id = @id',
                { id: row.item_id }
            );
        }

        // 4. 删除该玩家上架的所有道具
        await executeQuery(
            `DELETE FROM game_items 
             WHERE owner_id = @id AND owner_type = 'player'`,
            { id: pid }
        );

        // 5. 清空该玩家的背包
        await executeQuery(
            'DELETE FROM player_backpack WHERE player_id = @id',
            { id: pid }
        );

        // 6. 删除玩家账号
        await executeQuery(
            'DELETE FROM players WHERE player_id = @id',
            { id: pid }
        );

        // 返回最新玩家列表
        const allPlayers = await executeQuery(
            `SELECT player_id, player_account, player_name, gold, created_at 
             FROM players ORDER BY player_id DESC`
        );

        res.json({
            code: 200,
            message: `玩家「${player.player_name}」已注销（交易记录已保留）`,
            data: allPlayers
        });
    } catch (err) {
        console.error('注销玩家失败:', err);
        res.status(500).json({ code: 500, message: err.message });
    }
});

module.exports = router;
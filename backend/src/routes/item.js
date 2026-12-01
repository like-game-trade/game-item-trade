// src/routes/item.js
const express = require('express');
const router = express.Router();
const { executeQuery } = require('../config/db');

// 查询所有道具
router.get('/', async (req, res) => {
    try {
        const items = await executeQuery('SELECT * FROM game_items ORDER BY item_id DESC');
        res.json({ code: 200, data: items });
    } catch (err) {
        console.error('查询道具失败:', err);
        res.status(500).json({ code: 500, message: err.message });
    }
});

// 搜索道具
router.get('/search', async (req, res) => {
    try {
        const { keyword } = req.query;
        if (!keyword || keyword.trim() === '') {
            const items = await executeQuery('SELECT * FROM game_items ORDER BY item_id DESC');
            return res.json({ code: 200, data: items });
        }
        const items = await executeQuery(
            'SELECT * FROM game_items WHERE item_name LIKE @keyword ORDER BY item_id DESC',
            { keyword: `%${keyword.trim()}%` }
        );
        res.json({ code: 200, data: items });
    } catch (err) {
        console.error('搜索失败:', err);
        res.status(500).json({ code: 500, message: err.message });
    }
});

// 新增道具
router.post('/', async (req, res) => {
    try {
        const { item_name, seller, category_name, price, stock } = req.body;
        if (!item_name || !seller || !category_name || price === undefined || stock === undefined) {
            return res.status(400).json({ code: 400, message: '所有字段均为必填项' });
        }
        await executeQuery(
            `INSERT INTO game_items (item_name, seller, category_name, price, stock) 
             VALUES (@name, @seller, @category, @price, @stock)`,
            { name: item_name, seller, category: category_name, price: parseFloat(price), stock: parseInt(stock) }
        );
        const items = await executeQuery('SELECT * FROM game_items ORDER BY item_id DESC');
        res.json({ code: 200, message: '上架成功', data: items });
    } catch (err) {
        console.error('上架失败:', err);
        res.status(500).json({ code: 500, message: err.message });
    }
});

// 编辑道具
router.put('/:item_id', async (req, res) => {
    try {
        const { item_id } = req.params;
        const { item_name, seller, category_name, price, stock } = req.body;
        await executeQuery(
            `UPDATE game_items SET 
                item_name = @name, seller = @seller, category_name = @category, 
                price = @price, stock = @stock 
             WHERE item_id = @id`,
            { id: parseInt(item_id), name: item_name, seller, category: category_name, price: parseFloat(price), stock: parseInt(stock) }
        );
        const items = await executeQuery('SELECT * FROM game_items ORDER BY item_id DESC');
        res.json({ code: 200, message: '更新成功', data: items });
    } catch (err) {
        console.error('更新失败:', err);
        res.status(500).json({ code: 500, message: err.message });
    }
});

// 删除道具
router.delete('/:item_id', async (req, res) => {
    try {
        const { item_id } = req.params;
        await executeQuery('DELETE FROM game_items WHERE item_id = @id', { id: parseInt(item_id) });
        const items = await executeQuery('SELECT * FROM game_items ORDER BY item_id DESC');
        res.json({ code: 200, message: '下架成功', data: items });
    } catch (err) {
        console.error('下架失败:', err);
        res.status(500).json({ code: 500, message: err.message });
    }
});

// ========== 管理员下架道具（支持退回玩家背包） ==========
router.delete('/admin/remove/:item_id', async (req, res) => {
    try {
        const { item_id } = req.params;

        // 查道具
        const items = await executeQuery(
            'SELECT * FROM game_items WHERE item_id = @id',
            { id: parseInt(item_id) }
        );

        if (items.length === 0) {
            return res.status(404).json({ code: 404, message: '道具不存在' });
        }

        const item = items[0];

        // 如果是玩家上架的道具 → 退回背包
        if (item.owner_type === 'player' && item.owner_id) {
            const existBackpack = await executeQuery(
                `SELECT * FROM player_backpack 
                 WHERE player_id = @player_id AND item_name = @name`,
                { player_id: item.owner_id, name: item.item_name }
            );

            if (existBackpack.length > 0) {
                await executeQuery(
                    `UPDATE player_backpack SET quantity = quantity + @num 
                     WHERE backpack_id = @id`,
                    { id: existBackpack[0].backpack_id, num: item.stock }
                );
            } else {
                await executeQuery(
                    `INSERT INTO player_backpack (player_id, item_name, category_name, quantity) 
                     VALUES (@player_id, @name, @category, @num)`,
                    {
                        player_id: item.owner_id,
                        name: item.item_name,
                        category: item.category_name,
                        num: item.stock
                    }
                );
            }
        }

        //  先删补货记录，再删道具
        await executeQuery(
            'DELETE FROM restock_records WHERE item_id = @id',
            { id: parseInt(item_id) }
        );

        // 从商城删除
        await executeQuery('DELETE FROM game_items WHERE item_id = @id', { id: parseInt(item_id) });

        // 返回最新道具列表
        const allItems = await executeQuery('SELECT * FROM game_items ORDER BY item_id DESC');
        res.json({
            code: 200,
            message: item.owner_type === 'player' ? '已下架，道具已退回玩家背包' : '已下架',
            data: allItems
        });
    } catch (err) {
        console.error('管理员下架失败:', err);
        res.status(500).json({ code: 500, message: err.message });
    }
});

module.exports = router;
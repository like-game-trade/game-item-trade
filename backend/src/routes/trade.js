// src/routes/trade.js
const express = require('express');
const router = express.Router();
const { executeQuery } = require('../config/db');

// ========== 出售记录 ==========

// 获取所有出售记录
router.get('/', async (req, res) => {
    try {
        const records = await executeQuery(
            'SELECT * FROM trade_records ORDER BY record_id DESC'
        );
        res.json({ code: 200, data: records });
    } catch (err) {
        console.error('获取出售记录失败:', err);
        res.status(500).json({ code: 500, message: err.message });
    }
});

// 出售道具（支持数量）
router.post('/', async (req, res) => {
    try {
        const { item_id, buyer, quantity = 1 } = req.body;

        if (!item_id || !buyer) {
            return res.status(400).json({ code: 400, message: '道具ID和购买者不能为空' });
        }

        const num = parseInt(quantity);
        if (num < 1) {
            return res.status(400).json({ code: 400, message: '数量必须大于0' });
        }

        // 查询道具
        const items = await executeQuery(
            'SELECT * FROM game_items WHERE item_id = @id',
            { id: parseInt(item_id) }
        );
        if (items.length === 0) {
            return res.status(404).json({ code: 404, message: '道具不存在' });
        }
        const item = items[0];

        if (item.stock < num) {
            return res.status(400).json({ code: 400, message: `库存不足，当前库存：${item.stock}` });
        }

        // 记录出售（带数量）
        const sellDate = new Date().toISOString().split('T')[0];
        await executeQuery(
            `INSERT INTO trade_records (item_id, item_name, buyer, sell_date, quantity) 
             VALUES (@item_id, @item_name, @buyer, @sell_date, @quantity)`,
            {
                item_id: parseInt(item_id),
                item_name: item.item_name,
                buyer: buyer.trim(),
                sell_date: sellDate,
                quantity: num
            }
        );

        // 扣减库存
        await executeQuery(
            'UPDATE game_items SET stock = stock - @num WHERE item_id = @id',
            { id: parseInt(item_id), num: num }
        );

        const records = await executeQuery('SELECT * FROM trade_records ORDER BY record_id DESC');
        res.json({ code: 200, message: '出售成功', data: records });
    } catch (err) {
        console.error('出售失败:', err);
        res.status(500).json({ code: 500, message: err.message });
    }
});

// ========== 补货记录 ==========

// 获取所有补货记录
router.get('/restock', async (req, res) => {
    try {
        const records = await executeQuery(
            'SELECT * FROM restock_records ORDER BY restock_id DESC'
        );
        res.json({ code: 200, data: records });
    } catch (err) {
        console.error('获取补货记录失败:', err);
        res.status(500).json({ code: 500, message: err.message });
    }
});

// 补货操作（支持数量）
router.put('/restock/:item_id', async (req, res) => {
    try {
        const { item_id } = req.params;
        const { quantity = 1 } = req.body;

        const num = parseInt(quantity);
        if (num < 1) {
            return res.status(400).json({ code: 400, message: '数量必须大于0' });
        }

        const items = await executeQuery(
            'SELECT * FROM game_items WHERE item_id = @id',
            { id: parseInt(item_id) }
        );
        if (items.length === 0) {
            return res.status(404).json({ code: 404, message: '道具不存在' });
        }
        const item = items[0];

        // 增加库存
        await executeQuery(
            'UPDATE game_items SET stock = stock + @num WHERE item_id = @id',
            { id: parseInt(item_id), num: num }
        );

        // 记录补货（带数量）
        const restockDate = new Date().toISOString().split('T')[0];
        await executeQuery(
            `INSERT INTO restock_records (item_id, item_name, restock_date, quantity) 
             VALUES (@item_id, @item_name, @restock_date, @quantity)`,
            {
                item_id: parseInt(item_id),
                item_name: item.item_name,
                restock_date: restockDate,
                quantity: num
            }
        );

        const records = await executeQuery('SELECT * FROM restock_records ORDER BY restock_id DESC');
        res.json({ code: 200, message: '补货成功', data: records });
    } catch (err) {
        console.error('补货失败:', err);
        res.status(500).json({ code: 500, message: err.message });
    }
});

module.exports = router;
// src/routes/category.js
const express = require('express');
const router = express.Router();
const { executeQuery } = require('../config/db');

router.get('/', async (req, res) => {
    try {
        const categories = await executeQuery('SELECT * FROM game_categories ORDER BY cate_id');
        res.json({ code: 200, data: categories });
    } catch (err) {
        res.status(500).json({ code: 500, message: err.message });
    }
});

router.post('/', async (req, res) => {
    try {
        const { cate_name, cate_desc } = req.body;
        if (!cate_name) return res.status(400).json({ code: 400, message: '分类名称不能为空' });
        await executeQuery('INSERT INTO game_categories (cate_name, cate_desc) VALUES (@name, @desc)',
            { name: cate_name, desc: cate_desc || '' });
        const categories = await executeQuery('SELECT * FROM game_categories ORDER BY cate_id');
        res.json({ code: 200, message: '新增成功', data: categories });
    } catch (err) {
        res.status(500).json({ code: 500, message: err.message });
    }
});

router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        await executeQuery('DELETE FROM game_categories WHERE cate_id = @id', { id });
        const categories = await executeQuery('SELECT * FROM game_categories ORDER BY cate_id');
        res.json({ code: 200, message: '删除成功', data: categories });
    } catch (err) {
        res.status(500).json({ code: 500, message: err.message });
    }
});

module.exports = router;
// src/routes/category.js —— 分类管理
const express = require('express');
const router = express.Router();

const { executeQuery } = require('../config/db');
const { authRequired, requireRole } = require('../middleware/auth');
const { ok, HttpError } = require('../utils/respond');
const { requireFields, toText, toInt } = require('../utils/validate');

async function listCategories() {
    return executeQuery('SELECT * FROM game_categories ORDER BY cate_id');
}

// 登录即可读（玩家上架时也要选分类）
router.get('/', authRequired, async (req, res) => {
    ok(res, await listCategories());
});

// 仅管理员新增
router.post('/', authRequired, requireRole('admin'), async (req, res) => {
    requireFields(req.body, ['cate_name']);
    const name = toText(req.body.cate_name, '分类名称', { max: 50 });
    const desc = req.body.cate_desc ? toText(req.body.cate_desc, '描述', { max: 200 }) : '';

    const exist = await executeQuery('SELECT cate_id FROM game_categories WHERE cate_name = @name', { name });
    if (exist.length > 0) throw new HttpError(409, '该分类已存在');

    await executeQuery('INSERT INTO game_categories (cate_name, cate_desc) VALUES (@name, @desc)', { name, desc });
    ok(res, await listCategories(), '新增成功');
});

// 仅管理员删除；分类下还有道具时拒绝
router.delete('/:id', authRequired, requireRole('admin'), async (req, res) => {
    const cateId = toInt(req.params.id, '分类ID', { min: 1 });

    const rows = await executeQuery('SELECT * FROM game_categories WHERE cate_id = @id', { id: cateId });
    const category = rows[0];
    if (!category) throw new HttpError(404, '分类不存在');

    const used = await executeQuery(
        'SELECT COUNT(*) AS total FROM game_items WHERE category_name = @name',
        { name: category.cate_name }
    );
    if (Number(used[0].total) > 0) {
        throw new HttpError(409, `该分类下还有 ${used[0].total} 件道具，无法删除`);
    }

    await executeQuery('DELETE FROM game_categories WHERE cate_id = @id', { id: cateId });
    ok(res, await listCategories(), '删除成功');
});

module.exports = router;

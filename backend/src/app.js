// src/app.js
require('./config/env'); // 加载 backend/.env（无该文件时沿用系统环境变量）
const express = require('express');
const cors = require('cors');

const { getPool } = require('./config/db');
const { HttpError, fail } = require('./utils/respond');

const adminRoutes = require('./routes/admin');
const itemRoutes = require('./routes/item');
const categoryRoutes = require('./routes/category');
const tradeRoutes = require('./routes/trade');
const playerRoutes = require('./routes/player');
const mailRoutes = require('./routes/mail');

const app = express();
const PORT = Number(process.env.PORT || 3000);

// 跨域
// 只放行本机来源（localhost / 127.0.0.1 / ::1），端口不限：
// Vite 端口被占用时会自动切到 5174、5175…，写死端口会导致浏览器 CORS 直接拦截
const localOrigin = (origin, callback) => {
    if (!origin) return callback(null, true);
    try {
        const hostname = new URL(origin).hostname;
        if (['localhost', '127.0.0.1', '::1', '[::1]'].includes(hostname)) {
            return callback(null, true);
        }
    } catch (err) {
        // 非法 Origin 走下面拒绝分支
    }
    return callback(null, false);
};

app.use(cors({
    origin: localOrigin,
    credentials: true
}));

app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true }));

// 访问日志
app.use((req, res, next) => {
    console.log(`[${new Date().toLocaleString()}] ${req.method} ${req.url}`);
    next();
});

// 路由
app.use('/api/admin', adminRoutes);
// 注意：category 必须挂在 /api/item 之前，否则会被 item 路由的管理员中间件拦截
app.use('/api/item/category', categoryRoutes);
app.use('/api/item', itemRoutes);
app.use('/api/trade', tradeRoutes);
app.use('/api/player', playerRoutes);
app.use('/api/mail', mailRoutes);

// 健康检查
app.get('/api/health', (req, res) => {
    res.json({ code: 200, message: '服务运行正常' });
});

// 404
app.use((req, res) => fail(res, 404, '接口不存在'));

// 全局错误处理：4xx 返回业务提示，5xx 只返回通用文案（不泄露 SQL/堆栈）
app.use((err, req, res, next) => {
    if (err instanceof HttpError) {
        return fail(res, err.status, err.message);
    }
    if (err && err.type === 'entity.parse.failed') {
        return fail(res, 400, '请求体不是合法的 JSON');
    }
    console.error('❌ 未捕获错误:', err);
    return fail(res, 500, '服务器内部错误');
});

async function startServer() {
    try {
        console.log('🔗 正在连接数据库...');
        await getPool();
        app.listen(PORT, () => {
            console.log(`🚀 服务器已启动: http://localhost:${PORT}`);
            console.log(`🎮 道具管理API: http://localhost:${PORT}/api/item`);
            console.log(`📂 分类管理API: http://localhost:${PORT}/api/item/category`);
            console.log(`💰 交易管理API: http://localhost:${PORT}/api/trade`);
            console.log(`👤 管理员API: http://localhost:${PORT}/api/admin`);
            console.log(`🧍 玩家API:   http://localhost:${PORT}/api/player`);
        });
    } catch (err) {
        console.error('❌ 数据库连接失败，服务器启动中止:', err.message);
        process.exit(1);
    }
}

startServer();

module.exports = app;

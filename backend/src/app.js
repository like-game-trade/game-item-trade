// src/app.js
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');

// ✅ 引入数据库连接池
const { getPool } = require('./config/db');

// 路由引入
const adminRoutes = require('./routes/admin');
const itemRoutes = require('./routes/item');
const categoryRoutes = require('./routes/category');
const tradeRoutes = require('./routes/trade');
const playerRoutes = require('./routes/player');

const app = express();
const PORT = 3000;

// 跨域配置
app.use(cors({
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true
}));

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// 日志中间件
app.use((req, res, next) => {
    console.log(`[${new Date().toLocaleString()}] ${req.method} ${req.url}`);
    next();
});

// 路由注册
app.use('/api/admin', adminRoutes);
app.use('/api/item', itemRoutes);
app.use('/api/item/category', categoryRoutes);
app.use('/api/trade', tradeRoutes);
app.use('/api/player', playerRoutes);

// 健康检查
app.get('/api/health', (req, res) => {
    res.json({ code: 200, message: '服务运行正常' });
});

// 全局错误处理
app.use((err, req, res, next) => {
    console.error('全局错误:', err);
    res.status(500).json({
        code: 500,
        message: '服务器内部错误'
    });
});

// ✅ 先连接数据库，再启动服务器
async function startServer() {
    try {
        console.log('🔗 正在连接数据库...');
        await getPool();
        console.log('✅ SQL Server 数据库连接成功');

        app.listen(PORT, () => {
            console.log(`🚀 服务器已启动: http://localhost:${PORT}`);
            console.log(`🎮 道具管理API: http://localhost:${PORT}/api/item`);
            console.log(`📂 分类管理API: http://localhost:${PORT}/api/item/category`);
            console.log(`💰 交易管理API: http://localhost:${PORT}/api/trade`);
            console.log(`👤 管理员API: http://localhost:${PORT}/api/admin`);
        });
    } catch (err) {
        console.error('❌ 数据库连接失败，服务器启动中止:', err.message);
        process.exit(1);
    }
}

startServer();
// src/config/db.js
// 数据库连接（SQL Server）+ 参数绑定 + 事务封装

require('./env'); // 读取 backend/.env（无该文件时沿用系统环境变量）
const sql = require('mssql');

// 数据库账号与口令只从环境变量读取（见 backend/.env.example），源码中不留明文
const { DB_USER, DB_PASSWORD } = process.env;
const missingEnvKeys = [];
if (!DB_USER) missingEnvKeys.push('DB_USER');
if (!DB_PASSWORD) missingEnvKeys.push('DB_PASSWORD');
if (missingEnvKeys.length) {
    throw new Error('缺少数据库配置：' + missingEnvKeys.join('、') + '，请将 backend/.env.example 复制为 backend/.env 并填写后重启服务');
}

const dbConfig = {
    user: DB_USER,
    password: DB_PASSWORD,
    server: process.env.DB_SERVER || 'localhost',
    database: process.env.DB_NAME || 'game_trade_db',
    port: Number(process.env.DB_PORT || 1433),
    options: {
        encrypt: false,
        trustServerCertificate: true,
        enableArithAbort: true
    },
    pool: {
        max: 10,
        min: 0,
        idleTimeoutMillis: 30000
    }
};

let pool = null;

async function getPool() {
    if (pool) {
        try {
            await pool.request().query('SELECT 1');
            return pool;
        } catch (err) {
            pool = null;
        }
    }
    pool = await sql.connect(dbConfig);
    console.log('✅ SQL Server 数据库连接成功 (' + dbConfig.database + ')');
    return pool;
}

// 把 { key: value } 或 { key: { value, type } } 绑定到 mssql Request
function bind(request, params) {
    Object.keys(params || {}).forEach((key) => {
        const raw = params[key];
        if (raw && typeof raw === 'object' && !(raw instanceof Date) && 'value' in raw) {
            request.input(key, raw.type || sql.NVarChar, raw.value);
            return;
        }
        if (typeof raw === 'string') {
            request.input(key, sql.NVarChar, raw);
        } else if (typeof raw === 'number') {
            request.input(key, Number.isInteger(raw) ? sql.Int : sql.Decimal(18, 2), raw);
        } else if (typeof raw === 'boolean') {
            request.input(key, sql.Bit, raw);
        } else if (raw instanceof Date) {
            request.input(key, sql.DateTime, raw);
        } else {
            request.input(key, sql.NVarChar, raw);
        }
    });
    return request;
}

async function executeQuery(query, params = {}) {
    const connection = await getPool();
    const request = bind(connection.request(), params);
    const result = await request.query(query);
    return result.recordset;
}

// 事务封装：handler(transaction, bind) 抛错自动回滚
async function withTransaction(handler) {
    const connection = await getPool();
    const transaction = new sql.Transaction(connection);
    try {
        await transaction.begin(sql.ISOLATION_LEVEL.READ_COMMITTED);
    } catch (err) {
        await transaction.begin();
    }
    try {
        const result = await handler(transaction, bind);
        await transaction.commit();
        return result;
    } catch (err) {
        try {
            await transaction.rollback();
        } catch (rollbackErr) {
            // 事务可能已被 SQL Server 回滚，忽略
        }
        throw err;
    }
}

module.exports = { getPool, executeQuery, withTransaction, bind, sql, dbConfig };

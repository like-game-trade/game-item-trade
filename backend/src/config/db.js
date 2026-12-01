// src/config/db.js
const sql = require('mssql');

const dbConfig = {
    user: 'sa',
    password: '123456',           
    server: 'localhost',
    database: 'game_trade_db',    
    port: 1433,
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
    try {
        if (pool) {
            const check = await pool.request().query('SELECT 1');
            return pool;
        }
        pool = await sql.connect(dbConfig);
        console.log('✅ SQL Server 数据库连接成功 (game_trade_db)');
        return pool;
    } catch (err) {
        console.error('❌ 数据库连接失败:', err.message);
        throw err;
    }
}

async function executeQuery(query, params = {}) {
    const pool = await getPool();
    const request = pool.request();

    Object.keys(params).forEach(key => {
        const value = params[key];
        if (typeof value === 'string') {
            request.input(key, sql.NVarChar, value);
        } else if (typeof value === 'number') {
            request.input(key, sql.Int, value);
        } else if (typeof value === 'boolean') {
            request.input(key, sql.Bit, value);
        } else if (value instanceof Date) {
            request.input(key, sql.DateTime, value);
        } else {
            request.input(key, sql.NVarChar, value);
        }
    });

    const result = await request.query(query);
    return result.recordset;
}

module.exports = {
    getPool,
    executeQuery,
    sql
};
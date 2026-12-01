// test-db.js
const sql = require('mssql');

// ⚠️ 请将下面的密码改为您 SQL Server 的实际密码
const config = {
    user: 'sa',
    password: '123456',        
    server: 'localhost',
    database: 'book_manage_db',
    port: 1433,
    options: {
        encrypt: false,
        trustServerCertificate: true,
        enableArithAbort: true
    }
};

async function test() {
    console.log('🔍 正在尝试连接数据库...');
    try {
        const pool = await sql.connect(config);
        console.log('✅ 数据库连接成功！');
        
        // 测试查询
        const result = await pool.request().query('SELECT 1 as test');
        console.log('✅ 查询测试成功:', result.recordset);
        
        // 检查表是否存在
        const tables = await pool.request().query(`
            SELECT TABLE_NAME 
            FROM INFORMATION_SCHEMA.TABLES 
            WHERE TABLE_TYPE = 'BASE TABLE'
        `);
        console.log('📋 当前数据库中的表:', tables.recordset.map(r => r.TABLE_NAME).join(', '));
        
        await sql.close();
        console.log('✅ 连接已关闭');
    } catch (err) {
        console.error('❌ 连接失败:', err.message);
        console.error('详细错误:', err);
    }
}

test();
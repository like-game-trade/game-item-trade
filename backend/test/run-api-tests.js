// test/run-api-tests.js
// 纯 Node 实现（无测试框架），对运行中的后端做端到端回归：
//   node test/run-api-tests.js
// 前置：后端已启动（默认 http://localhost:3000），且已执行 db/01_security_and_integrity.sql

require('../src/config/env'); // 读取 backend/.env，避免在源码里写死数据库口令
const http = require('http');

const BASE = { host: 'localhost', port: Number(process.env.TEST_PORT || 3000) };
let passed = 0;
let failed = 0;
const failures = [];

function request(method, path, { body, token } = {}) {
    return new Promise((resolve) => {
        const data = body === undefined ? null : JSON.stringify(body);
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers.Authorization = `Bearer ${token}`;
        if (data) headers['Content-Length'] = Buffer.byteLength(data);

        const req = http.request({ ...BASE, path, method, headers }, (res) => {
            let raw = '';
            res.on('data', (chunk) => { raw += chunk; });
            res.on('end', () => {
                let json = null;
                try { json = JSON.parse(raw); } catch (err) { /* 非 JSON */ }
                resolve({ status: res.statusCode, json, raw });
            });
        });
        req.on('error', (err) => resolve({ status: 0, json: null, raw: err.message }));
        if (data) req.write(data);
        req.end();
    });
}

function check(name, condition, detail) {
    if (condition) {
        passed += 1;
        console.log(`  ✅ ${name}`);
    } else {
        failed += 1;
        failures.push(name);
        console.log(`  ❌ ${name}${detail ? '  -> ' + JSON.stringify(detail) : ''}`);
    }
}

function hasSqlLeak(raw) {
    return /CHECK|constraint|INSERT INTO|UPDATE |DELETE FROM|nvarchar|SQL Server/i.test(raw || '');
}

async function main() {
    console.log('===== 1. 健康检查 =====');
    const health = await request('GET', '/api/health');
    check('GET /api/health 返回 200', health.status === 200, health);

    console.log('===== 2. 未登录访问受保护接口一律 401 =====');
    for (const [method, path] of [
        ['GET', '/api/admin/players'],
        ['GET', '/api/item'],
        ['GET', '/api/trade'],
        ['GET', '/api/player/me'],
        ['POST', '/api/player/buy']
    ]) {
        const res = await request(method, path, { body: method === 'POST' ? {} : undefined });
        check(`${method} ${path} 无 token -> 401`, res.status === 401, { status: res.status, body: res.json });
    }

    console.log('===== 3. 匿名注册管理员被拒 =====');
    const anonAdmin = await request('POST', '/api/admin/register', {
        body: { admin_account: 'hacker_' + Date.now(), admin_pwd: '123456', admin_name: 'hacker', role: 'admin' }
    });
    check('匿名 POST /api/admin/register -> 401', anonAdmin.status === 401, anonAdmin);

    console.log('===== 4. 登录 =====');
    const badLogin = await request('POST', '/api/admin/login', {
        body: { admin_account: 'admin12345', admin_pwd: 'wrong-password' }
    });
    check('错误密码 -> HTTP 401', badLogin.status === 401, badLogin.status);

    const adminLogin = await request('POST', '/api/admin/login', {
        body: { admin_account: 'admin12345', admin_pwd: '12345' }
    });
    check('管理员登录成功且返回 token', adminLogin.status === 200 && !!adminLogin.json?.data?.token, adminLogin.json);
    const adminToken = adminLogin.json?.data?.token;
    if (!adminToken) throw new Error('管理员 token 缺失，后续用例无法继续');

    console.log('===== 5. 准备测试玩家 =====');
    const stamp = Date.now();
    const accounts = ['__t_a_' + stamp, '__t_b_' + stamp];
    const tokens = [];
    const players = [];
    for (const account of accounts) {
        const reg = await request('POST', '/api/player/register', {
            body: { player_account: account, player_pwd: '123456', player_name: account }
        });
        check(`注册玩家 ${account}`, reg.status === 200, reg.json);
        const login = await request('POST', '/api/player/login', {
            body: { player_account: account, player_pwd: '123456' }
        });
        tokens.push(login.json?.data?.token);
        players.push(login.json?.data);
    }
    check('两个玩家都拿到 token', tokens.every(Boolean), tokens.map(Boolean));
    const [tokenA, tokenB] = tokens;
    const [playerA, playerB] = players;

    console.log('===== 6. 玩家不能访问管理员接口 =====');
    const forbidden = await request('GET', '/api/admin/players', { token: tokenA });
    check('玩家 token 调 /api/admin/players -> 403', forbidden.status === 403, forbidden.status);
    const forbiddenItem = await request('POST', '/api/item', {
        token: tokenA, body: { item_name: 'x', seller: 'x', category_name: '宝物', price: 1, stock: 1 }
    });
    check('玩家 token 新增道具 -> 403', forbiddenItem.status === 403, forbiddenItem.status);

    console.log('===== 7. 玩家上架接口已下线 =====');
    const oldSell = await request('POST', '/api/player/sell', {
        token: tokenA, body: { player_id: playerA?.player_id, item_name: 'x', category_name: '宝物', price: 1, stock: 1 }
    });
    check('POST /api/player/sell -> 404', oldSell.status === 404, oldSell.status);

    console.log('===== 8. 管理员创建测试道具 =====');
    const createdItems = [];
    const mkItem = async (name, price, stock) => {
        const res = await request('POST', '/api/item', {
            token: adminToken, body: { item_name: name, seller: '测试', category_name: '宝物', price, stock }
        });
        const item = (res.json?.data || []).find((it) => it.item_name === name);
        if (item) createdItems.push(item.item_id);
        return item;
    };
    const raceItem = await mkItem('__race_' + stamp, 100, 1);
    check('创建库存=1 的道具', !!raceItem, raceItem);

    console.log('===== 9. 并发抢购同一件道具（防超卖/防半扣款） =====');
    const goldABefore = (await request('GET', '/api/player/me', { token: tokenA })).json?.data?.gold;
    const goldBBefore = (await request('GET', '/api/player/me', { token: tokenB })).json?.data?.gold;
    const [buyA, buyB] = await Promise.all([
        request('POST', '/api/player/buy', { token: tokenA, body: { item_id: raceItem.item_id, quantity: 1 } }),
        request('POST', '/api/player/buy', { token: tokenB, body: { item_id: raceItem.item_id, quantity: 1 } })
    ]);
    const statuses = [buyA.status, buyB.status].sort();
    check('并发结果为一成一败', statuses[0] === 200 && statuses[1] === 400, { a: buyA.status, b: buyB.status });
    const stockAfter = (await request('GET', '/api/item', { token: adminToken })).json?.data
        ?.find((it) => it.item_id === raceItem.item_id)?.stock;
    check('库存扣到 0 且不为负', stockAfter === 0, stockAfter);
    const goldAAfter = (await request('GET', '/api/player/me', { token: tokenA })).json?.data?.gold;
    const goldBAfter = (await request('GET', '/api/player/me', { token: tokenB })).json?.data?.gold;
    const charged = (goldABefore - goldAAfter) + (goldBBefore - goldBAfter);
    check('只有成功的一方被扣款（100 金币）', charged === 100, { charged, goldABefore, goldAAfter, goldBBefore, goldBAfter });

    console.log('===== 10. 并发透支测试（同一玩家连买两次） =====');
    const doubleItem = await mkItem('__double_' + stamp, 6000, 5);
    const [d1, d2] = await Promise.all([
        request('POST', '/api/player/buy', { token: tokenA, body: { item_id: doubleItem.item_id, quantity: 1 } }),
        request('POST', '/api/player/buy', { token: tokenA, body: { item_id: doubleItem.item_id, quantity: 1 } })
    ]);
    check('并发两次购买只能成功一次', [d1.status, d2.status].sort().join(',') === '200,400', { d1: d1.status, d2: d2.status });
    const goldAfterDouble = (await request('GET', '/api/player/me', { token: tokenA })).json?.data?.gold;
    check('金币未被透支（>= 0）', goldAfterDouble >= 0, goldAfterDouble);

    console.log('===== 11. 参数校验与错误脱敏 =====');
    const badQty = await request('POST', '/api/player/buy', { token: tokenB, body: { item_id: doubleItem.item_id, quantity: 'abc' } });
    check('quantity="abc" -> 400', badQty.status === 400, badQty);
    check('错误响应不含 SQL 片段', !hasSqlLeak(badQty.raw), badQty.raw);

    const badItem = await request('POST', '/api/item', {
        token: adminToken, body: { item_name: 'x', seller: 'x', category_name: '宝物', price: -1, stock: 1 }
    });
    check('负价格 -> 400', badItem.status === 400, badItem);

    console.log('===== 12. 越权与不存在的对象 =====');
    const otherItem = await mkItem('__owner_' + stamp, 50, 3);
    const editOther = await request('PUT', `/api/player/items/${otherItem.item_id}`, {
        token: tokenA, body: { item_name: 'hack', category_name: '宝物', price: 1, stock: 1 }
    });
    check('玩家编辑非本人道具 -> 403', editOther.status === 403, editOther.status);

    const ghost = await request('PUT', '/api/item/9999999', {
        token: adminToken, body: { item_name: 'x', seller: 'x', category_name: '宝物', price: 1, stock: 1 }
    });
    check('编辑不存在的道具 -> 404', ghost.status === 404, ghost.status);

    const ghostDelete = await request('DELETE', '/api/item/9999999', { token: adminToken });
    check('删除不存在的道具 -> 404', ghostDelete.status === 404, ghostDelete.status);

    const catDelete = await request('DELETE', '/api/item/category/12', { token: adminToken });
    check('删除仍被引用的分类 -> 409', catDelete.status === 409, catDelete);

    console.log('===== 13. 购买自己的道具 =====');
    const ownItem = await mkItem('__self_' + stamp, 10, 1);
    const selfBuy = await request('POST', '/api/player/buy', { token: tokenA, body: { item_id: ownItem.item_id, quantity: 1 } });
    check('购买系统道具正常（非自己上架）', selfBuy.status === 200, selfBuy.status);

    console.log('===== 14. 邮箱与新手大礼包 =====');
    const mailList = await request('GET', `/api/mail/${playerA.player_id}`, { token: tokenA });
    const mails = mailList.json?.data || [];
    check('新玩家自动收到 1 封新手邮件', mails.length === 1, mails.length);
    const starterMail = mails[0] || {};
    check('邮件标题为「新手大礼包」', starterMail.mail_title === '新手大礼包', starterMail.mail_title);
    check('邮件默认未读', starterMail.is_read === false, starterMail.is_read);
    check('邮件默认未领取', starterMail.is_claimed === false, starterMail.is_claimed);
    check('附件 6 种（护甲×4 + 药水 + 短剑）', (starterMail.attachments || []).length === 6, (starterMail.attachments || []).length);
    const mailPotion = (starterMail.attachments || []).find((a) => a.item_name === '治疗药水');
    check('治疗药水数量为 3', mailPotion && mailPotion.quantity === 3, mailPotion);

    const readRes = await request('PUT', `/api/mail/${starterMail.mail_id}/read`, { token: tokenA });
    check('标记已读 -> 200', readRes.status === 200, readRes.status);

    const claimRes = await request('POST', `/api/mail/${starterMail.mail_id}/claim`, { token: tokenA });
    check('领取附件 -> 200', claimRes.status === 200, claimRes.json?.message);
    const claimAgain = await request('POST', `/api/mail/${starterMail.mail_id}/claim`, { token: tokenA });
    check('重复领取 -> 409', claimAgain.status === 409, claimAgain.status);

    const bagAfterClaim = await request('GET', `/api/player/backpack/${playerA.player_id}`, { token: tokenA });
    const bagList = bagAfterClaim.json?.data || [];
    const giftNames = ['新手护甲·帽子', '新手护甲·靴子', '新手护甲·护腿', '新手护甲·胸甲', '治疗药水', '新手短剑'];
    check('领取后背包包含全部 6 种礼包道具', giftNames.every((n) => bagList.some((b) => b.item_name === n)), bagList.map((b) => b.item_name));
    const bagPotion = bagList.find((b) => b.item_name === '治疗药水');
    check('背包中治疗药水数量为 3', bagPotion && bagPotion.quantity === 3, bagPotion);

    const mailAfterClaim = await request('GET', `/api/mail/${playerA.player_id}`, { token: tokenA });
    check('领取后邮件置为已领取', mailAfterClaim.json?.data?.[0]?.is_claimed === true, mailAfterClaim.json?.data?.[0]?.is_claimed);

    // 玩家 B 不应看到也不能操作玩家 A 的邮件
    const mailOfA = await request('GET', `/api/mail/${playerA.player_id}`, { token: tokenB });
    check('越权访问他人邮箱 -> 403', mailOfA.status === 403, mailOfA.status);
    const claimOthers = await request('POST', `/api/mail/${starterMail.mail_id}/claim`, { token: tokenB });
    check('越权领取他人邮件 -> 404', claimOthers.status === 404, claimOthers.status);

    const delRes = await request('DELETE', `/api/mail/${starterMail.mail_id}`, { token: tokenA });
    check('删除已领取邮件 -> 200', delRes.status === 200, delRes.status);
    const afterDel = await request('GET', `/api/mail/${playerA.player_id}`, { token: tokenA });
    check('删除后邮箱为空', (afterDel.json?.data || []).length === 0, (afterDel.json?.data || []).length);

    console.log('===== 15. 管理员发信 =====');
    const adminSend = await request('POST', '/api/admin/mail/send', {
        token: adminToken,
        body: {
            player_ids: [playerA.player_id, playerB.player_id],
            mail_title: '测试群发补给',
            mail_content: '来自管理员的测试邮件',
            items: [
                { item_name: '群发测试长剑', category_name: '装备', quantity: 2 },
                { item_name: '群发测试药水', category_name: '消耗品', quantity: 5 }
            ]
        }
    });
    check('管理员群发 -> 200', adminSend.status === 200, adminSend.json?.message);
    check('群发统计 sent=2', adminSend.json?.data?.sent === 2, adminSend.json?.data);

    const mailForA = await request('GET', `/api/mail/${playerA.player_id}`, { token: tokenA });
    const adminMail = (mailForA.json?.data || []).find((m) => m.mail_title === '测试群发补给');
    check('玩家收到管理员邮件', Boolean(adminMail), (mailForA.json?.data || []).map((m) => m.mail_title));
    check('发件人显示为系统管理员', adminMail?.sender_name === '系统管理员', adminMail?.sender_name);
    check('管理员邮件含 2 种附件', (adminMail?.attachments || []).length === 2, (adminMail?.attachments || []).length);

    const badCategory = await request('POST', '/api/admin/mail/send', {
        token: adminToken,
        body: { player_ids: [playerA.player_id], mail_title: 'x', items: [{ item_name: 'y', category_name: '不存在的分类', quantity: 1 }] }
    });
    check('物品分类不存在 -> 400', badCategory.status === 400, badCategory.status);

    const noRecipient = await request('POST', '/api/admin/mail/send', {
        token: adminToken,
        body: { player_ids: [], mail_title: 'x', items: [{ item_name: 'y', category_name: '装备', quantity: 1 }] }
    });
    check('未选收件人 -> 400', noRecipient.status === 400, noRecipient.status);

    const playerSend = await request('POST', '/api/admin/mail/send', {
        token: tokenA,
        body: { player_ids: [playerB.player_id], mail_title: 'x', items: [{ item_name: 'y', category_name: '装备', quantity: 1 }] }
    });
    check('玩家调管理员发信 -> 403', playerSend.status === 403, playerSend.status);

    console.log('===== 16. 清理测试数据 =====');
    for (const itemId of createdItems) {
        await request('DELETE', `/api/item/${itemId}`, { token: adminToken });
    }
    for (const player of players) {
        await request('DELETE', `/api/admin/players/${player.player_id}`, { token: adminToken });
    }
    const remaining = await request('GET', '/api/admin/players', { token: adminToken });
    const leftovers = (remaining.json?.data || []).filter((p) => accounts.includes(p.player_account));
    check('测试玩家已清理', leftovers.length === 0, leftovers);

    // 交易记录属于历史数据，接口不提供删除；这里直连数据库清理测试产生的记录，保证脚本可重复运行
    try {
        const sql = require('mssql');
        const pool = await sql.connect({
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
            server: process.env.DB_SERVER || 'localhost',
            database: process.env.DB_NAME || 'game_trade_db',
            port: Number(process.env.DB_PORT || 1433),
            options: { encrypt: false, trustServerCertificate: true, enableArithAbort: true }
        });
        const cleanup = pool.request();
        accounts.forEach((account, index) => cleanup.input(`n${index}`, sql.NVarChar, account));
        const placeholders = accounts.map((_, index) => `@n${index}`).join(',');
        const result = await cleanup.query(`DELETE FROM trade_records WHERE buyer IN (${placeholders})`);
        await pool.close();
        console.log(`  🧹 已清理测试交易记录 ${result.rowsAffected[0]} 条`);
    } catch (err) {
        console.log('  (跳过交易记录清理：' + err.message + ')');
    }

    console.log(`\n===== 结果：通过 ${passed} / 失败 ${failed} =====`);
    if (failed > 0) {
        console.log('失败用例：');
        failures.forEach((f) => console.log('  - ' + f));
        process.exitCode = 1;
    }
}

main().catch((err) => {
    console.error('测试执行异常:', err);
    process.exitCode = 1;
});

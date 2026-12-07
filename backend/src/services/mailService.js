// src/services/mailService.js
// 玩家邮箱：新手大礼包发放、列表、已读、领取、删除
// 领取走事务 + 行锁，保证同一封邮件不会被重复领取

const { withTransaction, executeQuery, sql } = require('../config/db');
const { HttpError } = require('../utils/respond');
const { toInt, toText } = require('../utils/validate');
const tradeService = require('./tradeService');

const SYSTEM_SENDER = '系统管理员';
const STARTER_MAIL_TITLE = '新手大礼包';
const STARTER_MAIL_CONTENT = '欢迎玩家来到该系统，特此为您奉上新手大礼包一份';

// 新手礼包内容：一套护甲 + 三瓶治疗药水 + 一把短剑（金币由 players.gold 初始化，不进邮箱）
const STARTER_ITEMS = [
    { item_name: '新手护甲·帽子', category_name: '装备', quantity: 1 },
    { item_name: '新手护甲·靴子', category_name: '装备', quantity: 1 },
    { item_name: '新手护甲·护腿', category_name: '装备', quantity: 1 },
    { item_name: '新手护甲·胸甲', category_name: '装备', quantity: 1 },
    { item_name: '治疗药水', category_name: '消耗品', quantity: 3 },
    { item_name: '新手短剑', category_name: '装备', quantity: 1 }
];

/**
 * 在既有事务中创建一封新手大礼包邮件（注册流程使用）
 * @returns {Promise<number>} 新邮件 ID
 */
async function createStarterMail(transaction, bindEngine, playerId) {
    const mailRes = await bindEngine(transaction.request(), {
        pid: { value: playerId, type: sql.Int },
        title: { value: STARTER_MAIL_TITLE, type: sql.NVarChar(100) },
        content: { value: STARTER_MAIL_CONTENT, type: sql.NVarChar(500) },
        sender: { value: SYSTEM_SENDER, type: sql.NVarChar(50) }
    }).query(`INSERT INTO player_mail (player_id, mail_title, mail_content, sender_name, is_read, is_claimed)
              OUTPUT INSERTED.mail_id
              VALUES (@pid, @title, @content, @sender, 0, 0)`);

    const mailId = mailRes.recordset[0].mail_id;

    for (const item of STARTER_ITEMS) {
        await bindEngine(transaction.request(), {
            mid: { value: mailId, type: sql.Int },
            name: { value: item.item_name, type: sql.NVarChar(100) },
            category: { value: item.category_name, type: sql.NVarChar(50) },
            qty: { value: item.quantity, type: sql.Int }
        }).query(`INSERT INTO mail_attachments (mail_id, item_name, category_name, quantity)
                  VALUES (@mid, @name, @category, @qty)`);
    }

    return mailId;
}

/** 独立事务版本：给已存在的玩家补发（运维/脚本用） */
async function sendStarterMail(playerId) {
    return withTransaction((transaction, bind) => createStarterMail(transaction, bind, playerId));
}

/** 某个玩家的全部邮件（含附件），新的在前 */
async function listMails(playerId) {
    const mails = await executeQuery(
        `SELECT mail_id, player_id, mail_title, mail_content, sender_name, is_read, is_claimed, claimed_at, created_at
         FROM player_mail
         WHERE player_id = @pid
         ORDER BY created_at DESC, mail_id DESC`,
        { pid: playerId }
    );

    if (mails.length === 0) return [];

    const bindParams = {};
    const placeholders = mails.map((m, index) => {
        const key = `m${index}`;
        bindParams[key] = m.mail_id;
        return `@${key}`;
    });

    const attachments = await executeQuery(
        `SELECT mail_id, item_name, category_name, quantity
         FROM mail_attachments
         WHERE mail_id IN (${placeholders.join(', ')})`,
        bindParams
    );

    const grouped = new Map();
    for (const attachment of attachments) {
        if (!grouped.has(attachment.mail_id)) grouped.set(attachment.mail_id, []);
        grouped.get(attachment.mail_id).push({
            item_name: attachment.item_name,
            category_name: attachment.category_name,
            quantity: attachment.quantity
        });
    }

    return mails.map((mail) => ({
        ...mail,
        is_read: Boolean(mail.is_read),
        is_claimed: Boolean(mail.is_claimed),
        attachments: grouped.get(mail.mail_id) || []
    }));
}

/** 标记已读 */
async function markRead(playerId, mailId) {
    const rows = await executeQuery(
        `UPDATE player_mail SET is_read = 1
         OUTPUT INSERTED.mail_id
         WHERE mail_id = @id AND player_id = @pid`,
        { id: mailId, pid: playerId }
    );
    if (rows.length === 0) {
        throw new HttpError(404, '邮件不存在');
    }
}

/** 领取：事务内校验未领取 → 附件入背包 → 置为已领取 */
async function claim(playerId, mailId) {
    return withTransaction(async (transaction, bind) => {
        const mailRes = await bind(transaction.request(), {
            id: { value: mailId, type: sql.Int },
            pid: { value: playerId, type: sql.Int }
        }).query(`SELECT mail_id, is_claimed FROM player_mail WITH (UPDLOCK, HOLDLOCK)
                  WHERE mail_id = @id AND player_id = @pid`);

        const mail = mailRes.recordset[0];
        if (!mail) throw new HttpError(404, '邮件不存在');
        if (mail.is_claimed) throw new HttpError(409, '该邮件奖励已领取');

        const attRes = await bind(transaction.request(), {
            id: { value: mailId, type: sql.Int }
        }).query('SELECT item_name, category_name, quantity FROM mail_attachments WHERE mail_id = @id');

        const items = attRes.recordset;
        if (items.length === 0) throw new HttpError(400, '该邮件没有可领取的奖励');

        for (const item of items) {
            await tradeService.addToBackpack(
                transaction,
                bind,
                playerId,
                item.item_name,
                item.category_name,
                item.quantity
            );
        }

        await bind(transaction.request(), {
            id: { value: mailId, type: sql.Int }
        }).query('UPDATE player_mail SET is_claimed = 1, is_read = 1, claimed_at = GETDATE() WHERE mail_id = @id');

        return {
            mail_id: mailId,
            items: items.map((item) => ({
                item_name: item.item_name,
                category_name: item.category_name,
                quantity: item.quantity
            }))
        };
    });
}

/** 删除邮件（附件随外键级联删除；无论是否已读、是否已领取都允许删除） */
async function remove(playerId, mailId) {
    const rows = await executeQuery(
        `DELETE FROM player_mail
         OUTPUT DELETED.mail_id
         WHERE mail_id = @id AND player_id = @pid`,
        { id: mailId, pid: playerId }
    );
    if (rows.length === 0) {
        throw new HttpError(404, '邮件不存在');
    }
}

/**
 * 管理员发信：可同时发给多位玩家，标题/备注/物品自由填写（分类必须是已有分类）
 * 玩家侧发件人统一显示为「系统管理员」，不暴露具体是哪位管理员
 */
async function sendAdminMail(payload) {
    const body = payload || {};

    const rawIds = Array.isArray(body.player_ids) ? body.player_ids : [];
    if (rawIds.length === 0) throw new HttpError(400, '请至少选择一位玩家');
    if (rawIds.length > 200) throw new HttpError(400, '单次最多发送给 200 位玩家');
    const playerIds = [...new Set(rawIds.map((id) => toInt(id, '玩家ID', { min: 1 })))];

    const title = toText(body.mail_title, '邮件标题', { min: 1, max: 100 });
    const content = body.mail_content === undefined || body.mail_content === null || body.mail_content === ''
        ? ''
        : toText(body.mail_content, '邮件备注', { min: 0, max: 500 });

    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0) throw new HttpError(400, '请至少添加一件物品');
    if (rawItems.length > 20) throw new HttpError(400, '单封邮件最多添加 20 种物品');

    const items = rawItems.map((item, index) => {
        const label = `第 ${index + 1} 件物品`;
        return {
            item_name: toText(item && item.item_name, `${label}名称`, { min: 1, max: 100 }),
            category_name: toText(item && item.category_name, `${label}分类`, { min: 1, max: 50 }),
            quantity: toInt(item && item.quantity, `${label}数量`, { min: 1, max: 999 })
        };
    });

    // 物品分类只能选系统里已有的分类
    const categories = await executeQuery('SELECT cate_name FROM game_categories');
    const allowed = new Set(categories.map((row) => row.cate_name));
    const badCategory = items.find((item) => !allowed.has(item.category_name));
    if (badCategory) {
        throw new HttpError(400, `分类「${badCategory.category_name}」不存在，请从已有分类中选择`);
    }

    // 收件人必须真实存在
    const idParams = {};
    const placeholders = playerIds.map((id, index) => {
        idParams[`p${index}`] = id;
        return `@p${index}`;
    });
    const existRows = await executeQuery(
        `SELECT player_id FROM players WHERE player_id IN (${placeholders.join(', ')})`,
        idParams
    );
    const existIds = new Set(existRows.map((row) => row.player_id));
    const missing = playerIds.filter((id) => !existIds.has(id));
    if (missing.length > 0) throw new HttpError(400, `玩家不存在：${missing.join(', ')}`);

    await withTransaction(async (transaction, bind) => {
        for (const playerId of playerIds) {
            const mailRes = await bind(transaction.request(), {
                pid: { value: playerId, type: sql.Int },
                title: { value: title, type: sql.NVarChar(100) },
                content: { value: content, type: sql.NVarChar(500) },
                sender: { value: SYSTEM_SENDER, type: sql.NVarChar(50) }
            }).query(`INSERT INTO player_mail (player_id, mail_title, mail_content, sender_name, is_read, is_claimed)
                      OUTPUT INSERTED.mail_id
                      VALUES (@pid, @title, @content, @sender, 0, 0)`);

            const mailId = mailRes.recordset[0].mail_id;

            for (const item of items) {
                await bind(transaction.request(), {
                    mid: { value: mailId, type: sql.Int },
                    name: { value: item.item_name, type: sql.NVarChar(100) },
                    category: { value: item.category_name, type: sql.NVarChar(50) },
                    qty: { value: item.quantity, type: sql.Int }
                }).query(`INSERT INTO mail_attachments (mail_id, item_name, category_name, quantity)
                          VALUES (@mid, @name, @category, @qty)`);
            }
        }
    });

    return { sent: playerIds.length, items: items.length };
}

/** 未读数量（前端角标可用） */
async function unreadCount(playerId) {
    const rows = await executeQuery(
        'SELECT COUNT(1) AS cnt FROM player_mail WHERE player_id = @pid AND is_read = 0',
        { pid: playerId }
    );
    return rows[0] ? rows[0].cnt : 0;
}

module.exports = {
    SYSTEM_SENDER,
    STARTER_MAIL_TITLE,
    STARTER_MAIL_CONTENT,
    STARTER_ITEMS,
    createStarterMail,
    sendStarterMail,
    sendAdminMail,
    listMails,
    markRead,
    claim,
    remove,
    unreadCount
};

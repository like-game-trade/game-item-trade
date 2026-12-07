// src/services/mailService.js
// 玩家邮箱：新手大礼包发放、列表、已读、领取、删除
// 领取走事务 + 行锁，保证同一封邮件不会被重复领取

const { withTransaction, executeQuery, sql } = require('../config/db');
const { HttpError } = require('../utils/respond');
const tradeService = require('./tradeService');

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
        content: { value: STARTER_MAIL_CONTENT, type: sql.NVarChar(500) }
    }).query(`INSERT INTO player_mail (player_id, mail_title, mail_content, is_read, is_claimed)
              OUTPUT INSERTED.mail_id
              VALUES (@pid, @title, @content, 0, 0)`);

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
        `SELECT mail_id, player_id, mail_title, mail_content, is_read, is_claimed, claimed_at, created_at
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

/** 未读数量（前端角标可用） */
async function unreadCount(playerId) {
    const rows = await executeQuery(
        'SELECT COUNT(1) AS cnt FROM player_mail WHERE player_id = @pid AND is_read = 0',
        { pid: playerId }
    );
    return rows[0] ? rows[0].cnt : 0;
}

module.exports = {
    STARTER_MAIL_TITLE,
    STARTER_MAIL_CONTENT,
    STARTER_ITEMS,
    createStarterMail,
    sendStarterMail,
    listMails,
    markRead,
    claim,
    remove,
    unreadCount
};

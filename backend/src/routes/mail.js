// src/routes/mail.js
// 玩家邮箱接口：列表 / 已读 / 领取 / 删除（全部要求玩家身份，且只能操作自己的邮件）

const express = require('express');
const router = express.Router();

const { authRequired, requireRole, requireSelf } = require('../middleware/auth');
const { ok } = require('../utils/respond');
const { toInt } = require('../utils/validate');
const mailService = require('../services/mailService');

const playerOnly = [authRequired, requireRole('player')];

// 邮件列表（含附件）
router.get('/:player_id', playerOnly, requireSelf(), async (req, res) => {
    const mails = await mailService.listMails(req.user.id);
    ok(res, mails);
});

// 未读数量
router.get('/:player_id/unread-count', playerOnly, requireSelf(), async (req, res) => {
    const count = await mailService.unreadCount(req.user.id);
    ok(res, { count });
});

// 标记已读
router.put('/:mail_id/read', playerOnly, async (req, res) => {
    const mailId = toInt(req.params.mail_id, '邮件ID', { min: 1 });
    await mailService.markRead(req.user.id, mailId);
    ok(res, undefined, '已标记为已读');
});

// 领取附件
router.post('/:mail_id/claim', playerOnly, async (req, res) => {
    const mailId = toInt(req.params.mail_id, '邮件ID', { min: 1 });
    const result = await mailService.claim(req.user.id, mailId);
    ok(res, result, '领取成功');
});

// 删除邮件（已读/未读、已领取/未领取都可以删）
router.delete('/:mail_id', playerOnly, async (req, res) => {
    const mailId = toInt(req.params.mail_id, '邮件ID', { min: 1 });
    await mailService.remove(req.user.id, mailId);
    ok(res, undefined, '邮件已删除');
});

module.exports = router;

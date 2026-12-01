// src/middleware/auth.js
// 登录态：JWT（Bearer）。所有业务接口先经过 authRequired，再按角色/归属授权。

const jwt = require('jsonwebtoken');
const { getSecret, JWT_EXPIRES_IN } = require('../config/secret');
const { fail } = require('../utils/respond');

function signToken({ id, role, name }) {
    return jwt.sign(
        { sub: id, role, name },
        getSecret(),
        { expiresIn: JWT_EXPIRES_IN }
    );
}

function readToken(req) {
    const header = String(req.headers.authorization || '').trim();
    const matched = /^Bearer\s+(.+)$/i.exec(header);
    return matched ? matched[1] : null;
}

function authRequired(req, res, next) {
    const token = readToken(req);
    if (!token) return fail(res, 401, '未登录或登录已过期');
    try {
        const payload = jwt.verify(token, getSecret());
        const role = payload.role === 'admin' ? 'admin' : 'player';
        req.user = { id: Number(payload.sub), role, name: payload.name || '' };
        return next();
    } catch (err) {
        return fail(res, 401, '未登录或登录已过期');
    }
}

function requireRole(...roles) {
    return (req, res, next) => {
        if (!req.user) return fail(res, 401, '未登录或登录已过期');
        if (!roles.includes(req.user.role)) return fail(res, 403, '无权访问该资源');
        return next();
    };
}

// URL 参数里的 player_id 必须与 token 中的玩家一致（管理员放行）
function requireSelf(param = 'player_id') {
    return (req, res, next) => {
        if (!req.user) return fail(res, 401, '未登录或登录已过期');
        if (req.user.role === 'admin') return next();
        const raw = req.params[param];
        if (raw !== undefined && Number(raw) !== req.user.id) {
            return fail(res, 403, '无权访问其他玩家的数据');
        }
        return next();
    };
}

module.exports = { signToken, authRequired, requireRole, requireSelf };

// src/utils/respond.js
// 统一响应格式：成功 { code:200, message?, data? }；失败由全局错误中间件处理

class HttpError extends Error {
    constructor(status, message) {
        super(message);
        this.name = 'HttpError';
        this.status = status;
    }
}

function ok(res, data, message) {
    const body = { code: 200 };
    if (message) body.message = message;
    if (data !== undefined) body.data = data;
    return res.json(body);
}

function fail(res, status, message) {
    return res.status(status).json({ code: status, message });
}

module.exports = { HttpError, ok, fail };

// src/utils/validate.js
// 入参校验工具：非法输入统一抛 HttpError(400)，绝不让 NaN/undefined 流到 SQL

const { HttpError } = require('./respond');

function bad(message) {
    throw new HttpError(400, message);
}

function toInt(value, field = '参数', { min = null, max = null } = {}) {
    if (value === undefined || value === null || value === '') bad(`${field}不能为空`);
    const n = Number(value);
    if (!Number.isInteger(n)) bad(`${field}必须是整数`);
    if (min !== null && n < min) bad(`${field}不能小于 ${min}`);
    if (max !== null && n > max) bad(`${field}不能大于 ${max}`);
    return n;
}

function toNumber(value, field = '参数', { min = null, max = null } = {}) {
    if (value === undefined || value === null || value === '') bad(`${field}不能为空`);
    const n = Number(value);
    if (!Number.isFinite(n)) bad(`${field}必须是数字`);
    if (min !== null && n < min) bad(`${field}不能小于 ${min}`);
    if (max !== null && n > max) bad(`${field}不能大于 ${max}`);
    return n;
}

function toText(value, field = '参数', { min = 1, max = 100 } = {}) {
    const s = typeof value === 'string' ? value.trim() : '';
    if (s.length < min) bad(`${field}不能为空`);
    if (s.length > max) bad(`${field}长度不能超过 ${max}`);
    return s;
}

function requireFields(body, fields) {
    if (!body || typeof body !== 'object') bad('请求体格式不正确');
    for (const f of fields) {
        if (body[f] === undefined || body[f] === null || body[f] === '') bad(`缺少必要参数：${f}`);
    }
}

module.exports = { bad, toInt, toNumber, toText, requireFields };

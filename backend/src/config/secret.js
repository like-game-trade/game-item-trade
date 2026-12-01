// src/config/secret.js
// JWT 密钥：优先环境变量；否则首次启动生成随机密钥并持久化到 backend/data/jwt.secret
// 不把密钥硬编码进仓库，且无需额外依赖（node:crypto）

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const dataDir = path.join(__dirname, '..', '..', 'data');
const secretFile = path.join(dataDir, 'jwt.secret');

const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '8h';

let cached = null;

function getSecret() {
    if (cached) return cached;
    if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim()) {
        cached = process.env.JWT_SECRET.trim();
        return cached;
    }
    try {
        const existing = fs.readFileSync(secretFile, 'utf8').trim();
        if (existing.length >= 32) {
            cached = existing;
            return cached;
        }
    } catch (err) {
        // 文件不存在，继续生成
    }
    const generated = crypto.randomBytes(48).toString('hex');
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(secretFile, generated, { mode: 0o600 });
    cached = generated;
    console.log('[auth] 已生成新的 JWT 密钥: data/jwt.secret');
    return cached;
}

module.exports = { getSecret, JWT_EXPIRES_IN };

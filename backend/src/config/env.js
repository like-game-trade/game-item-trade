// src/config/env.js
// 极简 .env 加载器：读取 backend/.env；已存在的系统环境变量优先（不覆盖）
const fs = require('fs');
const path = require('path');

const envPath = path.resolve(__dirname, '../../.env');

function loadDotEnv() {
    if (!fs.existsSync(envPath)) return false;
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eq = trimmed.indexOf('=');
        if (eq === -1) continue;
        const key = trimmed.slice(0, eq).trim();
        let value = trimmed.slice(eq + 1).trim();
        if (
            (value.startsWith('"') && value.endsWith('"')) ||
            (value.startsWith("'") && value.endsWith("'"))
        ) {
            value = value.slice(1, -1);
        }
        if (key && process.env[key] === undefined) process.env[key] = value;
    }
    return true;
}

const loaded = loadDotEnv();

module.exports = { loadDotEnv, envPath, loaded };
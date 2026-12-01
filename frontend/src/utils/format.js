// src/utils/format.js
// 统一日期/数值展示格式

function pad(n) {
    return String(n).padStart(2, '0');
}

export function formatDate(value) {
    if (!value) return '-';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatDay(value) {
    if (!value) return '-';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function formatGold(value) {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
}

export function formatPrice(value) {
    const n = Number(value);
    return Number.isFinite(n) ? n.toFixed(0) : '0';
}

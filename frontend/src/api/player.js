// src/api/player.js
import request from './index';

// ========== 注册 / 登录 ==========
export const playerRegister = (data) => request({ url: '/player/register', method: 'POST', data });
export const playerLogin = (data) => request({ url: '/player/login', method: 'POST', data });

// ========== 我的信息 ==========
export const getMe = () => request({ url: '/player/me', method: 'GET' });

// ========== 我的道具 ==========
export const getMyItems = (playerId) => request({ url: `/player/my-items/${playerId}`, method: 'GET' });
export const playerUpdateItem = (itemId, data) => request({ url: `/player/items/${itemId}`, method: 'PUT', data });

// ========== 背包 ==========
export const getBackpack = (playerId) => request({ url: `/player/backpack/${playerId}`, method: 'GET' });
export const sellFromBackpack = (data) => request({ url: '/player/backpack/sell', method: 'POST', data });
export const unsellToBackpack = (itemId) => request({ url: `/player/backpack/unsell/${itemId}`, method: 'DELETE' });
// 兼容旧命名
export const playerDeleteItem = (itemId) => unsellToBackpack(itemId);

// ========== 补货 / 商城 / 购买 ==========
export const playerRestock = (itemId, quantity) => request({ url: `/player/restock/${itemId}`, method: 'PUT', data: { quantity } });
export const getShopItems = (playerId, params) => request({ url: '/player/shop/' + playerId, method: 'GET', params });
export const playerBuy = (data) => request({ url: '/player/buy', method: 'POST', data });

// ========== 交易记录 ==========
export const getMyTrades = (playerId) => request({ url: `/player/my-trades/${playerId}`, method: 'GET' });

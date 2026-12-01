// src/api/player.js
import request from './index';

// ========== 玩家注册 ==========
export const playerRegister = (data) => {
    return request({
        url: '/player/register',
        method: 'POST',
        data
    });
};

// ========== 玩家登录 ==========
export const playerLogin = (data) => {
    return request({
        url: '/player/login',
        method: 'POST',
        data
    });
};

// ========== 获取玩家信息 ==========
export const getPlayerInfo = (playerId) => {
    return request({
        url: `/player/info/${playerId}`,
        method: 'GET'
    });
};

// ========== 获取玩家自己的道具 ==========
export const getMyItems = (playerId) => {
    return request({
        url: `/player/my-items/${playerId}`,
        method: 'GET'
    });
};

// ========== 玩家上架道具 ==========
export const playerSellItem = (data) => {
    return request({
        url: '/player/sell',
        method: 'POST',
        data
    });
};

// ========== 玩家下架道具（退回背包） ==========
export const playerDeleteItem = (itemId, playerId) => {
    return request({
        url: `/player/backpack/unsell/${itemId}`,
        method: 'DELETE',
        data: { player_id: playerId }
    });
};

// ========== 玩家补货 ==========
export const playerRestock = (itemId, playerId, quantity) => {
    return request({
        url: `/player/restock/${itemId}`,
        method: 'PUT',
        data: { player_id: playerId, quantity }
    });
};

// ========== 获取商城道具列表 ==========
export const getShopItems = (playerId) => {
    return request({
        url: `/player/shop/${playerId}`,
        method: 'GET'
    });
};

// ========== 玩家购买 ==========
export const playerBuy = (data) => {
    return request({
        url: '/player/buy',
        method: 'POST',
        data
    });
};

// ========== 玩家获取自己的交易记录 ==========
export const getMyTrades = (playerId) => {
    return request({
        url: `/player/my-trades/${playerId}`,
        method: 'GET'
    });
};

// ========== 背包相关 ==========

// 获取玩家背包
export const getBackpack = (playerId) => {
    return request({
        url: `/player/backpack/${playerId}`,
        method: 'GET'
    });
};

// 从背包上架道具
export const sellFromBackpack = (data) => {
    return request({
        url: '/player/backpack/sell',
        method: 'POST',
        data
    });
};

// 取消上架，退回背包
export const unsellToBackpack = (itemId, playerId) => {
    return request({
        url: `/player/backpack/unsell/${itemId}`,
        method: 'DELETE',
        data: { player_id: playerId }
    });
};
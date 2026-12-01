// src/api/trade.js
import request from './index';

// ========== 出售记录 ==========

// 获取所有出售记录
export const getTradeList = () => {
    return request({
        url: '/trade',
        method: 'GET'
    });
};

// 出售道具（支持数量）
export const sellItem = (data) => {
    return request({
        url: '/trade',
        method: 'POST',
        data  // { item_id, buyer, quantity }
    });
};

// ========== 补货记录 ==========

// 获取所有补货记录
export const getRestockList = () => {
    return request({
        url: '/trade/restock',
        method: 'GET'
    });
};

// 补货（支持数量）
export const restockItem = (itemId, quantity) => {
    return request({
        url: `/trade/restock/${itemId}`,
        method: 'PUT',
        data: { quantity }
    });
};
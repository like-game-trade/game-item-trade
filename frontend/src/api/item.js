// src/api/item.js
import request from './index';

// 查询所有道具
export const getItemList = () => {
    return request({
        url: '/item',
        method: 'GET'
    });
};

// 模糊搜索道具
export const searchItems = (keyword) => {
    return request({
        url: '/item/search',
        method: 'GET',
        params: { keyword }
    });
};

// 上架新道具
export const addItem = (data) => {
    return request({
        url: '/item',
        method: 'POST',
        data
    });
};

// 编辑道具
export const updateItem = (id, data) => {
    return request({
        url: `/item/${id}`,
        method: 'PUT',
        data
    });
};

// 下架道具
export const deleteItem = (id) => {
    return request({
        url: `/item/${id}`,
        method: 'DELETE'
    });
};

// 管理员下架道具（支持退回玩家背包）
export const adminRemoveItem = (id) => {
    return request({
        url: `/item/admin/remove/${id}`,
        method: 'DELETE'
    });
};
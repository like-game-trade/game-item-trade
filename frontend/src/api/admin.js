import request from './index';

// 管理员注册
export const adminRegister = (data) => {
    return request({
        url: '/admin/register',
        method: 'POST',
        data
    });
};

// 管理员登录
export const adminLogin = (data) => {
    return request({
        url: '/admin/login',
        method: 'POST',
        data
    });
};

// ========== 管理员获取所有玩家列表 ==========
export const getPlayerList = () => {
    return request({
        url: '/admin/players',
        method: 'GET'
    });
};

// 注销玩家
export const deletePlayer = (playerId) => {
    return request({
        url: `/admin/players/${playerId}`,
        method: 'DELETE'
    });
};

// ========== 管理员发信（可多选玩家） ==========
export const sendAdminMail = (data) => {
    return request({
        url: '/admin/mail/send',
        method: 'POST',
        data
    });
};
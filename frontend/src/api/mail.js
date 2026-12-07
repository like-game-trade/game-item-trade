// src/api/mail.js
// 玩家邮箱：列表 / 未读数 / 已读 / 领取 / 删除
import request from './index';

export const getMails = (playerId) => request({ url: `/mail/${playerId}`, method: 'GET' });
export const getUnreadCount = (playerId) => request({ url: `/mail/${playerId}/unread-count`, method: 'GET' });
export const readMail = (mailId) => request({ url: `/mail/${mailId}/read`, method: 'PUT' });
export const claimMail = (mailId) => request({ url: `/mail/${mailId}/claim`, method: 'POST' });
export const deleteMail = (mailId) => request({ url: `/mail/${mailId}`, method: 'DELETE' });

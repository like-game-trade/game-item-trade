// src/api/index.js
import axios from 'axios';
import { ElMessage } from 'element-plus';
import { getToken, clearAuth } from '../utils/auth';

const request = axios.create({
    baseURL: 'http://localhost:3000/api',
    timeout: 10000,
    headers: {
        'Content-Type': 'application/json'
    }
});

// 请求：自动带 token
request.interceptors.request.use(
    (config) => {
        const token = getToken();
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

function redirectToLogin() {
    clearAuth();
    if (!String(window.location.pathname).startsWith('/login')) {
        window.location.href = '/login';
    }
}

// 响应：业务码 + HTTP 状态码分别处理
request.interceptors.response.use(
    (response) => {
        const res = response.data;
        if (res && res.code === 200) {
            return res;
        }
        ElMessage.error((res && res.message) || '请求失败');
        return Promise.reject(res || response);
    },
    (error) => {
        const status = error.response && error.response.status;
        const data = (error.response && error.response.data) || {};
        const message = data.message;

        if (status === 401) {
            ElMessage.error(message || '登录已过期，请重新登录');
            redirectToLogin();
        } else if (status === 403) {
            ElMessage.error(message || '没有权限执行该操作');
        } else if (status === 404) {
            ElMessage.error(message || '请求的资源不存在');
        } else if (status === 409) {
            ElMessage.error(message || '数据冲突，操作未完成');
        } else if (status === 400) {
            ElMessage.error(message || '请求参数有误');
        } else if (status >= 500) {
            ElMessage.error('服务器内部错误，请稍后重试');
        } else {
            ElMessage.error(message || '网络连接失败，请检查后端服务是否启动');
        }
        return Promise.reject(error);
    }
);

export default request;

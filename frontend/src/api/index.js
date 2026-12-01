import axios from 'axios';
import { ElMessage } from 'element-plus';

const request = axios.create({
    baseURL: 'http://localhost:3000/api',  // 后端接口地址
    timeout: 10000,
    headers: {
        'Content-Type': 'application/json'
    }
});

request.interceptors.request.use(
    config => {
        const token = localStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    error => {
        return Promise.reject(error);
    }
);

request.interceptors.response.use(
    response => {
        const res = response.data;
        if (res.code === 200) {
            return res;
        } else {
            ElMessage.error(res.message || '请求失败');
            return Promise.reject(res);
        }
    },
    error => {
        if (error.response) {
            const { status, data } = error.response;
            if (status === 401) {
                ElMessage.error('登录已过期，请重新登录');
                window.location.href = '/login';
            } else if (status === 404) {
                ElMessage.error('请求资源不存在');
            } else if (status === 500) {
                ElMessage.error('服务器内部错误');
            } else {
                ElMessage.error(data?.message || '请求失败，请重试');
            }
        } else {
            ElMessage.error('网络连接失败，请检查网络');
        }
        return Promise.reject(error);
    }
);

export default request;
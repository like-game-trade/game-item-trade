// src/utils/auth.js
// 登录态统一存放在 localStorage（关浏览器不丢，修复 sessionStorage 丢失导致的无限重定向）

const TOKEN_KEY = 'token';
const AUTH_KEY = 'auth';

export function getToken() {
    return localStorage.getItem(TOKEN_KEY) || '';
}

export function getAuth() {
    try {
        return JSON.parse(localStorage.getItem(AUTH_KEY) || 'null');
    } catch (e) {
        return null;
    }
}

export function setAuth(auth, token) {
    if (auth) {
        localStorage.setItem(AUTH_KEY, JSON.stringify(auth));
    } else {
        localStorage.removeItem(AUTH_KEY);
    }
    if (token) localStorage.setItem(TOKEN_KEY, token);
    syncSession();
}

export function clearAuth() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(AUTH_KEY);
    sessionStorage.removeItem('userInfo');
    sessionStorage.removeItem('playerInfo');
}

// 兼容旧页面：各页面顶部欢迎语/金币仍从 sessionStorage 读取
export function syncSession() {
    const auth = getAuth();
    if (!auth || !auth.role) return;
    if (auth.role === 'admin') sessionStorage.setItem('userInfo', JSON.stringify(auth));
    if (auth.role === 'player') sessionStorage.setItem('playerInfo', JSON.stringify(auth));
}

// 购买/补货后刷新本地金币
export function updateAuthGold(gold) {
    const auth = getAuth();
    if (!auth) return;
    auth.gold = gold;
    setAuth(auth, getToken());
}

export function isLoggedIn() {
    return !!getToken() && !!getAuth();
}

export function homeFor(role) {
    if (role === 'admin') return '/items';
    if (role === 'player') return '/player';
    return '/login';
}

// src/router/index.js
import { createRouter, createWebHistory } from 'vue-router';
import { getToken, getAuth, clearAuth, homeFor } from '../utils/auth';

const router = createRouter({
    history: createWebHistory(),
    routes: [
        { path: '/', redirect: '/login' },
        { path: '/login', name: 'Login', component: () => import('../views/Login.vue'), meta: { title: '登录' } },
        { path: '/register', name: 'Register', component: () => import('../views/Register.vue'), meta: { title: '注册' } },
        { path: '/items', name: 'ItemManage', component: () => import('../views/ItemManage.vue'), meta: { title: '道具管理', requiresAuth: true, role: 'admin' } },
        { path: '/category', name: 'CategoryManage', component: () => import('../views/CategoryManage.vue'), meta: { title: '分类管理', requiresAuth: true, role: 'admin' } },
        { path: '/trade', name: 'TradeManage', component: () => import('../views/TradeManage.vue'), meta: { title: '交易管理', requiresAuth: true, role: 'admin' } },
        { path: '/players', name: 'PlayerManage', component: () => import('../views/PlayerManage.vue'), meta: { title: '玩家管理', requiresAuth: true, role: 'admin' } },
        { path: '/player', name: 'PlayerPanel', component: () => import('../views/PlayerPanel.vue'), meta: { title: '玩家中心', requiresAuth: true, role: 'player' } }
    ]
});

// 登录守卫：token 与角色都存 localStorage，缺失即视为未登录，彻底避免 /login <-> /items 死循环
router.beforeEach((to) => {
    document.title = to.meta.title || '🎮 游戏道具交易系统';

    const token = getToken();
    const auth = token ? getAuth() : null;
    if (token && !auth) clearAuth();

    const loggedIn = !!token && !!auth;
    const isPublic = to.path === '/login' || to.path === '/register';

    if (!loggedIn && !isPublic) return { path: '/login', replace: true };
    if (loggedIn && isPublic) return homeFor(auth.role);
    if (loggedIn && to.meta.requiresAuth && to.meta.role && to.meta.role !== auth.role) {
        return homeFor(auth.role);
    }
    return true;
});

export default router;

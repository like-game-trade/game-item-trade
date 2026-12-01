// src/router/index.js
import { createRouter, createWebHistory } from 'vue-router';

const router = createRouter({
    history: createWebHistory(),
    routes: [
        {
            path: '/',
            redirect: '/login'
        },
        {
            path: '/login',
            name: 'Login',
            component: () => import('../views/Login.vue'),
            meta: { title: '登录' }
        },
        {
            path: '/register',
            name: 'Register',
            component: () => import('../views/Register.vue'),
            meta: { title: '注册' }
        },
        {
            path: '/items',
            name: 'ItemManage',
            component: () => import('../views/ItemManage.vue'),
            meta: { title: '道具管理', requiresAuth: true, role: 'admin' }
        },
        {
            path: '/category',
            name: 'CategoryManage',
            component: () => import('../views/CategoryManage.vue'),
            meta: { title: '分类管理', requiresAuth: true, role: 'admin' }
        },
        {
            path: '/trade',
            name: 'TradeManage',
            component: () => import('../views/TradeManage.vue'),
            meta: { title: '交易管理', requiresAuth: true, role: 'admin' }
        },
        {
            path: '/player',
            name: 'PlayerPanel',
            component: () => import('../views/PlayerPanel.vue'),
            meta: { title: '玩家中心', requiresAuth: true, role: 'player' }
        },
		{
		    path: '/players',
		    name: 'PlayerManage',
		    component: () => import('../views/PlayerManage.vue'),
		    meta: { title: '玩家管理', requiresAuth: true, role: 'admin' }
		}
    ]
});

// 登录守卫
router.beforeEach((to, from, next) => {
    document.title = to.meta.title || '🎮 游戏道具交易系统';

    const isPublic = to.path === '/login' || to.path === '/register';
    const token = localStorage.getItem('token');

    // 获取用户角色
    let userRole = null;
    const adminInfo = sessionStorage.getItem('userInfo');
    const playerInfo = sessionStorage.getItem('playerInfo');
    if (adminInfo) {
        try {
            userRole = JSON.parse(adminInfo).role || 'admin';
        } catch { userRole = 'admin'; }
    } else if (playerInfo) {
        try {
            userRole = JSON.parse(playerInfo).role || 'player';
        } catch { userRole = 'player'; }
    }

    // 未登录访问需要登录的页面 → 跳转登录
    if (!isPublic && !token) {
        next('/login');
        return;
    }

    // 已登录访问公共页面 → 根据角色跳转
    if (isPublic && token) {
        if (userRole === 'admin') {
            next('/items');
        } else if (userRole === 'player') {
            next('/player');
        } else {
            next('/items');
        }
        return;
    }

    // 页面角色校验
    if (to.meta.requiresAuth && to.meta.role) {
        if (to.meta.role !== userRole) {
            // 角色不匹配 → 跳转到对应主页
            if (userRole === 'admin') {
                next('/items');
            } else if (userRole === 'player') {
                next('/player');
            } else {
                next('/login');
            }
            return;
        }
    }

    next();
});

export default router;
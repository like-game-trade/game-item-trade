<template>
    <div class="login-page">
        <AnimatedBackground variant="portal" />

        <div class="login-card">
            <div class="login-header">
                <h2>🎮 游戏道具交易系统</h2>
                <p>请登录您的账号</p>
            </div>

            <el-form
                ref="loginFormRef"
                :model="loginForm"
                :rules="loginRules"
                label-width="80px"
            >
                <el-form-item label="角色">
                    <el-radio-group v-model="loginForm.role">
                        <el-radio value="admin">👑 管理员</el-radio>
                        <el-radio value="player">🎮 玩家</el-radio>
                    </el-radio-group>
                </el-form-item>

                <el-form-item label="账号" prop="account">
                    <el-input
                        v-model="loginForm.account"
                        placeholder="请输入账号"
                        prefix-icon="User"
                        clearable
                    />
                </el-form-item>

                <el-form-item label="密码" prop="pwd">
                    <el-input
                        v-model="loginForm.pwd"
                        type="password"
                        placeholder="请输入密码"
                        prefix-icon="Lock"
                        show-password
                        @keyup.enter="handleLogin"
                    />
                </el-form-item>

                <el-form-item>
                    <el-button
                        type="primary"
                        size="large"
                        :loading="loading"
                        class="login-submit"
                        @click="handleLogin"
                    >
                        登 录
                    </el-button>
                </el-form-item>

                <div class="register-link">
                    还没有账号？
                    <router-link to="/register">立即注册</router-link>
                </div>
            </el-form>
        </div>
    </div>
</template>

<script setup>
import { ref, reactive } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { adminLogin } from '../api/admin';
import { playerLogin } from '../api/player';
import { setAuth } from '../utils/auth';
import AnimatedBackground from '../components/AnimatedBackground.vue';

const router = useRouter();
const loginFormRef = ref(null);
const loading = ref(false);

const loginForm = reactive({
    role: 'admin',
    account: '',
    pwd: ''
});

const loginRules = {
    account: [
        { required: true, message: '请输入账号', trigger: 'blur' },
        { min: 2, max: 20, message: '账号长度为2-20位', trigger: 'blur' }
    ],
    pwd: [
        { required: true, message: '请输入密码', trigger: 'blur' },
        { min: 3, max: 30, message: '密码长度为3-30位', trigger: 'blur' }
    ]
};

const handleLogin = async () => {
    const valid = await loginFormRef.value?.validate().catch(() => false);
    if (!valid) return;

    loading.value = true;
    try {
        const { role, account, pwd } = loginForm;

        if (role === 'admin') {
            const res = await adminLogin({ admin_account: account, admin_pwd: pwd });
            const data = res.data || {};
            setAuth({ role: 'admin', id: data.id, admin_name: data.admin_name, name: data.admin_name, account: data.admin_account }, data.token);
            ElMessage.success('管理员登录成功，欢迎回来！');
            router.push('/items');
        } else {
            const res = await playerLogin({ player_account: account, player_pwd: pwd });
            const data = res.data || {};
            setAuth(
                { role: 'player', id: data.player_id, player_id: data.player_id, player_name: data.player_name, name: data.player_name, account: data.player_account, gold: data.gold },
                data.token
            );
            ElMessage.success(`玩家登录成功，欢迎 ${data.player_name}！`);
            router.push('/player');
        }
    } catch (error) {
        // 错误提示已在 axios 拦截器中统一处理
        console.warn('登录失败:', error && (error.message || error.msg || error));
    } finally {
        loading.value = false;
    }
};
</script>

<style scoped>
.login-page {
    position: relative;
    display: flex;
    justify-content: center;
    align-items: center;
    min-height: 100vh;
    padding: 24px;
    overflow: hidden;
}

/* 玻璃卡片 */
.login-card {
    position: relative;
    z-index: var(--z-content, 2);
    width: 440px;
    max-width: 100%;
    padding: 38px 34px 30px;
    background: var(--glass-bg);
    border: 1px solid var(--glass-border);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-glass), inset 0 1px 0 var(--glass-highlight);
    backdrop-filter: blur(18px) saturate(140%);
    -webkit-backdrop-filter: blur(18px) saturate(140%);
    animation: card-in 0.5s ease-out both;
}

/* 卡片顶部的一道霓虹光带 */
.login-card::before {
    content: '';
    position: absolute;
    top: 0;
    left: 12%;
    right: 12%;
    height: 2px;
    border-radius: 2px;
    background: linear-gradient(90deg, transparent, var(--accent-violet), var(--accent-cyan), transparent);
    opacity: 0.9;
    box-shadow: 0 0 18px rgba(139, 92, 246, 0.75);
}

.login-header {
    text-align: center;
    margin-bottom: 26px;
}

.login-header h2 {
    font-family: var(--font-pixel);
    font-size: 24px;
    line-height: 1.25;
    letter-spacing: 1px;
    color: var(--text-strong);
    margin-bottom: 8px;
    text-shadow: 0 0 18px rgba(139, 92, 246, 0.65);
}

.login-header p {
    font-family: var(--font-pixel);
    font-size: 12px;
    letter-spacing: 2px;
    color: var(--text-dim);
}

.register-link {
    text-align: center;
    font-size: 13px;
    color: var(--text-dim);
    margin-top: 6px;
    font-family: var(--font-pixel);
}

.register-link a {
    color: var(--accent-cyan);
    text-decoration: none;
    margin-left: 4px;
    text-shadow: 0 0 12px rgba(34, 211, 238, 0.55);
}

.register-link a:hover {
    color: #fff;
    text-decoration: underline;
}

/* 登录按钮铺满一行 */
.login-submit {
    width: 100%;
    margin-top: 4px;
}

/* ---- Element Plus 内部元素的暗色改造 ---- */
:deep(.el-form-item__label) {
    color: var(--text-body);
    font-family: var(--font-pixel);
    letter-spacing: 1px;
}

:deep(.el-input__wrapper) {
    background: rgba(255, 255, 255, 0.05);
    border: 1px solid rgba(255, 255, 255, 0.16);
    border-radius: 10px;
    box-shadow: none;
    padding: 4px 12px;
    transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

:deep(.el-input__wrapper:hover) {
    border-color: rgba(139, 92, 246, 0.55);
}

:deep(.el-input__wrapper.is-focus) {
    border-color: var(--accent-violet);
    box-shadow: 0 0 0 3px rgba(139, 92, 246, 0.22);
}

:deep(.el-input__inner) {
    color: var(--text-strong);
    font-family: var(--font-pixel);
    letter-spacing: 0.5px;
}

:deep(.el-input__inner::placeholder) {
    color: rgba(245, 240, 255, 0.32);
}

:deep(.el-input__prefix-inner),
:deep(.el-input__suffix-inner) {
    color: var(--text-dim);
}

:deep(.el-radio) {
    margin-right: 20px;
}

:deep(.el-radio__label) {
    color: var(--text-body);
    font-family: var(--font-pixel);
    letter-spacing: 1px;
}

:deep(.el-radio__inner) {
    background: rgba(255, 255, 255, 0.06);
    border-color: rgba(255, 255, 255, 0.35);
}

:deep(.el-radio.is-checked .el-radio__inner) {
    background: var(--accent-violet);
    border-color: var(--accent-violet);
    box-shadow: 0 0 12px rgba(139, 92, 246, 0.7);
}

:deep(.el-radio.is-checked .el-radio__label) {
    color: var(--text-strong);
}

/* 表单校验错误提示也跟随暗色 */
:deep(.el-form-item__error) {
    color: #ff8b96;
    font-family: var(--font-pixel);
}

@keyframes card-in {
    from {
        opacity: 0;
        transform: translateY(18px) scale(0.985);
    }
    to {
        opacity: 1;
        transform: translateY(0) scale(1);
    }
}

@media (prefers-reduced-motion: reduce) {
    .login-card {
        animation: none;
    }
}
</style>

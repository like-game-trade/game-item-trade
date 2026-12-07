<template>
    <div class="register-page">
        <AnimatedBackground variant="astral" />

        <div class="register-card">
            <div class="register-header">
                <h2>📝 玩家注册</h2>
                <p>创建您的玩家账号（管理员账号由管理员在后台开通）</p>
            </div>

            <el-form
                ref="registerFormRef"
                :model="registerForm"
                :rules="registerRules"
                label-width="96px"
            >
                <el-form-item label="账号" prop="account">
                    <el-input
                        v-model="registerForm.account"
                        placeholder="请输入账号（唯一，字母/数字/下划线）"
                        prefix-icon="User"
                        clearable
                    />
                </el-form-item>

                <el-form-item label="昵称" prop="name">
                    <el-input
                        v-model="registerForm.name"
                        placeholder="请输入昵称"
                        prefix-icon="EditPen"
                        clearable
                    />
                </el-form-item>

                <el-form-item label="密码" prop="pwd">
                    <el-input
                        v-model="registerForm.pwd"
                        type="password"
                        placeholder="请输入密码（至少 6 位）"
                        prefix-icon="Lock"
                        show-password
                    />
                </el-form-item>

                <el-form-item label="确认密码" prop="confirmPwd">
                    <el-input
                        v-model="registerForm.confirmPwd"
                        type="password"
                        placeholder="请再次输入密码"
                        prefix-icon="Lock"
                        show-password
                    />
                </el-form-item>

                <el-form-item>
                    <el-button
                        type="primary"
                        size="large"
                        :loading="loading"
                        @click="handleRegister"
                        style="width: 100%"
                    >
                        注 册
                    </el-button>
                </el-form-item>

                <div class="login-link">
                    已有账号？
                    <router-link to="/login">返回登录</router-link>
                </div>
            </el-form>
        </div>
    </div>
</template>

<script setup>
import { ref, reactive } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { playerRegister } from '../api/player';
import AnimatedBackground from '../components/AnimatedBackground.vue';

const router = useRouter();
const registerFormRef = ref(null);
const loading = ref(false);

const registerForm = reactive({
    account: '',
    name: '',
    pwd: '',
    confirmPwd: ''
});

const validateConfirmPwd = (rule, value, callback) => {
    if (value !== registerForm.pwd) {
        callback(new Error('两次输入的密码不一致'));
    } else {
        callback();
    }
};

const registerRules = {
    account: [
        { required: true, message: '请输入账号', trigger: 'blur' },
        { min: 2, max: 20, message: '账号长度为2-20位', trigger: 'blur' },
        { pattern: /^[a-zA-Z0-9_]+$/, message: '账号只能包含字母、数字、下划线', trigger: 'blur' }
    ],
    name: [
        { required: true, message: '请输入昵称', trigger: 'blur' },
        { min: 1, max: 10, message: '昵称长度为1-10位', trigger: 'blur' }
    ],
    pwd: [
        { required: true, message: '请输入密码', trigger: 'blur' },
        { min: 6, max: 30, message: '密码长度为6-30位', trigger: 'blur' }
    ],
    confirmPwd: [
        { required: true, message: '请确认密码', trigger: 'blur' },
        { validator: validateConfirmPwd, trigger: 'blur' }
    ]
};

const handleRegister = async () => {
    const valid = await registerFormRef.value?.validate().catch(() => false);
    if (!valid) return;

    loading.value = true;
    try {
        await playerRegister({
            player_account: registerForm.account,
            player_pwd: registerForm.pwd,
            player_name: registerForm.name
        });
        ElMessage.success('注册成功，请登录！');
        router.push('/login');
    } catch (error) {
        // 错误提示已在 axios 拦截器中统一处理
    } finally {
        loading.value = false;
    }
};
</script>

<style scoped>
.register-page {
    position: relative;
    display: flex;
    justify-content: center;
    align-items: center;
    min-height: 100vh;
    padding: 24px;
    overflow: hidden;
}

.register-card {
    position: relative;
    z-index: var(--z-content, 2);
    width: 460px;
    max-width: 100%;
    padding: 36px 34px 28px;
    background: var(--glass-bg);
    border: 1px solid var(--glass-border);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-glass), inset 0 1px 0 var(--glass-highlight);
    backdrop-filter: blur(18px) saturate(140%);
    -webkit-backdrop-filter: blur(18px) saturate(140%);
    animation: card-in 0.5s ease-out both;
}

.register-card::before {
    content: '';
    position: absolute;
    top: 0;
    left: 12%;
    right: 12%;
    height: 2px;
    border-radius: 2px;
    background: linear-gradient(90deg, transparent, var(--accent-cyan), var(--accent-violet), transparent);
    opacity: 0.9;
    box-shadow: 0 0 18px rgba(34, 211, 238, 0.7);
}

.register-header {
    text-align: center;
    margin-bottom: 24px;
}

.register-header h2 {
    font-family: var(--font-pixel);
    font-size: 24px;
    line-height: 1.25;
    letter-spacing: 1px;
    color: var(--text-strong);
    margin-bottom: 8px;
    text-shadow: 0 0 18px rgba(34, 211, 238, 0.55);
}

.register-header p {
    font-family: var(--font-pixel);
    font-size: 12px;
    letter-spacing: 1px;
    color: var(--text-dim);
}

.login-link {
    text-align: center;
    font-size: 13px;
    color: var(--text-dim);
    margin-top: 6px;
    font-family: var(--font-pixel);
}

.login-link a {
    color: var(--accent-cyan);
    text-decoration: none;
    margin-left: 4px;
    text-shadow: 0 0 12px rgba(34, 211, 238, 0.55);
}

.login-link a:hover {
    color: #fff;
    text-decoration: underline;
}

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
    .register-card {
        animation: none;
    }
}
</style>

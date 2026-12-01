<template>
    <div class="login-container">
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
                        @click="handleLogin"
                        style="width: 100%"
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

const router = useRouter();
const loginFormRef = ref(null);
const loading = ref(false);

// 登录表单
const loginForm = reactive({
    role: 'admin',
    account: '',
    pwd: ''
});

// 前端校验规则
const loginRules = {
    account: [
        { required: true, message: '请输入账号', trigger: 'blur' },
        { min: 2, max: 20, message: '账号长度为2-20位', trigger: 'blur' }
    ],
    pwd: [
        { required: true, message: '请输入密码', trigger: 'blur' },
        { min: 3, max: 20, message: '密码长度为3-20位', trigger: 'blur' }
    ]
};

// 登录方法
const handleLogin = async () => {
    const valid = await loginFormRef.value?.validate().catch(() => false);
    if (!valid) return;

    loading.value = true;
    try {
        const { role, account, pwd } = loginForm;
        let res;

        if (role === 'admin') {
            // 管理员登录
            res = await adminLogin({
                admin_account: account,
                admin_pwd: pwd
            });
        } else {
            // 玩家登录
            res = await playerLogin({
                player_account: account,
                player_pwd: pwd
            });
        }

        if (res.code === 200) {
            // 存储用户信息
            const userData = res.data;
            localStorage.setItem('token', 'mock-token-' + Date.now());

            if (role === 'admin') {
                sessionStorage.setItem('userInfo', JSON.stringify({
                    ...userData,
                    role: 'admin'
                }));
                ElMessage.success('管理员登录成功，欢迎回来！');
                router.push('/items');
            } else {
                sessionStorage.setItem('playerInfo', JSON.stringify({
                    ...userData,
                    role: 'player'
                }));
                ElMessage.success(`玩家登录成功，欢迎 ${userData.player_name}！`);
                router.push('/player');
            }
        }
    } catch (error) {
        console.error('登录失败:', error);
    } finally {
        loading.value = false;
    }
};
</script>

<style scoped>
.login-container {
    display: flex;
    justify-content: center;
    align-items: center;
    min-height: 100vh;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.login-card {
    width: 420px;
    padding: 40px 35px;
    background: #fff;
    border-radius: 16px;
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
}

.login-header {
    text-align: center;
    margin-bottom: 30px;
}

.login-header h2 {
    font-size: 24px;
    color: #333;
    margin-bottom: 6px;
}

.login-header p {
    color: #999;
    font-size: 14px;
}

.register-link {
    text-align: center;
    font-size: 14px;
    color: #666;
    margin-top: 10px;
}

.register-link a {
    color: #667eea;
    text-decoration: none;
    font-weight: bold;
}

.register-link a:hover {
    text-decoration: underline;
}

:deep(.el-radio) {
    margin-right: 20px;
}
</style>
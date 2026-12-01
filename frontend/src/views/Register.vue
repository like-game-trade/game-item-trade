<template>
    <div class="register-container">
        <div class="register-card">
            <div class="register-header">
                <h2>📝 玩家注册</h2>
                <p>创建您的玩家账号（管理员账号由管理员在后台开通）</p>
            </div>

            <el-form
                ref="registerFormRef"
                :model="registerForm"
                :rules="registerRules"
                label-width="80px"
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
.register-container {
    display: flex;
    justify-content: center;
    align-items: center;
    min-height: 100vh;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.register-card {
    width: 460px;
    padding: 40px 35px;
    background: #fff;
    border-radius: 16px;
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
}

.register-header {
    text-align: center;
    margin-bottom: 26px;
}

.register-header h2 {
    font-size: 24px;
    color: #333;
    margin-bottom: 8px;
}

.register-header p {
    color: #999;
    font-size: 13px;
}

.login-link {
    text-align: center;
    font-size: 14px;
    color: #666;
    margin-top: 10px;
}

.login-link a {
    color: #667eea;
    text-decoration: none;
    font-weight: bold;
}

.login-link a:hover {
    text-decoration: underline;
}
</style>

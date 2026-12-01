<template>
    <div class="register-container">
        <div class="register-card">
            <div class="register-header">
                <h2>📝 注册</h2>
                <p>创建您的账号</p>
            </div>

            <el-form
                ref="registerFormRef"
                :model="registerForm"
                :rules="registerRules"
                label-width="80px"
            >
                <!-- 角色选择 -->
                <el-form-item label="角色" prop="role">
                    <el-radio-group v-model="registerForm.role">
                        <el-radio value="admin">👑 管理员</el-radio>
                        <el-radio value="player">🎮 玩家</el-radio>
                    </el-radio-group>
                    <div style="font-size:12px;color:#999;margin-top:4px;">
                        <span v-if="registerForm.role === 'admin'">管理员可管理所有道具、分类和交易</span>
                        <span v-if="registerForm.role === 'player'">玩家可上架道具、购买道具、管理自己的库存等</span>
                    </div>
                </el-form-item>

                <el-form-item label="账号" prop="account">
                    <el-input
                        v-model="registerForm.account"
                        placeholder="请输入账号（唯一）"
                        prefix-icon="User"
                        clearable
                    />
                </el-form-item>

                <el-form-item label="姓名" prop="name">
                    <el-input
                        v-model="registerForm.name"
                        placeholder="请输入姓名"
                        prefix-icon="EditPen"
                        clearable
                    />
                </el-form-item>

                <el-form-item label="密码" prop="pwd">
                    <el-input
                        v-model="registerForm.pwd"
                        type="password"
                        placeholder="请输入密码"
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
import { adminRegister } from '../api/admin';
import { playerRegister } from '../api/player';

const router = useRouter();
const registerFormRef = ref(null);
const loading = ref(false);

// 注册表单
const registerForm = reactive({
    role: 'admin',
    account: '',
    name: '',
    pwd: '',
    confirmPwd: ''
});

// 自定义校验：确认密码是否一致
const validateConfirmPwd = (rule, value, callback) => {
    if (value !== registerForm.pwd) {
        callback(new Error('两次输入的密码不一致'));
    } else {
        callback();
    }
};

// 前端校验规则
const registerRules = {
    role: [{ required: true, message: '请选择角色', trigger: 'change' }],
    account: [
        { required: true, message: '请输入账号', trigger: 'blur' },
        { min: 2, max: 20, message: '账号长度为2-20位', trigger: 'blur' },
        { pattern: /^[a-zA-Z0-9_]+$/, message: '账号只能包含字母、数字、下划线', trigger: 'blur' }
    ],
    name: [
        { required: true, message: '请输入姓名', trigger: 'blur' },
        { min: 1, max: 10, message: '姓名长度为1-10位', trigger: 'blur' }
    ],
    pwd: [
        { required: true, message: '请输入密码', trigger: 'blur' },
        { min: 3, max: 20, message: '密码长度为3-20位', trigger: 'blur' }
    ],
    confirmPwd: [
        { required: true, message: '请确认密码', trigger: 'blur' },
        { validator: validateConfirmPwd, trigger: 'blur' }
    ]
};

// 注册方法
const handleRegister = async () => {
    const valid = await registerFormRef.value?.validate().catch(() => false);
    if (!valid) return;

    loading.value = true;
    try {
        const { role, account, name, pwd } = registerForm;
        let res;

        if (role === 'admin') {
            // 管理员注册
            res = await adminRegister({
                admin_account: account,
                admin_pwd: pwd,
                admin_name: name,
                role: role
            });
        } else {
            // 玩家注册
            res = await playerRegister({
                player_account: account,
                player_pwd: pwd,
                player_name: name
            });
        }

        if (res.code === 200) {
            ElMessage.success('注册成功，请登录！');
            router.push('/login');
        }
    } catch (error) {
        console.error('注册失败:', error);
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
    background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
}

.register-card {
    width: 460px;
    padding: 35px 35px;
    background: #fff;
    border-radius: 16px;
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
}

.register-header {
    text-align: center;
    margin-bottom: 25px;
}

.register-header h2 {
    font-size: 24px;
    color: #333;
    margin-bottom: 6px;
}

.register-header p {
    color: #999;
    font-size: 14px;
}

.login-link {
    text-align: center;
    font-size: 14px;
    color: #666;
    margin-top: 10px;
}

.login-link a {
    color: #f5576c;
    text-decoration: none;
    font-weight: bold;
}

.login-link a:hover {
    text-decoration: underline;
}

:deep(.el-radio) {
    margin-right: 20px;
}
</style>
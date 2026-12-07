<template>
    <div class="category-manage app-page">
        <AnimatedBackground variant="crystal" />

        <!-- 顶部导航栏 -->
        <el-header class="header app-header">
            <div class="header-left">
                <h2>🎯 道具分类管理</h2>
                <span class="welcome">欢迎，{{ adminName }}</span>
            </div>
            <div class="header-right">
                <el-button type="primary" plain @click="mailDialogVisible = true">✉ 发送邮件</el-button>
                <el-button type="primary" plain @click="goBack">
                    <el-icon><ArrowLeft /></el-icon> 返回道具管理
                </el-button>
                <el-button type="danger" plain @click="handleLogout">退出登录</el-button>
            </div>
        </el-header>

        <div class="main-content">
            <el-card>
                <template #header>
                    <div style="display:flex;justify-content:space-between;align-items:center;">
                        <span><strong>📂 分类列表</strong></span>
                        <el-button type="primary" size="small" @click="openAddDialog">
                            <el-icon><Plus /></el-icon> 新增分类
                        </el-button>
                    </div>
                </template>

                <el-table :data="categories" stripe border>
                    <el-table-column type="index" label="序号" width="60" align="center" />
                    <el-table-column prop="cate_id" label="分类ID" width="100" align="center" />
                    <el-table-column prop="cate_name" label="分类名称" />
                    <el-table-column prop="cate_desc" label="描述" />
                    <el-table-column label="操作" width="120" align="center">
                        <template #default="{ row }">
                            <el-button type="danger" size="small" @click="handleDelete(row)">
                                <el-icon><Delete /></el-icon> 删除
                            </el-button>
                        </template>
                    </el-table-column>
                </el-table>
            </el-card>

            <!-- 新增分类弹窗 -->
            <el-dialog v-model="dialogVisible" title="新增分类" width="400px">
                <el-form :model="form" label-width="80px">
                    <el-form-item label="分类名称">
                        <el-input v-model="form.cate_name" placeholder="请输入分类名称" />
                    </el-form-item>
                    <el-form-item label="描述">
                        <el-input v-model="form.cate_desc" placeholder="请输入描述（可选）" />
                    </el-form-item>
                </el-form>
                <template #footer>
                    <el-button @click="dialogVisible = false">取消</el-button>
                    <el-button type="primary" @click="handleSubmit">确定</el-button>
                </template>
            </el-dialog>
        </div>
        <MailSendDialog v-model="mailDialogVisible" />
    </div>
</template>

<script setup>
import { ref, onMounted, computed } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Plus, Delete, ArrowLeft } from '@element-plus/icons-vue';
import request from '../api';
import AnimatedBackground from '../components/AnimatedBackground.vue';
import MailSendDialog from '../components/MailSendDialog.vue';

const router = useRouter();

// 发送邮件弹窗
const mailDialogVisible = ref(false);

const categories = ref([]);
const dialogVisible = ref(false);
const form = ref({ cate_name: '', cate_desc: '' });

// 获取管理员姓名
const adminName = computed(() => {
    const info = sessionStorage.getItem('userInfo');
    if (info) {
        try {
            return JSON.parse(info).admin_name || '管理员';
        } catch {
            return '管理员';
        }
    }
    return '管理员';
});

const loadCategories = async () => {
    const res = await request.get('/item/category');
    if (res.code === 200) categories.value = res.data;
};

const openAddDialog = () => {
    form.value = { cate_name: '', cate_desc: '' };
    dialogVisible.value = true;
};

const handleSubmit = async () => {
    if (!form.value.cate_name) {
        ElMessage.warning('请输入分类名称');
        return;
    }
    const res = await request.post('/item/category', form.value);
    if (res.code === 200) {
        ElMessage.success('新增成功');
        dialogVisible.value = false;
        categories.value = res.data;
    }
};

const handleDelete = (row) => {
    ElMessageBox.confirm(`确定要删除分类「${row.cate_name}」吗？`, '提示', {
        type: 'warning'
    }).then(async () => {
        const res = await request.delete(`/item/category/${row.cate_id}`);
        if (res.code === 200) {
            ElMessage.success('删除成功');
            categories.value = res.data;
        }
    }).catch(() => {});
};

// ========== 返回道具管理 ==========
const goBack = () => {
    router.push('/items');
};

// ========== 退出登录 ==========
const handleLogout = () => {
    ElMessageBox.confirm('确定要退出登录吗？', '提示').then(() => {
        localStorage.removeItem('token');
        sessionStorage.removeItem('userInfo');
        router.push('/login');
    }).catch(() => {});
};

onMounted(() => loadCategories());
</script>

<style scoped>
.category-manage {
    background: transparent;
}

.header-left {
    display: flex;
    align-items: center;
    gap: 20px;
}

.header-left h2 {
    font-size: 20px;
    margin: 0;
}

.welcome {
    color: var(--text-dim);
    font-size: 13px;
    font-family: var(--font-pixel);
}

.header-right {
    display: flex;
    align-items: center;
    gap: 12px;
}

.main-content {
    padding: 20px 24px 28px;
    max-width: 1400px;
    width: 100%;
    margin: 0 auto;
    position: relative;
    z-index: 2;
}
</style>
<template>
    <div class="player-manage">
        <!-- 顶部导航栏 -->
        <el-header class="header">
            <div class="header-left">
                <h2>👥 玩家管理</h2>
                <span class="welcome">欢迎，{{ adminName }}</span>
            </div>
            <div class="header-right">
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
                        <span><strong>📋 所有已注册玩家</strong></span>
                        <el-button type="primary" size="small" @click="loadPlayers" :loading="loading">
                            <el-icon><Refresh /></el-icon> 刷新
                        </el-button>
                    </div>
                </template>

                <el-table :data="playerList" stripe border v-loading="loading">
                    <el-table-column type="index" label="序号" width="60" align="center" />
                    <el-table-column prop="player_id" label="玩家ID" width="90" align="center" />
                    <el-table-column prop="player_account" label="账号" width="150" align="center" />
                    <el-table-column prop="player_name" label="姓名" width="120" align="center" />
                    <el-table-column prop="gold" label="金币" width="120" align="center">
                        <template #default="{ row }">
                            <span style="color:#f5a623;font-weight:bold;font-size:16px;">
                                🪙 {{ row.gold }}
                            </span>
                        </template>
                    </el-table-column>
                    <el-table-column prop="created_at" label="注册时间" min-width="180" align="center">
                        <template #default="{ row }">
                            {{ formatDate(row.created_at) }}
                        </template>
                    </el-table-column>
					<el-table-column label="操作" width="120" align="center" fixed="right">
					    <template #default="{ row }">
					        <el-button type="danger" size="small" @click="handleDeletePlayer(row)">
					            <el-icon><Delete /></el-icon> 注销
					        </el-button>
					    </template>
					</el-table-column>
                </el-table>

                <div class="stats">
                    👥 共 {{ playerList.length }} 位已注册玩家
                </div>
            </el-card>
        </div>
    </div>
</template>

<script setup>
import { ref, onMounted, computed } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { ArrowLeft, Refresh, Delete } from '@element-plus/icons-vue';
import { getPlayerList, deletePlayer } from '../api/admin';

const router = useRouter();
const loading = ref(false);
const playerList = ref([]);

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

// 格式化日期
const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    try {
        const date = new Date(dateStr);
        return date.toLocaleString('zh-CN', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });
    } catch {
        return dateStr;
    }
};

// 加载玩家列表
const loadPlayers = async () => {
    loading.value = true;
    try {
        const res = await getPlayerList();
        if (res.code === 200) {
            playerList.value = res.data || [];
        }
    } catch (error) {
        console.error('加载玩家列表失败:', error);
        ElMessage.error('加载玩家列表失败');
    } finally {
        loading.value = false;
    }
};

// 返回道具管理
const goBack = () => {
    router.push('/items');
};

// 退出登录
const handleLogout = () => {
    ElMessageBox.confirm('确定要退出登录吗？', '提示').then(() => {
        localStorage.removeItem('token');
        sessionStorage.removeItem('userInfo');
        router.push('/login');
    }).catch(() => {});
};

// ========== 注销玩家 ==========
const handleDeletePlayer = (row) => {
    ElMessageBox.confirm(
        `确定要注销玩家「${row.player_name}」吗？\n\n该玩家上架的所有道具将被删除，背包也将清空，此操作不可恢复！`,
        '注销确认',
        {
            confirmButtonText: '确定注销',
            cancelButtonText: '取消',
            type: 'warning'
        }
    ).then(async () => {
        try {
            const res = await deletePlayer(row.player_id);
            if (res.code === 200) {
                ElMessage.success(res.message || '注销成功');
                if (res.data) {
                    playerList.value = res.data;
                } else {
                    await loadPlayers();
                }
            }
        } catch (error) {
            console.error('注销失败:', error);
            ElMessage.error('注销失败，请重试');
        }
    }).catch(() => {});
};

onMounted(() => {
    loadPlayers();
});
</script>

<style scoped>
.player-manage {
    min-height: 100vh;
    background: #f0f2f5;
}

.header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0 24px;
    background: #fff;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
    height: 64px;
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
    color: #666;
    font-size: 14px;
}

.header-right {
    display: flex;
    gap: 12px;
}

.main-content {
    padding: 20px 24px;
    max-width: 1400px;
    margin: 0 auto;
}

:deep(.el-card) {
    border-radius: 8px;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
}

:deep(.el-table) {
    border-radius: 8px;
    overflow: hidden;
}

.stats {
    margin-top: 16px;
    padding: 12px 16px;
    background: #f5f7fa;
    border-radius: 8px;
    color: #666;
    font-size: 14px;
    text-align: right;
}
</style>
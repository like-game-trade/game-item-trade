<template>
    <div class="trade-manage">
        <!-- 顶部导航栏 -->
        <el-header class="header">
            <div class="header-left">
                <h2>💰 游戏道具交易管理</h2>
                <span class="welcome">欢迎，{{ adminName }}</span>
            </div>
            <div class="header-right">
                <el-button type="primary" plain @click="goToItems">
                    <el-icon><Reading /></el-icon> 道具管理
                </el-button>
                <el-button type="danger" plain @click="handleLogout">退出登录</el-button>
            </div>
        </el-header>

        <div class="main-content">
            <!-- 标签切换 -->
            <el-tabs v-model="activeTab" @tab-change="handleTabChange">
                <el-tab-pane label="📤 出售记录" name="sell">
                    <div class="toolbar">
                        <el-button type="success" @click="openSellDialog">
                            <el-icon><Plus /></el-icon> 出售道具
                        </el-button>
                    </div>
                    <el-table :data="sellRecords" stripe border v-loading="loading">
                        <el-table-column type="index" label="序号" width="60" align="center" />
                        <el-table-column prop="record_id" label="记录ID" width="90" align="center" />
                        <el-table-column prop="item_name" label="道具名称" min-width="140" />
                        <el-table-column prop="buyer" label="购买者" width="120" align="center" />
                        <el-table-column prop="sell_date" label="出售日期" width="120" align="center"><template #default="{ row }">{{ formatDate(row.sell_date) }}</template></el-table-column>
                        <el-table-column prop="quantity" label="数量" width="80" align="center" />
                        <el-table-column label="操作" width="150" align="center">
                            <template #default="{ row }">
                                <el-button
                                    type="success"
                                    size="small"
                                    @click="openRestockDialog(row.item_id, row.item_name)" :disabled="!row.item_id"
                                >
                                    补货
                                </el-button>
                            </template>
                        </el-table-column>
                    </el-table>
                    <div class="stats">🎯 共 {{ sellRecords.length }} 条出售记录</div>
                </el-tab-pane>

                <el-tab-pane label="📥 补货记录" name="restock">
                    <el-table :data="restockRecords" stripe border v-loading="restockLoading">
                        <el-table-column type="index" label="序号" width="60" align="center" />
                        <el-table-column prop="restock_id" label="补货ID" width="90" align="center" />
                        <el-table-column prop="item_name" label="道具名称" min-width="140" />
                        <el-table-column prop="restock_date" label="补货日期" width="120" align="center"><template #default="{ row }">{{ formatDate(row.restock_date) }}</template></el-table-column>
                        <el-table-column prop="quantity" label="数量" width="80" align="center" />
                    </el-table>
                    <div class="stats">📦 共 {{ restockRecords.length }} 条补货记录</div>
                </el-tab-pane>
            </el-tabs>
        </div>

        <!-- 出售弹窗 -->
        <el-dialog v-model="sellDialogVisible" title="💰 出售道具" width="450px">
            <el-form :model="sellForm" label-width="90px">
                <el-form-item label="选择道具">
                    <el-select
                        v-model="sellForm.item_id"
                        placeholder="请选择要出售的道具"
                        style="width:100%"
                        @change="onItemSelect"
                    >
                        <el-option
                            v-for="item in itemOptions"
                            :key="item.item_id"
                            :label="`${item.item_name}（库存：${item.stock}）`"
                            :value="item.item_id"
                            :disabled="item.stock <= 0"
                        />
                    </el-select>
                </el-form-item>
                <el-form-item label="道具名称">
                    <span>{{ sellForm.item_name || '请选择道具' }}</span>
                </el-form-item>
                <el-form-item label="购买者">
                    <el-input v-model="sellForm.buyer" placeholder="请输入购买者（玩家ID）" />
                </el-form-item>
                <el-form-item label="数量">
                    <el-input-number
                        v-model="sellForm.quantity"
                        :min="1"
                        :max="99"
                        style="width:100%"
                    />
                </el-form-item>
            </el-form>
            <template #footer>
                <el-button @click="sellDialogVisible = false">取消</el-button>
                <el-button type="primary" :loading="sellLoading" @click="handleSell">
                    确认出售
                </el-button>
            </template>
        </el-dialog>

        <!-- 补货弹窗 -->
        <el-dialog v-model="restockDialogVisible" title="📥 补货" width="400px">
            <el-form label-width="80px">
                <el-form-item label="道具名称">
                    <span>{{ restockTarget.item_name }}</span>
                </el-form-item>
                <el-form-item label="补货数量">
                    <el-input-number
                        v-model="restockTarget.quantity"
                        :min="1"
                        :max="99"
                        style="width:100%"
                    />
                </el-form-item>
            </el-form>
            <template #footer>
                <el-button @click="restockDialogVisible = false">取消</el-button>
                <el-button type="primary" :loading="restockLoading" @click="handleRestockConfirm">
                    确认补货
                </el-button>
            </template>
        </el-dialog>
    </div>
</template>

<script setup>
import { ref, onMounted, computed } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Plus, Reading } from '@element-plus/icons-vue';
import { formatDate } from '../utils/format';
import { getTradeList, sellItem, getRestockList, restockItem } from '../api/trade';
import { getItemList } from '../api/item';

const router = useRouter();
const loading = ref(false);
const restockLoading = ref(false);
const sellLoading = ref(false);

const activeTab = ref('sell');
const sellRecords = ref([]);
const restockRecords = ref([]);

// 管理员信息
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

// 出售弹窗
const sellDialogVisible = ref(false);
const itemOptions = ref([]);
const sellForm = ref({
    item_id: null,
    item_name: '',
    buyer: '',
    quantity: 1
});

// 补货弹窗
const restockDialogVisible = ref(false);
const restockTarget = ref({
    item_id: null,
    item_name: '',
    quantity: 1
});

// ========== 加载数据 ==========

const loadSellRecords = async () => {
    loading.value = true;
    try {
        const res = await getTradeList();
        if (res.code === 200) {
            sellRecords.value = res.data || [];
        }
    } catch (error) {
        console.error('加载出售记录失败:', error);
    } finally {
        loading.value = false;
    }
};

const loadRestockRecords = async () => {
    restockLoading.value = true;
    try {
        const res = await getRestockList();
        if (res.code === 200) {
            restockRecords.value = res.data || [];
        }
    } catch (error) {
        console.error('加载补货记录失败:', error);
    } finally {
        restockLoading.value = false;
    }
};

const loadItemsForSell = async () => {
    try {
        const res = await getItemList();
        if (res.code === 200) {
            itemOptions.value = res.data || [];
        }
    } catch (error) {
        console.error('加载道具列表失败:', error);
    }
};

// ========== 标签切换 ==========

const handleTabChange = (tab) => {
    if (tab === 'restock' && restockRecords.value.length === 0) {
        loadRestockRecords();
    }
};

// ========== 出售操作 ==========

const openSellDialog = () => {
    sellForm.value = { item_id: null, item_name: '', buyer: '', quantity: 1 };
    loadItemsForSell();
    sellDialogVisible.value = true;
};

const onItemSelect = (itemId) => {
    const item = itemOptions.value.find(i => i.item_id === itemId);
    if (item) {
        sellForm.value.item_name = item.item_name;
    }
};

const handleSell = async () => {
    const { item_id, buyer, quantity } = sellForm.value;
    if (!item_id) {
        ElMessage.warning('请选择道具');
        return;
    }
    if (!buyer || !buyer.trim()) {
        ElMessage.warning('请输入购买者');
        return;
    }

    sellLoading.value = true;
    try {
        const res = await sellItem({
            item_id,
            buyer: buyer.trim(),
            quantity: quantity || 1
        });
        if (res.code === 200) {
            ElMessage.success('出售成功');
            sellDialogVisible.value = false;
            sellRecords.value = res.data || [];
            await loadItemsForSell();
        }
    } catch (error) {
        console.error('出售失败:', error);
    } finally {
        sellLoading.value = false;
    }
};

// ========== 补货操作 ==========

const openRestockDialog = (itemId, itemName) => {
    restockTarget.value = {
        item_id: itemId,
        item_name: itemName,
        quantity: 1
    };
    restockDialogVisible.value = true;
};

const handleRestockConfirm = async () => {
    const { item_id, quantity } = restockTarget.value;
    if (!quantity || quantity < 1) {
        ElMessage.warning('请输入有效的补货数量');
        return;
    }

    restockLoading.value = true;
    try {
        const res = await restockItem(item_id, quantity);
        if (res.code === 200) {
            ElMessage.success(`补货成功 ${quantity} 件`);
            restockDialogVisible.value = false;
            restockRecords.value = res.data || [];
            await loadSellRecords();
            await loadItemsForSell();
        }
    } catch (error) {
        console.error('补货失败:', error);
    } finally {
        restockLoading.value = false;
    }
};

// ========== 跳转 & 退出 ==========

const goToItems = () => {
    router.push('/items');
};

const handleLogout = () => {
    ElMessageBox.confirm('确定要退出登录吗？', '提示').then(() => {
        localStorage.removeItem('token');
        sessionStorage.removeItem('userInfo');
        router.push('/login');
    }).catch(() => {});
};

// ========== 生命周期 ==========

onMounted(() => {
    loadSellRecords();
    loadItemsForSell();
});
</script>

<style scoped>
.trade-manage {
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

.header-right {
    display: flex;
    gap: 12px;
}

.main-content {
    padding: 20px 24px;
    max-width: 1400px;
    margin: 0 auto;
}

.toolbar {
    display: flex;
    justify-content: flex-end;
    margin-bottom: 16px;
}

.stats {
    margin-top: 16px;
    padding: 12px 16px;
    background: #fff;
    border-radius: 8px;
    color: #666;
    font-size: 14px;
    text-align: right;
}

:deep(.el-table) {
    border-radius: 8px;
    overflow: hidden;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
}

:deep(.el-table th) {
    background-color: #f5f7fa !important;
}

:deep(.el-tabs__header) {
    background: #fff;
    padding: 0 16px;
    border-radius: 8px;
    margin-bottom: 16px;
}
</style>
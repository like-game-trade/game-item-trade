<template>
    <div class="item-manage">
        <!-- 顶部导航栏 -->
        <el-header class="header">
            <div class="header-left">
                <h2>游戏道具交易系统</h2>
                <span class="welcome">欢迎，{{ adminName }}</span>
            </div>
            <div class="header-right">
				<el-button type="primary" plain @click="goToPlayers">
				    <el-icon><User /></el-icon> 玩家管理
				</el-button>
                <el-button type="primary" plain @click="goToCategory">
                    <el-icon><Menu /></el-icon> 分类管理
                </el-button>
                <el-button type="primary" plain @click="goToTrade">
                    <el-icon><Reading /></el-icon> 交易管理
                </el-button>
                <el-button type="danger" plain @click="handleLogout">退出登录</el-button>
            </div>
        </el-header>

        <!-- 主内容 -->
        <div class="main-content">
            <!-- 搜索和操作栏 -->
            <div class="toolbar">
                <div class="toolbar-left">
                    <el-input
                        v-model="searchKeyword"
                        placeholder="请输入道具名称搜索"
                        clearable
                        style="width: 260px; margin-right: 12px"
                        @clear="resetSearch"
                        @keyup.enter="handleSearch"
                    >
                        <template #prefix>
                            <el-icon><Search /></el-icon>
                        </template>
                    </el-input>
                    <el-button type="primary" @click="handleSearch">
                        <el-icon><Search /></el-icon> 搜索
                    </el-button>
                    <el-button @click="resetSearch">重置</el-button>
                </div>
                <div class="toolbar-right">
                    <el-button type="success" @click="openAddDialog">
                        <el-icon><Plus /></el-icon> 上架道具
                    </el-button>
                </div>
            </div>

            <!-- 道具表格 -->
            <el-table
                :data="tableData"
                stripe
                border
                style="width: 100%"
                v-loading="loading"
            >
                <el-table-column type="index" label="序号" width="70" align="center" :index="(i) => (itemPage - 1) * itemPageSize + i + 1" />
                <el-table-column prop="item_id" label="道具ID" width="100" align="center" />
                <el-table-column prop="item_name" label="道具名称" min-width="150" />
                <el-table-column prop="seller" label="出售者" width="120" align="center" />
                <el-table-column prop="category_name" label="分类" width="120" align="center">
                    <template #default="{ row }">
                        <el-tag>{{ row.category_name }}</el-tag>
                    </template>
                </el-table-column>
                <el-table-column prop="price" label="售价（金币）" width="120" align="center">
                    <template #default="{ row }">
                        <span style="color: #f56c6c; font-weight: bold;">
                            🪙 {{ formatPrice(row.price) }}
                        </span>
                    </template>
                </el-table-column>
                <el-table-column prop="stock" label="库存" width="100" align="center">
                    <template #default="{ row }">
                        <el-tag :type="row.stock > 0 ? 'success' : 'danger'">
                            {{ row.stock }}
                        </el-tag>
                    </template>
                </el-table-column>
                <el-table-column label="操作" width="220" align="center" fixed="right">
                    <template #default="{ row }">
                        <el-button type="primary" size="small" @click="openEditDialog(row)">
                            <el-icon><Edit /></el-icon> 编辑
                        </el-button>
                        <el-button type="danger" size="small" @click="handleDelete(row)">
                            <el-icon><Delete /></el-icon> 下架
                        </el-button>
                    </template>
                </el-table-column>
            </el-table>

            <!-- 数据统计 -->
                        <!-- 数据统计 -->
            <div class="stats">
                🎯 共 {{ itemTotal }} 件道具（第 {{ itemPage }} / {{ itemTotalPages }} 页）
            </div>
            <div style="display:flex;justify-content:center;margin-top:16px;">
                <el-pagination
                    background
                    layout="total, sizes, prev, pager, next, jumper"
                    :total="itemTotal"
                    :current-page="itemPage"
                    :page-size="itemPageSize"
                    :page-sizes="[10, 20, 50]"
                    @current-change="onItemPageChange"
                    @size-change="onItemSizeChange"
                />
            </div>
        </div>

        <!-- 新增/编辑弹窗 -->
        <el-dialog
            v-model="dialogVisible"
            :title="dialogTitle"
            width="520px"
            @close="resetForm"
        >
            <el-form
                ref="itemFormRef"
                :model="itemForm"
                :rules="itemRules"
                label-width="90px"
            >
                <el-form-item label="道具名称" prop="item_name">
                    <el-input v-model="itemForm.item_name" placeholder="请输入道具名称" />
                </el-form-item>
                <el-form-item label="出售者" prop="seller">
                    <el-input v-model="itemForm.seller" placeholder="请输入出售者（玩家ID/网名）" />
                </el-form-item>
                <el-form-item label="分类" prop="category_name">
                    <el-select v-model="itemForm.category_name" placeholder="请选择分类" style="width:100%">
                        <el-option
                            v-for="item in categoryList"
                            :key="item.cate_id"
                            :label="item.cate_name"
                            :value="item.cate_name"
                        />
                    </el-select>
                </el-form-item>
                <el-form-item label="售价（金币）" prop="price">
                    <el-input-number
                        v-model="itemForm.price"
                        :min="0"
                        :precision="0"
                        :step="10"
                        controls-position="right"
                        style="width: 100%"
                        placeholder="请输入售价"
                    />
                </el-form-item>
                <el-form-item label="库存" prop="stock">
                    <el-input-number
                        v-model="itemForm.stock"
                        :min="0"
                        :step="1"
                        controls-position="right"
                        style="width: 100%"
                        placeholder="请输入库存数量"
                    />
                </el-form-item>
            </el-form>
            <template #footer>
                <el-button @click="dialogVisible = false">取消</el-button>
                <el-button type="primary" :loading="submitLoading" @click="handleSubmit">
                    确 定
                </el-button>
            </template>
        </el-dialog>
    </div>
</template>

<script setup>
import { ref, reactive, onMounted, computed } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { getItemList, searchItems, addItem, updateItem, deleteItem, adminRemoveItem } from '../api/item';
import request from '../api/index';

import { Search, Plus, Edit, Delete, Menu, Reading, User } from '@element-plus/icons-vue';
import { formatPrice } from '../utils/format';



const router = useRouter();
const loading = ref(false);
const submitLoading = ref(false);

// 获取当前管理员姓名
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

// 表格数据
const tableData = ref([]);
const searchKeyword = ref('');
const itemPage = ref(1);
const itemPageSize = ref(10);
const itemTotal = ref(0);
const itemTotalPages = ref(1);

// 分类列表
const categoryList = ref([]);

// 弹窗控制
const dialogVisible = ref(false);
const dialogTitle = ref('上架道具');
const isEdit = ref(false);
const editId = ref(null);

// 跳转到交易管理
const goToTrade = () => {
    router.push('/trade');
};

// 表单数据
const itemForm = reactive({
    item_name: '',
    seller: '',
    category_name: '',
    price: 0,
    stock: 0
});

const itemFormRef = ref(null);

// 表单校验规则
const itemRules = {
    item_name: [{ required: true, message: '请输入道具名称', trigger: 'blur' }],
    seller: [{ required: true, message: '请输入出售者', trigger: 'blur' }],
    category_name: [{ required: true, message: '请选择分类', trigger: 'change' }],
    price: [{ required: true, message: '请输入售价', trigger: 'blur' }],
    stock: [{ required: true, message: '请输入库存', trigger: 'blur' }]
};

// 加载道具列表
const loadItems = async (page = itemPage.value) => {
    loading.value = true;
    try {
        const res = await getItemList({
            page,
            pageSize: itemPageSize.value,
            keyword: searchKeyword.value.trim() || undefined
        });
        if (res.code === 200) {
            const data = res.data || {};
            tableData.value = data.list || [];
            itemTotal.value = data.total || 0;
            itemPage.value = data.page || page;
            itemTotalPages.value = data.totalPages || 1;
            itemPageSize.value = data.pageSize || itemPageSize.value;
        }
    } catch (error) {
        console.error('加载道具失败:', error);
        ElMessage.error('加载道具失败，请检查后端服务');
    } finally {
        loading.value = false;
    }
};

const onItemPageChange = (page) => {
    loadItems(page);
};

const onItemSizeChange = (size) => {
    itemPageSize.value = size;
    loadItems(1);
};

const handleSearch = () => {
    loadItems(1);
};
const resetSearch = () => {
    searchKeyword.value = '';
    loadItems(1);
};

// 加载分类列表
const loadCategories = async () => {
    try {
        const res = await request.get('/item/category');
        if (res.code === 200) {
            categoryList.value = res.data || [];
        }
    } catch (error) {
        console.error('加载分类失败:', error);
    }
};

// 搜索


// 重置搜索


// 跳转到分类管理
const goToCategory = () => {
    router.push('/category');
};

const goToPlayers = () => {
    router.push('/players');
};

// 打开新增弹窗
const openAddDialog = () => {
    dialogTitle.value = '上架道具';
    isEdit.value = false;
    editId.value = null;
    resetForm();
    dialogVisible.value = true;
};

// 打开编辑弹窗（回显数据）
const openEditDialog = (row) => {
    dialogTitle.value = '编辑道具';
    isEdit.value = true;
    editId.value = row.item_id;
    Object.assign(itemForm, {
        item_name: row.item_name,
        seller: row.seller,
        category_name: row.category_name,
        price: row.price,
        stock: row.stock
    });
    dialogVisible.value = true;
};

// 重置表单
const resetForm = () => {
    Object.assign(itemForm, {
        item_name: '',
        seller: '',
        category_name: '',
        price: 0,
        stock: 0
    });
    itemFormRef.value?.clearValidate();
};

// 提交表单（新增/编辑）
const handleSubmit = async () => {
    const valid = await itemFormRef.value?.validate().catch(() => false);
    if (!valid) return;

    submitLoading.value = true;
    try {
        let res;
        if (isEdit.value) {
            res = await updateItem(editId.value, itemForm);
        } else {
            res = await addItem(itemForm);
        }
        if (res.code === 200) {
            ElMessage.success(isEdit.value ? '更新成功' : '上架成功');
            dialogVisible.value = false;
            await loadItems(itemPage.value);
                if (tableData.value.length === 0 && itemPage.value > 1) await loadItems(itemPage.value - 1);
        }
    } catch (error) {
        console.error('提交失败:', error);
        ElMessage.error('操作失败，请重试');
    } finally {
        submitLoading.value = false;
    }
};

// 下架道具（二次确认）
const handleDelete = (row) => {
    const isPlayerItem = row.owner_type === 'player';
    const tip = isPlayerItem 
        ? `确定要下架「${row.item_name}」吗？该道具将退回玩家背包。` 
        : `确定要下架道具《${row.item_name}》吗？此操作不可恢复！`;

    ElMessageBox.confirm(tip, '下架确认', {
        confirmButtonText: '确定下架',
        cancelButtonText: '取消',
        type: 'warning'
    }).then(async () => {
        try {
            const res = await adminRemoveItem(row.item_id);
            if (res.code === 200) {
                ElMessage.success(res.message || '下架成功');
                await loadItems(itemPage.value);
                if (tableData.value.length === 0 && itemPage.value > 1) await loadItems(itemPage.value - 1);
            }
        } catch (error) {
            console.error('下架失败:', error);
            ElMessage.error('下架失败，请重试');
        }
    }).catch(() => {});
};

// 退出登录
const handleLogout = () => {
    ElMessageBox.confirm('确定要退出登录吗？', '提示', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'info'
    }).then(() => {
        localStorage.removeItem('token');
        sessionStorage.removeItem('userInfo');
        router.push('/login');
        ElMessage.success('已退出登录');
    }).catch(() => {});
};

// 页面挂载时加载数据
onMounted(() => {
    loadItems();
    loadCategories();
});
</script>

<style scoped>
.item-manage {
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
    position: sticky;
    top: 0;
    z-index: 10;
}

.header-left {
    display: flex;
    align-items: center;
    gap: 20px;
}

.header-left h2 {
    font-size: 20px;
    color: #333;
    margin: 0;
}

.welcome {
    color: #666;
    font-size: 14px;
}

.header-right {
    display: flex;
    align-items: center;
    gap: 12px;
}

.main-content {
    padding: 20px 24px;
    max-width: 1400px;
    margin: 0 auto;
}

.toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 16px;
    flex-wrap: wrap;
    gap: 12px;
}

.toolbar-left {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
}

.toolbar-right {
    display: flex;
    gap: 8px;
}

.stats {
    margin-top: 16px;
    padding: 12px 16px;
    background: #fff;
    border-radius: 8px;
    color: #666;
    font-size: 14px;
    text-align: right;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
}

/* Element Plus 表格样式优化 */
:deep(.el-table) {
    border-radius: 8px;
    overflow: hidden;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
}

:deep(.el-table th) {
    background-color: #f5f7fa !important;
}

:deep(.el-dialog) {
    border-radius: 12px;
}

:deep(.el-dialog__header) {
    border-bottom: 1px solid #eee;
    padding-bottom: 16px;
    margin-bottom: 16px;
}
</style>
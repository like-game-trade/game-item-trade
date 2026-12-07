<template>
    <div class="player-panel app-page">
        <AnimatedBackground variant="market" />

        <!-- 顶部导航栏 -->
        <el-header class="header app-header">
            <div class="header-left">
                <h2>🎮 玩家中心</h2>
                <span class="welcome">欢迎，{{ playerName }}</span>
                <el-tag type="success" size="large">
                    🪙 {{ playerGold }} 金币
                </el-tag>
            </div>
            <div class="header-right">
                <el-button type="danger" plain @click="handleLogout">退出登录</el-button>
            </div>
        </el-header>

        <div class="main-content">
            <!-- 标签切换 -->
            <el-tabs v-model="activeTab" @tab-change="handleTabChange">
				
				<el-tab-pane label="🎒 我的背包" name="backpack">
				    <el-table :data="backpackItems" stripe border v-loading="backpackLoading">
				        <el-table-column type="index" label="序号" width="60" align="center" />
				        <el-table-column prop="backpack_id" label="ID" width="80" align="center" />
				        <el-table-column prop="item_name" label="道具名称" min-width="140" />
				        <el-table-column prop="category_name" label="分类" width="120" align="center" />
				        <el-table-column prop="quantity" label="数量" width="100" align="center">
				            <template #default="{ row }">
				                <el-tag type="success">{{ row.quantity }}</el-tag>
				            </template>
				        </el-table-column>
				        <el-table-column label="操作" width="180" align="center" fixed="right">
				            <template #default="{ row }">
				                <el-button type="primary" size="small" 
				                           @click="openSellFromBackpack(row)"
				                           :disabled="row.quantity <= 0">
				                    上架出售
				                </el-button>
				            </template>
				        </el-table-column>
				    </el-table>
				    <div class="stats">🎒 共 {{ backpackItems.length }} 种道具</div>
				</el-tab-pane>
				
                <!-- 我的道具 -->
                <el-tab-pane label="📦 我的道具" name="myItems">
                    <div class="toolbar">
                        </div>
                    <el-table :data="myItems" stripe border v-loading="loading">
                        <el-table-column type="index" label="序号" width="60" align="center" />
                        <el-table-column prop="item_id" label="道具ID" width="80" align="center" />
                        <el-table-column prop="item_name" label="道具名称" min-width="130" />
                        <el-table-column prop="category_name" label="分类" width="100" align="center" />
                        <el-table-column prop="price" label="售价（金币）" width="120" align="center">
                            <template #default="{ row }">
                                🪙 {{ row.price }}
                            </template>
                        </el-table-column>
                        <el-table-column prop="stock" label="库存" width="80" align="center" />
                        <el-table-column label="操作" width="240" align="center" fixed="right">
                            <template #default="{ row }">
                                <el-button type="primary" size="small" @click="openEditDialog(row)">
                                    编辑
                                </el-button>
                                <el-button type="danger" size="small" @click="handleDelete(row)">
                                    下架
                                </el-button>
                                <el-button type="success" size="small" @click="openRestockDialog(row)">
                                    补货
                                </el-button>
                            </template>
                        </el-table-column>
                    </el-table>
                    <div class="stats">📦 共 {{ myItems.length }} 件道具</div>
                </el-tab-pane>

                <!-- 商城 -->
                <el-tab-pane label="🏪 商城" name="shop">
                    <div class="toolbar" style="justify-content: space-between; align-items: center;">
                        <el-select
                            v-model="shopCategory"
                            placeholder="全部分类"
                            clearable
                            style="width: 180px"
                            @change="onShopCategoryChange"
                        >
                            <el-option label="全部分类" value="" />
                            <el-option
                                v-for="item in categoryList"
                                :key="item.cate_id"
                                :label="item.cate_name"
                                :value="item.cate_name"
                            />
                        </el-select>
                        <span style="color:#999;font-size:13px;">默认「宝物」分类优先排序</span>
                    </div>
                    <el-table :data="shopItems" stripe border v-loading="shopLoading">
                        <el-table-column type="index" label="序号" width="60" align="center" :index="(i) => (shopPage - 1) * shopPageSize + i + 1" />
                        <el-table-column prop="item_id" label="道具ID" width="80" align="center" />
                        <el-table-column prop="item_name" label="道具名称" min-width="130" />
                        <el-table-column prop="seller" label="出售者" width="120" align="center" />
                        <el-table-column prop="category_name" label="分类" width="100" align="center" />
                        <el-table-column prop="price" label="售价（金币）" width="120" align="center">
                            <template #default="{ row }">
                                🪙 {{ row.price }}
                            </template>
                        </el-table-column>
                        <el-table-column prop="stock" label="库存" width="80" align="center" />
                        <el-table-column label="操作" width="180" align="center" fixed="right">
                            <template #default="{ row }">
                                <el-button
                                    type="primary"
                                    size="small"
                                    @click="openBuyDialog(row)"
                                    :disabled="row.stock <= 0"
                                >
                                    购买
                                </el-button>
                            </template>
                        </el-table-column>
                    </el-table>
                    <div class="stats">🏪 共 {{ shopTotal }} 件可购买道具（第 {{ shopPage }} / {{ shopTotalPages }} 页）</div>
                    <div style="display:flex;justify-content:center;margin-top:16px;">
                        <el-pagination
                            background
                            layout="total, sizes, prev, pager, next, jumper"
                            :total="shopTotal"
                            :current-page="shopPage"
                            :page-size="shopPageSize"
                            :page-sizes="[10, 20, 50]"
                            @current-change="onShopPageChange"
                            @size-change="onShopSizeChange"
                        />
                    </div>
                </el-tab-pane>

                <!-- 交易记录 -->
                <el-tab-pane label="📜 我的交易记录" name="records">
                    <el-table :data="tradeRecords" stripe border v-loading="recordsLoading">
                        <el-table-column type="index" label="序号" width="60" align="center" />
                        <el-table-column prop="item_name" label="道具名称" min-width="130" />
                        <el-table-column prop="buyer" label="购买者" width="120" align="center" />
                        <el-table-column prop="quantity" label="数量" width="80" align="center" />
                        <el-table-column prop="total_price" label="总价（金币）" width="130" align="center">
                            <template #default="{ row }">
                                🪙 {{ row.total_price }}
                            </template>
                        </el-table-column>
                        <el-table-column prop="sell_date" label="交易日期" width="120" align="center"><template #default="{ row }">{{ formatDate(row.sell_date) }}</template></el-table-column>
                    </el-table>
                    <div class="stats">📜 共 {{ tradeRecords.length }} 条交易记录</div>
                </el-tab-pane>

                <!-- 邮箱 -->
                <el-tab-pane name="mail">
                    <template #label>
                        <span class="mail-tab-label">
                            📧 邮箱
                            <el-badge v-if="unreadCount > 0" :value="unreadCount" class="mail-badge" />
                        </span>
                    </template>

                    <el-table :data="mails" stripe border v-loading="mailLoading" empty-text="暂无邮件">
                        <el-table-column type="index" label="序号" width="60" align="center" />
                        <el-table-column prop="mail_title" label="邮件标题" min-width="150">
                            <template #default="{ row }">
                                <span :class="{ 'mail-unread-title': !row.is_read }">{{ row.mail_title }}</span>
                            </template>
                        </el-table-column>
                        <el-table-column prop="sender_name" label="发件人" width="120" align="center" />
                        <el-table-column prop="mail_content" label="内容" min-width="260" show-overflow-tooltip />                        <el-table-column label="附件" width="200">
                            <template #default="{ row }">
                                <span v-if="row.attachments && row.attachments.length">
                                    {{ row.attachments.map(a => a.item_name + '×' + a.quantity).join('、') }}
                                </span>
                                <span v-else>无</span>
                            </template>
                        </el-table-column>
                        <el-table-column label="状态" width="110" align="center">
                            <template #default="{ row }">
                                <el-tag v-if="row.is_claimed" type="success" size="small">已领取</el-tag>
                                <el-tag v-else-if="!row.is_read" type="danger" size="small">未读</el-tag>
                                <el-tag v-else type="info" size="small">已读</el-tag>
                            </template>
                        </el-table-column>
                        <el-table-column prop="created_at" label="收到时间" width="170" align="center">
                            <template #default="{ row }">{{ formatDate(row.created_at) }}</template>
                        </el-table-column>
                        <el-table-column label="操作" width="250" align="center" fixed="right">
                            <template #default="{ row }">
                                <el-button type="primary" size="small" @click="openMail(row)">查看</el-button>
                                <el-button
                                    type="success"
                                    size="small"
                                    :disabled="row.is_claimed"
                                    @click="handleClaimMail(row)"
                                >
                                    {{ row.is_claimed ? '已领取' : '领取' }}
                                </el-button>
                                <el-button type="danger" size="small" @click="handleDeleteMail(row)">删除</el-button>
                            </template>
                        </el-table-column>
                    </el-table>
                    <div class="stats">📧 共 {{ mails.length }} 封邮件，未读 {{ unreadCount }} 封</div>

                    <!-- 邮件详情 -->
                    <el-dialog v-model="mailDialogVisible" :title="currentMail ? currentMail.mail_title : '邮件'" width="520px">
                        <template v-if="currentMail">
                            <p class="mail-sender">发件人：{{ currentMail.sender_name || '系统管理员' }}</p>
                            <p class="mail-content-text">{{ currentMail.mail_content }}</p>
                            <div class="mail-attach-title">附件：</div>
                            <ul class="mail-attach-list">
                                <li v-for="(a, i) in currentMail.attachments" :key="i">
                                    {{ a.item_name }} × {{ a.quantity }}
                                    <span class="mail-attach-cat">（{{ a.category_name }}）</span>
                                </li>
                            </ul>
                        </template>
                        <template #footer>
                            <el-button @click="mailDialogVisible = false">关闭</el-button>
                            <el-button
                                v-if="currentMail && !currentMail.is_claimed"
                                type="success"
                                @click="handleClaimMail(currentMail)"
                            >
                                领取奖励
                            </el-button>
                            <el-button
                                v-if="currentMail"
                                type="danger"
                                plain
                                @click="handleDeleteMail(currentMail)"
                            >
                                删除邮件
                            </el-button>
                        </template>
                    </el-dialog>
                </el-tab-pane>
            </el-tabs>
        </div>

        <!-- 上架弹窗 -->
        <!-- 编辑弹窗 -->
        <el-dialog v-model="editDialogVisible" title="✏️ 编辑道具" width="450px">
            <el-form :model="editForm" label-width="90px">
                <el-form-item label="道具名称">
                    <el-input v-model="editForm.item_name" placeholder="请输入道具名称" />
                </el-form-item>
                <el-form-item label="分类">
                    <el-select v-model="editForm.category_name" placeholder="请选择分类" style="width:100%">
                        <el-option
                            v-for="item in categoryList"
                            :key="item.cate_id"
                            :label="item.cate_name"
                            :value="item.cate_name"
                        />
                    </el-select>
                </el-form-item>
                <el-form-item label="售价（金币）">
                    <el-input-number
                        v-model="editForm.price"
                        :min="0"
                        :step="10"
                        style="width:100%"
                    />
                </el-form-item>
                <el-form-item label="库存">
                    <el-input-number
                        v-model="editForm.stock"
                        :min="0"
                        :step="1"
                        style="width:100%"
                    />
                </el-form-item>
            </el-form>
            <template #footer>
                <el-button @click="editDialogVisible = false">取消</el-button>
                <el-button type="primary" :loading="editLoading" @click="handleEdit">
                    确认修改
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
                        :max="restockTarget.maxQuantity || 99"
                        style="width:100%"
                    />
                    <div style="font-size:12px;color:#999;margin-top:4px;">
                        背包可用：{{ restockTarget.maxQuantity || 0 }} 个
                    </div>
                </el-form-item>
            </el-form>
            <template #footer>
                <el-button @click="restockDialogVisible = false">取消</el-button>
                <el-button type="primary" :loading="restockLoading" @click="handleRestockConfirm">
                    确认补货
                </el-button>
            </template>
        </el-dialog>

        <!-- 购买弹窗 -->
        <el-dialog v-model="buyDialogVisible" title="🛒 购买道具" width="400px">
            <el-form label-width="80px">
                <el-form-item label="道具名称">
                    <span>{{ buyTarget.item_name }}</span>
                </el-form-item>
                <el-form-item label="单价">
                    🪙 {{ buyTarget.price }}
                </el-form-item>
                <el-form-item label="库存">
                    {{ buyTarget.stock }}
                </el-form-item>
                <el-form-item label="购买数量">
                    <el-input-number
                        v-model="buyTarget.quantity"
                        :min="1"
                        :max="buyTarget.stock"
                        style="width:100%"
                        @change="updateBuyTotal"
                    />
                </el-form-item>
                <el-form-item label="总价">
                    <span style="color:#f56c6c;font-weight:bold;font-size:18px;">
                        🪙 {{ buyTarget.total || 0 }}
                    </span>
                </el-form-item>
            </el-form>
            <template #footer>
                <el-button @click="buyDialogVisible = false">取消</el-button>
                <el-button type="primary" :loading="buyLoading" @click="handleBuyConfirm">
                    确认购买
                </el-button>
            </template>
        </el-dialog>
		
		<!-- 从背包上架弹窗 -->
		<el-dialog v-model="sellFromBackpackDialogVisible" title="📤 上架出售（从背包）" width="450px">
		    <el-form :model="sellFromBackpackForm" label-width="100px">
		        <el-form-item label="道具名称">
		            <span>{{ sellFromBackpackForm.item_name }}</span>
		        </el-form-item>
		        <el-form-item label="分类">
		            <span>{{ sellFromBackpackForm.category_name }}</span>
		        </el-form-item>
		        <el-form-item label="背包数量">
		            <el-tag type="success">{{ sellFromBackpackForm.maxQuantity }}</el-tag>
		        </el-form-item>
		        <el-form-item label="上架数量">
		            <el-input-number
		                v-model="sellFromBackpackForm.stock"
		                :min="1"
		                :max="sellFromBackpackForm.maxQuantity"
		                style="width:100%"
		            />
		        </el-form-item>
		        <el-form-item label="售价（金币）">
		            <el-input-number
		                v-model="sellFromBackpackForm.price"
		                :min="0"
		                :step="10"
		                style="width:100%"
		            />
		        </el-form-item>
		    </el-form>
		    <template #footer>
		        <el-button @click="sellFromBackpackDialogVisible = false">取消</el-button>
		        <el-button type="primary" :loading="sellLoading" @click="handleSellFromBackpack">
		            确认上架
		        </el-button>
		    </template>
		</el-dialog>
    </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Plus } from '@element-plus/icons-vue';
import {
    getMyItems,
    playerUpdateItem,
    playerDeleteItem,
    playerRestock,
    getShopItems,
    playerBuy,
    getMyTrades,
    getMe,
	getBackpack,           // ← 背包
	sellFromBackpack,      // ← 背包
	unsellToBackpack       // ← 背包
} from '../api/player';
import { formatDate } from '../utils/format';
import { getMails, readMail, claimMail, deleteMail } from '../api/mail';
import AnimatedBackground from '../components/AnimatedBackground.vue';
import request from '../api';

const router = useRouter();

// ========== 玩家信息 ==========
const playerId = ref(null);
const playerName = ref('');
const playerGold = ref(0);

// ========== 加载状态 ==========
const loading = ref(false);
const shopLoading = ref(false);
const recordsLoading = ref(false);
const sellLoading = ref(false);
const editLoading = ref(false);
const restockLoading = ref(false);
const buyLoading = ref(false);

// ========== 数据 ==========
const activeTab = ref('myItems');
const myItems = ref([]);
const shopItems = ref([]);
const shopPage = ref(1);
const shopPageSize = ref(10);
const shopTotal = ref(0);
const shopTotalPages = ref(1);
const shopCategory = ref('');
const tradeRecords = ref([]);
const categoryList = ref([]);
const backpackItems = ref([]);		//背包
const backpackLoading = ref(false);	//背包

// ========== 邮箱 ==========
const mails = ref([]);
const mailLoading = ref(false);
const mailDialogVisible = ref(false);
const currentMail = ref(null);

const unreadCount = computed(() => mails.value.filter((m) => !m.is_read).length);

const loadMails = async () => {
    if (!playerId.value) return;
    mailLoading.value = true;
    try {
        const res = await getMails(playerId.value);
        if (res.code === 200) {
            mails.value = res.data || [];
        }
    } catch (error) {
        console.error('加载邮箱失败:', error);
    } finally {
        mailLoading.value = false;
    }
};

// 打开邮件详情：未读则自动标记为已读
const openMail = async (mail) => {
    currentMail.value = mail;
    mailDialogVisible.value = true;
    if (!mail.is_read) {
        try {
            await readMail(mail.mail_id);
            mail.is_read = true;
        } catch (error) {
            console.error('标记已读失败:', error);
        }
    }
};

// 领取附件：成功后刷新邮箱、背包与金币
const handleClaimMail = async (mail) => {
    if (mail.is_claimed) return;
    mailLoading.value = true;
    try {
        await claimMail(mail.mail_id);
        ElMessage.success('领取成功');
        mailDialogVisible.value = false;
        await loadMails();
        await loadBackpack();
        await refreshMe();
    } catch (error) {
        // 错误提示已由 axios 拦截器统一处理
    } finally {
        mailLoading.value = false;
    }
};

// 删除邮件：已读/未读、已领取/未领取都允许
const handleDeleteMail = async (mail) => {
    try {
        await ElMessageBox.confirm(
            `确定删除邮件「${mail.mail_title}」吗？${mail.is_claimed ? '' : '邮件中未领取的奖励会一并失效。'}`,
            '删除邮件',
            { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' }
        );
    } catch {
        return;
    }
    mailLoading.value = true;
    try {
        await deleteMail(mail.mail_id);
        ElMessage.success('邮件已删除');
        mailDialogVisible.value = false;
        await loadMails();
    } catch (error) {
        // 拦截器已提示
    } finally {
        mailLoading.value = false;
    }
};

// ========== 上架弹窗 ==========
// ========== 编辑弹窗 ==========
const editDialogVisible = ref(false);
const editForm = ref({
    item_id: null,
    item_name: '',
    category_name: '',
    price: 0,
    stock: 0
});

// ========== 补货弹窗 ==========
const restockDialogVisible = ref(false);
const restockTarget = ref({
    item_id: null,
    item_name: '',
    quantity: 1,
	maxQuantity: 0
});

// ========== 购买弹窗 ==========
const buyDialogVisible = ref(false);
const buyTarget = ref({
    item_id: null,
    item_name: '',
    price: 0,
    stock: 0,
    quantity: 1,
    total: 0
});

// ========== 获取玩家信息 ==========
const loadPlayerInfo = () => {
    const info = sessionStorage.getItem('playerInfo');
    if (info) {
        try {
            const data = JSON.parse(info);
            playerId.value = data.player_id;
            playerName.value = data.player_name || '玩家';
            playerGold.value = data.gold || 0;
        } catch {
            console.error('解析玩家信息失败');
        }
    }
};

// ========== 加载我的道具 ==========
const loadMyItems = async () => {
    if (!playerId.value) return;
    loading.value = true;
    try {
        const res = await getMyItems(playerId.value);
        if (res.code === 200) {
            myItems.value = res.data || [];
        }
    } catch (error) {
        console.error('加载我的道具失败:', error);
    } finally {
        loading.value = false;
    }
};

// ========== 加载商城 ==========
const loadShop = async (page = shopPage.value) => {
    if (!playerId.value) return;
    shopLoading.value = true;
    try {
        const res = await getShopItems(playerId.value, {
            page,
            pageSize: shopPageSize.value,
            category: shopCategory.value || undefined
        });
        if (res.code === 200) {
            const data = res.data || {};
            shopItems.value = data.list || [];
            shopTotal.value = data.total || 0;
            shopPage.value = data.page || page;
            shopTotalPages.value = data.totalPages || 1;
            shopPageSize.value = data.pageSize || shopPageSize.value;
        }
    } catch (error) {
        console.error('加载商城失败:', error);
    } finally {
        shopLoading.value = false;
    }
};

const onShopPageChange = (page) => {
    loadShop(page);
};

const onShopSizeChange = (size) => {
    shopPageSize.value = size;
    loadShop(1);
};

const onShopCategoryChange = () => {
    loadShop(1);
};

// ========== 加载交易记录 ==========
const loadTradeRecords = async () => {
    if (!playerId.value) return;
    recordsLoading.value = true;
    try {
        const res = await getMyTrades(playerId.value);
        if (res.code === 200) {
            tradeRecords.value = res.data || [];
        }
    } catch (error) {
        console.error('加载交易记录失败:', error);
    } finally {
        recordsLoading.value = false;
    }
};

// ========== 加载背包 ==========
const loadBackpack = async () => {
    if (!playerId.value) return;
    backpackLoading.value = true;
    try {
        const res = await getBackpack(playerId.value);
        if (res.code === 200) {
            backpackItems.value = res.data || [];
        }
    } catch (error) {
        console.error('加载背包失败:', error);
    } finally {
        backpackLoading.value = false;
    }
};

// ========== 加载分类 ==========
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

// ========== 标签切换 ==========
const handleTabChange = (tab) => {
    if (tab === 'shop') loadShop(1);
    if (tab === 'records') loadTradeRecords();
    if (tab === 'backpack') loadBackpack();
    if (tab === 'mail') loadMails();
};

// ========== 上架 ==========
// ========== 编辑 ==========
const openEditDialog = (row) => {
    editForm.value = {
        item_id: row.item_id,
        item_name: row.item_name,
        category_name: row.category_name,
        price: row.price,
        stock: row.stock
    };
    editDialogVisible.value = true;
};

const handleEdit = async () => {
    const { item_id, item_name, category_name, price, stock } = editForm.value;
    editLoading.value = true;
    try {
        const res = await playerUpdateItem(item_id, {
            item_name,
            
            category_name,
            price,
            stock
        });
        if (res.code === 200) {
            ElMessage.success('修改成功');
            editDialogVisible.value = false;
            await loadMyItems();
        }
    } catch (error) {
        console.error('编辑失败:', error);
    } finally {
        editLoading.value = false;
    }
};

// ========== 下架道具 ==========
const handleDelete = (row) => {
    ElMessageBox.confirm(
        `确定要下架《${row.item_name}》吗？`,
        '下架确认',
        { type: 'warning' }
    ).then(async () => {
        try {
            const res = await playerDeleteItem(row.item_id, playerId.value);
            if (res.code === 200) {
                ElMessage.success('下架成功');
                //  接口返回的是 { backpack, items } 对象
                if (res.data) {
                    myItems.value = res.data.items || [];
                    backpackItems.value = res.data.backpack || [];
                }
            }
        } catch (error) {
            console.error('下架失败:', error);
        }
    }).catch(() => {});
};

// ========== 补货 ==========
const openRestockDialog = async (row) => {
    // 先查背包里这款道具还有多少个
    let maxQty = 0;
    try {
        const res = await getBackpack(playerId.value);
        if (res.code === 200) {
            const bp = (res.data || []).find(b => b.item_name === row.item_name);
            maxQty = bp ? bp.quantity : 0;
        }
    } catch (error) {
        console.error('查询背包失败:', error);
    }

    restockTarget.value = {
        item_id: row.item_id,
        item_name: row.item_name,
        quantity: 1,
        maxQuantity: maxQty
    };
    restockDialogVisible.value = true;
};

const handleRestockConfirm = async () => {
    const { item_id, quantity } = restockTarget.value;
    if (!quantity || quantity < 1) {
        ElMessage.warning('请输入有效数量');
        return;
    }

    restockLoading.value = true;
    try {
        const res = await playerRestock(item_id, playerId.value, quantity);
        if (res.code === 200) {
            ElMessage.success(`补货成功 ${quantity} 件`);
            restockDialogVisible.value = false;
            //更新我的道具和背包
            if (res.data) {
                myItems.value = res.data.items || [];
                backpackItems.value = res.data.backpack || [];
            }
        }
    } catch (error) {
        console.error('补货失败:', error);
    } finally {
        restockLoading.value = false;
    }
};

// ========== 购买 ==========
const openBuyDialog = (row) => {
    buyTarget.value = {
        item_id: row.item_id,
        item_name: row.item_name,
        price: row.price,
        stock: row.stock,
        quantity: 1,
        total: row.price
    };
    buyDialogVisible.value = true;
};

const updateBuyTotal = () => {
    buyTarget.value.total = buyTarget.value.price * buyTarget.value.quantity;
};

// ========== 购买 ==========
const handleBuyConfirm = async () => {
    const { item_id, quantity, total } = buyTarget.value;
    if (quantity < 1) {
        ElMessage.warning('请输入有效数量');
        return;
    }

    if (total > playerGold.value) {
        ElMessage.warning(`金币不足！需要 ${total}，当前 ${playerGold.value}`);
        return;
    }

    buyLoading.value = true;
    try {
        const res = await playerBuy({
            buyer_id: playerId.value,
            item_id,
            quantity
        });

        if (res.code === 200) {
            ElMessage.success('购买成功');
            buyDialogVisible.value = false;

            // 1. 更新金币
            if (res.data && res.data.newGold !== undefined) {
                playerGold.value = res.data.newGold;
                const info = JSON.parse(sessionStorage.getItem('playerInfo') || '{}');
                info.gold = res.data.newGold;
                sessionStorage.setItem('playerInfo', JSON.stringify(info));
            }

            // 2. 刷新背包（优先用接口返回的）
            if (res.data && res.data.backpack) {
                backpackItems.value = res.data.backpack || [];
            } else {
                await loadBackpack();
            }

            // 3. 刷新商城、我的道具、交易记录
            await loadShop(shopPage.value);
            if (shopItems.value.length === 0 && shopPage.value > 1) await loadShop(shopPage.value - 1);
            await loadMyItems();
            await loadTradeRecords();
        }
    } catch (error) {
        console.error('购买失败:', error);
    } finally {
        buyLoading.value = false;
    }
};

// ========== 退出 ==========
const handleLogout = () => {
    ElMessageBox.confirm('确定要退出登录吗？', '提示').then(() => {
        localStorage.removeItem('token');
        sessionStorage.removeItem('playerInfo');
        router.push('/login');
    }).catch(() => {});
};

// ========== 生命周期 ==========
const refreshMe = async () => {
    try {
        const res = await getMe();
        if (res.code === 200 && res.data) {
            playerGold.value = res.data.gold;
            const info = JSON.parse(sessionStorage.getItem('playerInfo') || '{}');
            info.gold = res.data.gold;
            sessionStorage.setItem('playerInfo', JSON.stringify(info));
        }
    } catch (error) {
        // interceptor already shows the message
    }
};

onMounted(() => {
    loadPlayerInfo();
    loadMyItems();
    loadCategories();
    loadBackpack();
    loadMails();
    refreshMe();
});

// ========== 从背包上架弹窗 ==========
const sellFromBackpackDialogVisible = ref(false);
const sellFromBackpackForm = ref({
    backpack_id: null,
    item_name: '',
    category_name: '',
    maxQuantity: 0,
    price: 0,
    stock: 1
});

const openSellFromBackpack = (row) => {
    sellFromBackpackForm.value = {
        backpack_id: row.backpack_id,
        item_name: row.item_name,
        category_name: row.category_name,
        maxQuantity: row.quantity,
        price: 0,
        stock: 1
    };
    sellFromBackpackDialogVisible.value = true;
};

const handleSellFromBackpack = async () => {
    const { backpack_id, price, stock, maxQuantity } = sellFromBackpackForm.value;
    if (stock < 1) {
        ElMessage.warning('上架数量必须大于0');
        return;
    }
    if (stock > maxQuantity) {
        ElMessage.warning(`背包中数量不足，最多可上架 ${maxQuantity} 个`);
        return;
    }

    sellLoading.value = true;
    try {
        const res = await sellFromBackpack({
            player_id: playerId.value,
            backpack_id,
            price,
            stock
        });
        if (res.code === 200) {
            ElMessage.success('上架成功');
            sellFromBackpackDialogVisible.value = false;
            backpackItems.value = res.data.backpack || [];
            myItems.value = res.data.items || [];
        }
    } catch (error) {
        console.error('上架失败:', error);
    } finally {
        sellLoading.value = false;
    }
};
</script>

<style scoped>
.player-panel {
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

.toolbar {
    display: flex;
    justify-content: flex-end;
    margin-bottom: 16px;
}

/* ========== 邮箱样式 ========== */
.mail-tab-label {
    display: inline-flex;
    align-items: center;
    gap: 4px;
}

:deep(.mail-badge) {
    margin-left: 2px;
}

:deep(.mail-badge .el-badge__content) {
    background: var(--accent-red);
    border: none;
    box-shadow: 0 0 10px rgba(251, 86, 86, 0.7);
}

.mail-unread-title {
    color: var(--text-strong);
    font-weight: 600;
}

.mail-content-text {
    color: var(--text-body);
    line-height: 1.9;
    font-size: 14px;
    margin-bottom: 16px;
}

.mail-sender {
    color: var(--text-dim);
    font-size: 13px;
    font-family: var(--font-pixel);
    letter-spacing: 0.5px;
    margin-bottom: 10px;
}

.mail-attach-title {
    color: var(--text-dim);
    font-family: var(--font-pixel);
    letter-spacing: 1px;
    margin-bottom: 8px;
}

.mail-attach-list {
    margin: 0;
    padding-left: 18px;
    color: var(--text-body);
    line-height: 1.9;
    font-size: 13px;
}

.mail-attach-cat {
    color: var(--text-dim);
}
</style>
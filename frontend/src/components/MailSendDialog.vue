<template>
    <el-dialog
        :model-value="modelValue"
        title="发送邮件"
        width="780px"
        class="mail-send-dialog"
        @update:model-value="$emit('update:modelValue', $event)"
        @open="handleOpen"
    >
        <el-form label-width="90px" @submit.prevent>
            <!-- 收件人 -->
            <el-form-item label="收件人">
                <div class="recipient-row">
                    <el-select
                        v-model="form.player_ids"
                        multiple
                        filterable
                        collapse-tags
                        collapse-tags-tooltip
                        placeholder="请选择玩家（可多选）"
                        class="recipient-select"
                    >
                        <el-option
                            v-for="p in players"
                            :key="p.player_id"
                            :label="`${p.player_name}（${p.player_account}）`"
                            :value="p.player_id"
                        />
                    </el-select>
                    <el-checkbox
                        v-model="allSelected"
                        :indeterminate="isIndeterminate"
                        :disabled="players.length === 0"
                        @change="toggleAll"
                    >
                        全选
                    </el-checkbox>
                    <span class="recipient-count">已选 {{ form.player_ids.length }} / {{ players.length }}</span>
                </div>
            </el-form-item>

            <!-- 标题 -->
            <el-form-item label="标题">
                <el-input
                    v-model="form.mail_title"
                    maxlength="100"
                    show-word-limit
                    placeholder="例如：活动奖励补给"
                />
            </el-form-item>

            <!-- 备注 -->
            <el-form-item label="备注">
                <el-input
                    v-model="form.mail_content"
                    type="textarea"
                    :rows="3"
                    maxlength="500"
                    show-word-limit
                    placeholder="写给玩家的话（可不填）"
                />
            </el-form-item>

            <!-- 物品 -->
            <el-form-item label="物品">
                <div class="items-block">
                    <div v-for="(item, index) in form.items" :key="index" class="item-row">
                        <el-input
                            v-model="item.item_name"
                            class="item-name"
                            maxlength="100"
                            placeholder="物品名称"
                        />
                        <el-select v-model="item.category_name" class="item-category" placeholder="分类">
                            <el-option
                                v-for="c in categories"
                                :key="c.cate_name"
                                :label="c.cate_name"
                                :value="c.cate_name"
                            />
                        </el-select>
                        <el-input-number v-model="item.quantity" :min="1" :max="999" class="item-qty" />
                        <el-button
                            type="danger"
                            plain
                            size="small"
                            :disabled="form.items.length === 1"
                            @click="removeItem(index)"
                        >
                            删除
                        </el-button>
                    </div>
                    <el-button type="primary" plain size="small" @click="addItem">＋ 添加物品</el-button>
                    <span class="items-hint">分类只能从系统已有分类中选择</span>
                </div>
            </el-form-item>
        </el-form>

        <template #footer>
            <el-button @click="close">取消</el-button>
            <el-button type="primary" :loading="sending" @click="handleSend">发送</el-button>
        </template>
    </el-dialog>
</template>

<script setup>
import { computed, reactive, ref } from 'vue';
import { ElMessage } from 'element-plus';
import request from '../api';
import { getPlayerList, sendAdminMail } from '../api/admin';

const props = defineProps({
    modelValue: { type: Boolean, default: false }
});
const emit = defineEmits(['update:modelValue', 'sent']);

const players = ref([]);
const categories = ref([]);
const sending = ref(false);

const createEmptyItem = () => ({ item_name: '', category_name: '', quantity: 1 });

const form = reactive({
    player_ids: [],
    mail_title: '',
    mail_content: '',
    items: [createEmptyItem()]
});

const allSelected = computed({
    get: () => players.value.length > 0 && form.player_ids.length === players.value.length,
    set: (value) => {
        form.player_ids = value ? players.value.map((p) => p.player_id) : [];
    }
});

const isIndeterminate = computed(
    () => form.player_ids.length > 0 && form.player_ids.length < players.value.length
);

const toggleAll = (value) => {
    form.player_ids = value ? players.value.map((p) => p.player_id) : [];
};

const addItem = () => {
    if (form.items.length >= 20) {
        ElMessage.warning('单封邮件最多添加 20 种物品');
        return;
    }
    form.items.push(createEmptyItem());
};

const removeItem = (index) => {
    if (form.items.length === 1) return;
    form.items.splice(index, 1);
};

const resetForm = () => {
    form.player_ids = [];
    form.mail_title = '';
    form.mail_content = '';
    form.items = [createEmptyItem()];
};

const handleOpen = async () => {
    resetForm();
    try {
        const [playerRes, categoryRes] = await Promise.all([
            getPlayerList(),
            request({ url: '/item/category', method: 'GET' })
        ]);
        const playerData = playerRes.data;
        players.value = Array.isArray(playerData) ? playerData : (playerData && playerData.players) || [];
        categories.value = categoryRes.data || [];
    } catch (error) {
        console.error('加载收件人/分类失败:', error);
    }
};

const close = () => {
    emit('update:modelValue', false);
};

const handleSend = async () => {
    if (form.player_ids.length === 0) {
        ElMessage.warning('请至少选择一位玩家');
        return;
    }
    const title = form.mail_title.trim();
    if (!title) {
        ElMessage.warning('请填写邮件标题');
        return;
    }
    const items = form.items.filter((item) => item.item_name.trim() || item.category_name);
    if (items.length === 0) {
        ElMessage.warning('请至少添加一件物品');
        return;
    }
    const invalidIndex = items.findIndex((item) => !item.item_name.trim() || !item.category_name);
    if (invalidIndex >= 0) {
        ElMessage.warning(`第 ${invalidIndex + 1} 件物品的名称或分类未填写`);
        return;
    }

    sending.value = true;
    try {
        const res = await sendAdminMail({
            player_ids: form.player_ids,
            mail_title: title,
            mail_content: form.mail_content.trim(),
            items: items.map((item) => ({
                item_name: item.item_name.trim(),
                category_name: item.category_name,
                quantity: item.quantity
            }))
        });
        ElMessage.success(res.message || '邮件发送成功');
        emit('sent', res.data);
        close();
    } catch (error) {
        // 错误提示由 axios 拦截器统一处理
    } finally {
        sending.value = false;
    }
};
</script>

<style scoped>
.recipient-row {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    flex-wrap: wrap;
}

.recipient-select {
    flex: 1;
    min-width: 280px;
}

.recipient-count {
    color: var(--text-dim);
    font-size: 12px;
    font-family: var(--font-pixel);
}

.items-block {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 10px;
}

.items-block > .el-button {
    align-self: flex-start;
}

.item-row {
    display: flex;
    align-items: center;
    gap: 8px;
}

.item-name {
    flex: 1.4;
    min-width: 140px;
}

.item-category {
    flex: 1;
    min-width: 110px;
}

.item-qty {
    width: 110px;
    flex-shrink: 0;
}

.items-hint {
    color: var(--text-dim);
    font-size: 12px;
    font-family: var(--font-pixel);
}
</style>

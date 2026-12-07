<template>
    <div class="animated-bg" :class="`variant-${variant}`" aria-hidden="true">
        <div class="layer bg-base"></div>
        <div class="layer bg-glow"></div>
        <div class="layer bg-rings">
            <span class="ring ring-1"></span>
            <span class="ring ring-2"></span>
            <span class="ring ring-3"></span>
        </div>
        <div class="layer bg-grid"></div>
        <div class="layer bg-motes">
            <span v-for="mote in motes" :key="mote.id" class="mote" :style="mote.style"></span>
        </div>
        <div class="layer bg-sweep"></div>
        <div class="layer bg-vignette"></div>
    </div>
</template>

<script setup>
/**
 * 全屏动画背景。每个页面传不同 variant 得到不同主题：
 * portal（登录/注册）、market（商城）、forge（道具管理）、
 * crystal（分类管理）、ledger（交易管理）、guild（玩家管理）
 */
defineOptions({ name: 'AnimatedBackground' });

defineProps({
    variant: { type: String, default: 'portal' }
});

const rand = (min, max) => Math.random() * (max - min) + min;

// 浮尘位置在挂载时随机一次，之后由 CSS 动画驱动，不再变动
const motes = Array.from({ length: 22 }, (_, index) => ({
    id: index,
    style: {
        left: `${rand(2, 98).toFixed(2)}%`,
        top: `${rand(8, 96).toFixed(2)}%`,
        width: `${rand(2, 5).toFixed(1)}px`,
        height: `${rand(2, 5).toFixed(1)}px`,
        opacity: rand(0.25, 0.8).toFixed(2),
        animationDelay: `${rand(0, 9).toFixed(2)}s`,
        animationDuration: `${rand(7, 15).toFixed(2)}s`
    }
}));
</script>

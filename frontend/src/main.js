import { createApp } from 'vue';
import App from './App.vue';
import router from './router';

import ElementPlus from 'element-plus';
import 'element-plus/dist/index.css';
// Element Plus 官方暗色变量（配合 html.dark 生效）
import 'element-plus/theme-chalk/dark/css-vars.css';

// 全局设计变量、街机按钮、动画背景（放在 Element Plus 之后才能覆盖其默认样式）
import './styles/tokens.css';
import './styles/buttons.css';
import './styles/backgrounds.css';
import './styles/glass.css';
import * as ElementPlusIconsVue from '@element-plus/icons-vue';

import { syncSession } from './utils/auth';

// 整站启用暗色主题
document.documentElement.classList.add('dark');

// 启动时把 localStorage 中的登录信息镜像到 sessionStorage，兼容各页面旧的读取方式
syncSession();

const app = createApp(App);

for (const [key, component] of Object.entries(ElementPlusIconsVue)) {
    app.component(key, component);
}

app.use(router);
app.use(ElementPlus);
app.mount('#app');

// vendor-entry.js - 打包入口：注册全部 Fluent 组件，并暴露主题设置函数
// 组件依赖 CSS 设计令牌，必须调用 setTheme 注入，否则按钮等控件没有配色

// 逐一引入组件定义：包声明了 sideEffects，直接 import 包名会被 tree-shake 掉
import '@fluentui/web-components/button/define.js';
import '@fluentui/web-components/switch/define.js';
import '@fluentui/web-components/text-input/define.js';
import '@fluentui/web-components/textarea/define.js';
import '@fluentui/web-components/dropdown/define.js';
import '@fluentui/web-components/option/define.js';
import '@fluentui/web-components/checkbox/define.js';
import '@fluentui/web-components/dialog/define.js';
import '@fluentui/web-components/badge/define.js';
import '@fluentui/web-components/spinner/define.js';
import '@fluentui/web-components/progress-bar/define.js';
import '@fluentui/web-components/divider/define.js';
import '@fluentui/web-components/tooltip/define.js';
import { setTheme } from '@fluentui/web-components/theme/set-theme.js';
import { webLightTheme, webDarkTheme } from '@fluentui/tokens';

// 供 ui.js 调用：切换浅色 / 深色
function applyFluentTheme(dark) {
    setTheme(dark ? webDarkTheme : webLightTheme, document.body);
}

window.__fluent = {
    setTheme: applyFluentTheme,
    lightTheme: webLightTheme,
    darkTheme: webDarkTheme
};

export { setTheme, webLightTheme, webDarkTheme };

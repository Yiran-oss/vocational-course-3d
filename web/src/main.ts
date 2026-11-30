import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import 'element-plus/dist/index.css'
import 'element-plus/theme-chalk/dark/css-vars.css'
import App from './App.vue'
import router from './router'
import './style.css'

/** 调试开关：入口处记录，登录跳转后仍生效（Scene3D 用） */
if (new URLSearchParams(location.search).has('debug')) sessionStorage.setItem('vc-debug', '1')

createApp(App).use(router).use(ElementPlus, { locale: zhCn }).mount('#app')

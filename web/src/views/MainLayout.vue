<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  DataBoard, Files, Calendar, Warning, DocumentChecked, SwitchButton, Box, Tickets, MagicStick, Monitor,
} from '@element-plus/icons-vue'
import { store, logout } from '../store'

const route = useRoute()
const router = useRouter()

const menus = [
  { to: '/home', label: '首页大屏', icon: DataBoard },
  { to: '/base', label: '基础数据', icon: Files },
  { to: '/task', label: '排课工作台', icon: Calendar },
  { to: '/warn', label: '预警中心', icon: Warning },
  { to: '/approval', label: '排课审批', icon: DocumentChecked },
  { to: '/docs', label: '组件文档', icon: Box },
  { to: '/builder', label: '页面工厂', icon: MagicStick },
  { to: '/app/demo-app', label: '示例应用', icon: Monitor },
  { to: '/audit', label: '审计日志', icon: Tickets },
]

const visibleMenus = computed(() => {
  const allowed = store.perms?.menus
  return allowed ? menus.filter((m) => allowed.includes(m.to)) : menus
})
const current = computed(() => menus.find((m) => m.to === route.path)?.label ?? '')
const roleText = computed(() => ({
  admin: '教务管理员', teacher: '教师', student: '学生',
} as Record<string, string>)[store.user?.role ?? ''] ?? '')

async function doLogout() {
  await logout()
  ElMessage.success('已退出')
  router.push('/login')
}
</script>

<template>
  <el-container class="layout">
    <el-aside width="210px" class="aside">
      <div class="logo">
        <div class="mark">职</div>
        <span>选课排课系统</span>
      </div>

      <el-menu :default-active="route.path" router class="menu"
        background-color="#191a20" text-color="#bdbdc0"
        active-text-color="#ffffff" active-background-color="#000000">
        <el-menu-item v-for="m in visibleMenus" :key="m.to" :index="m.to">
          <el-icon><component :is="m.icon" /></el-icon>
          <span>{{ m.label }}</span>
        </el-menu-item>
      </el-menu>
    </el-aside>

    <el-container>
      <el-header class="header" height="55px">
        <div class="crumb">
          <span>首页</span>
          <el-icon class="sep"><i /></el-icon>
          <b>{{ current }}</b>
        </div>
        <div class="right">
          <el-tag size="small" type="success" effect="plain">第 1 周</el-tag>
          <div class="user">
            <span class="name">{{ store.user?.name }}</span>
            <span class="role">{{ roleText }}</span>
          </div>
          <el-button link :icon="SwitchButton" @click="doLogout">退出</el-button>
        </div>
      </el-header>

      <el-main class="main"><router-view /></el-main>
    </el-container>
  </el-container>
</template>

<style scoped>
.layout { height: 100vh; }
.aside { background: var(--aside-bg); display: flex; flex-direction: column; }
.logo { height: 55px; display: flex; align-items: center; gap: 10px; padding: 0 18px;
  color: #e5eaf3; font-size: 15px; font-weight: 600; letter-spacing: .5px; }
.mark { width: 26px; height: 26px; border-radius: 5px; display: grid; place-items: center;
  background: var(--el-color-primary); color: #fff; font-size: 14px; font-weight: 700; }
.menu { flex: 1; border-right: 0; }
.menu :deep(.el-menu-item) { height: 46px; line-height: 46px; margin: 2px 8px; border-radius: 5px; font-size: 13px; }
.menu :deep(.el-menu-item.is-active) { background: #000 !important; color: #fff; }
.menu :deep(.el-menu-item:hover) { background: #000 !important; }

.header { background: var(--header-bg); border-bottom: 1px solid var(--header-border);
  display: flex; align-items: center; justify-content: space-between; padding: 0 20px; }
.crumb { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--text-3); }
.crumb b { color: var(--text-1); font-weight: 600; }
.sep { color: #d0d3d9; font-size: 12px; }
.right { display: flex; align-items: center; gap: 16px; }
.user { display: flex; align-items: center; gap: 8px; }
.name { font-size: 13px; color: var(--text-1); }
.role { font-size: 12px; color: var(--text-3); }
.main { background: var(--page-bg); padding: 20px; overflow: auto; }
</style>

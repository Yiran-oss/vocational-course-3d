<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { store, logout } from '../store'

const route = useRoute()
const router = useRouter()

const menus = computed(() => [
  { to: '/home', label: '首页大屏', key: 'home' },
  { to: '/base', label: '基础数据', key: 'base' },
  { to: '/task', label: '排课工作台', key: 'task' },
  { to: '/warn', label: '预警中心', key: 'warn' },
  { to: '/approval', label: '排课审批', key: 'approval' },
])

async function doLogout() {
  await logout()
  ElMessage.success('已退出')
  router.push('/login')
}
</script>

<template>
  <el-container class="layout">
    <el-aside width="200px" class="side">
      <h2>选课排课</h2>
      <el-menu :default-active="route.path" router class="menu">
        <el-menu-item v-for="m in menus" :key="m.key" :index="m.to">{{ m.label }}</el-menu-item>
      </el-menu>
      <div class="who">
        <span>{{ store.user?.name }}</span>
        <el-tag size="small" effect="dark">{{ store.user?.role }}</el-tag>
        <el-button size="small" text @click="doLogout">退出</el-button>
      </div>
    </el-aside>
    <el-main class="main"><router-view /></el-main>
  </el-container>
</template>

<style scoped>
.layout { height: 100vh; }
.side { background: var(--panel); border-right: 1px solid var(--line);
  display: flex; flex-direction: column; }
h2 { margin: 0; padding: 16px 0; text-align: center; font-size: 16px;
  color: var(--title); letter-spacing: 2px; }
.menu { flex: 1; border-right: 0; background: transparent; }
.who { display: flex; align-items: center; gap: 8px; justify-content: center;
  padding: 12px 8px; border-top: 1px solid var(--line); font-size: 12px; }
.main { padding: 16px 18px; overflow: auto; }
</style>

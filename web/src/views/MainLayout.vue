<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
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
  router.push('/login')
}
</script>

<template>
  <div class="layout">
    <aside class="side">
      <h2>选课排课</h2>
      <nav>
        <router-link v-for="m in menus" :key="m.key" :to="m.to"
          :class="{ active: route.path === m.to }">{{ m.label }}</router-link>
      </nav>
      <div class="who">
        <span>{{ store.user?.name }} · {{ store.user?.role }}</span>
        <button @click="doLogout">退出</button>
      </div>
    </aside>
    <main class="main"><router-view /></main>
  </div>
</template>

<style scoped>
.layout { display: grid; grid-template-columns: 180px 1fr; height: 100vh; }
.side { background: var(--panel); border-right: 1px solid var(--line);
  display: flex; flex-direction: column; padding: 16px 10px; }
h2 { margin: 0 0 18px; font-size: 16px; color: var(--title); letter-spacing: 2px; text-align: center; }
nav { flex: 1; display: flex; flex-direction: column; gap: 4px; }
a { padding: 9px 12px; color: var(--text); text-decoration: none; font-size: 13px; border: 1px solid transparent; }
a:hover { background: rgba(41,180,203,.1); }
a.active { background: rgba(41,180,203,.18); color: var(--cyan); border-color: var(--line); }
.who { display: flex; flex-direction: column; gap: 6px; font-size: 12px; padding: 8px 4px; border-top: 1px solid var(--line); }
.who button { padding: 5px; background: transparent; border: 1px solid var(--line); color: var(--text); }
.main { overflow: auto; padding: 16px 18px; }
</style>

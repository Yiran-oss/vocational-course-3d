<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  DataBoard, Files, Calendar, Warning, DocumentChecked,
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
]

const current = computed(() => menus.find((m) => m.to === route.path))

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
  <div class="shell">
    <aside class="side">
      <div class="brand">
        <span class="logo">职</span>
        <div>
          <b>选课排课</b>
          <small>Vocational Course</small>
        </div>
      </div>

      <nav class="nav">
        <router-link v-for="m in menus" :key="m.to" :to="m.to" class="nav-item"
          :class="{ active: route.path === m.to }">
          <el-icon :size="16"><component :is="m.icon" /></el-icon>
          <span>{{ m.label }}</span>
        </router-link>
      </nav>

      <div class="user">
        <div class="avatar">{{ store.user?.name?.[0] ?? 'U' }}</div>
        <div class="info">
          <b>{{ store.user?.name }}</b>
          <small>{{ roleText }}</small>
        </div>
        <el-button size="small" text class="logout" @click="doLogout">退出</el-button>
      </div>
    </aside>

    <div class="content">
      <header class="topbar">
        <div class="crumb">
          <span>选课排课</span><em>/</em><b>{{ current?.label ?? '' }}</b>
        </div>
        <div class="right">
          <el-tag size="small" type="success" effect="plain">第 1 周</el-tag>
          <span class="date">{{ new Date().toLocaleDateString('zh-CN') }}</span>
        </div>
      </header>
      <main class="main"><router-view /></main>
    </div>
  </div>
</template>

<style scoped>
.shell { display: grid; grid-template-columns: 220px 1fr; height: 100vh; }

/* 侧边：深色品牌区 */
.side { background: var(--brand-900); display: flex; flex-direction: column; }
.brand { display: flex; align-items: center; gap: 10px; padding: 18px 18px 16px; }
.logo { width: 30px; height: 30px; display: grid; place-items: center; border-radius: 7px;
  background: linear-gradient(135deg, #29b4cb, #0f8fa8); color: #05111f; font-weight: 700; }
.brand b { display: block; color: #e8f1f8; font-size: 14px; letter-spacing: .5px; }
.brand small { color: #6f88a3; font-size: 10px; letter-spacing: .5px; }

.nav { flex: 1; padding: 8px 10px; display: flex; flex-direction: column; gap: 2px; overflow: auto; }
.nav-item { display: flex; align-items: center; gap: 10px; padding: 9px 12px; border-radius: 7px;
  color: #9fb4c9; text-decoration: none; font-size: 13px; transition: background .16s ease, color .16s ease; }
.nav-item:hover { background: rgba(255,255,255,.05); color: #dbe7f2; }
.nav-item.active { background: rgba(41,180,203,.16); color: #7fe0f0; box-shadow: inset 2px 0 0 #29b4cb; }

.user { display: flex; align-items: center; gap: 9px; padding: 12px 14px;
  border-top: 1px solid rgba(255,255,255,.07); }
.avatar { width: 28px; height: 28px; border-radius: 50%; background: #1b3550; color: #9fd7e6;
  display: grid; place-items: center; font-size: 12px; }
.info { flex: 1; min-width: 0; }
.info b { display: block; color: #e8f1f8; font-size: 12px; font-weight: 500;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.info small { color: #6f88a3; font-size: 10px; }
.logout { color: #8aa3bb !important; }

/* 内容：浅色 */
.content { display: flex; flex-direction: column; min-width: 0; }
.topbar { height: 52px; flex: 0 0 52px; display: flex; align-items: center; justify-content: space-between;
  padding: 0 24px; background: #fff; border-bottom: 1px solid var(--border); }
.crumb { font-size: 13px; color: var(--text-3); display: flex; align-items: center; gap: 6px; }
.crumb b { color: var(--text-1); font-weight: 600; }
.crumb em { font-style: normal; color: #c8cfd9; }
.right { display: flex; align-items: center; gap: 12px; }
.date { font-size: 12px; color: var(--text-3); }
.main { flex: 1; overflow: auto; padding: 22px 24px; }
</style>

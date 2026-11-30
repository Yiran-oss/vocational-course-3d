<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { api, type Warning } from '../api'

const router = useRouter()
const items = ref<Warning[]>([])
const summary = ref<Record<string, number>>({})
const loading = ref(false)

const levelType = (l: string) => (l === 'P1' ? 'danger' : l === 'P2' ? 'warning' : 'info')
const levelText = (l: string) => (l === 'P1' ? 'P1 阻断' : l === 'P2' ? 'P2 待处理' : 'P3 提醒')

async function load() {
  loading.value = true
  try {
    const res = await api.warnings()
    items.value = res.items
    summary.value = res.summary
  } finally {
    loading.value = false
  }
}

function locate(w: Warning) {
  if (w.target.roomId) router.push({ path: '/task', query: { room: w.target.roomId } })
  else if (w.rule === 'pending-backlog') router.push('/approval')
}

onMounted(load)
</script>

<template>
  <div>
    <div class="head">
      <h2>预警中心</h2>
      <el-button size="small" :loading="loading" @click="load">刷新</el-button>
    </div>

    <el-row :gutter="12" class="stats">
      <el-col :span="8"><el-card shadow="never" class="stat p1">
        <b>{{ summary.P1 ?? 0 }}</b><span>P1 阻断</span></el-card></el-col>
      <el-col :span="8"><el-card shadow="never" class="stat p2">
        <b>{{ summary.P2 ?? 0 }}</b><span>P2 待处理</span></el-card></el-col>
      <el-col :span="8"><el-card shadow="never" class="stat p3">
        <b>{{ summary.P3 ?? 0 }}</b><span>P3 提醒</span></el-card></el-col>
    </el-row>

    <el-table :data="items" size="small" border v-loading="loading" empty-text="暂无预警">
      <el-table-column label="级别" width="110">
        <template #default="{ row }">
          <el-tag size="small" :type="levelType(row.level)" effect="dark">{{ levelText(row.level) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="message" label="问题描述" min-width="320" />
      <el-table-column label="操作" width="120">
        <template #default="{ row }">
          <el-button size="small" text type="primary" @click="locate(row)">定位</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-alert class="tip" type="info" :closable="false" show-icon
      title="预警由规则引擎实时推导：教室容量、教室类型、教师课时、待审积压。" />
  </div>
</template>

<style scoped>
.head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
h2 { margin: 0; font-size: 16px; color: var(--title); }
.stats { margin-bottom: 14px; }
.stat { border: 2px solid var(--line); background: transparent; }
.stat b { display: block; font-size: 24px; }
.stat span { font-size: 12px; opacity: .75; }
.stat.p1 b { color: #f97316; }
.stat.p2 b { color: #fbbf24; }
.stat.p3 b { color: #38bdf8; }
.tip { margin-top: 14px; }
</style>

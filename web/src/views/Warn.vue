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
  } finally { loading.value = false }
}
function locate(w: Warning) {
  if (w.target.roomId) router.push({ path: '/task', query: { room: w.target.roomId } })
  else if (w.rule === 'pending-backlog') router.push('/approval')
}
onMounted(load)
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1>预警中心</h1>
        <div class="sub">规则引擎实时推导：容量、教室类型、教师课时、待审积压</div>
      </div>
      <el-button :loading="loading" @click="load">刷新</el-button>
    </div>

    <el-row :gutter="16" class="stats">
      <el-col :span="8" v-for="s in [
        { k: 'P1', label: 'P1 阻断', cls: 'p1' },
        { k: 'P2', label: 'P2 待处理', cls: 'p2' },
        { k: 'P3', label: 'P3 提醒', cls: 'p3' },
      ]" :key="s.k">
        <div class="card stat" :class="s.cls">
          <b class="num">{{ summary[s.k] ?? 0 }}</b>
          <span>{{ s.label }}</span>
        </div>
      </el-col>
    </el-row>

    <div class="card">
      <div class="card-head"><h3>预警列表</h3>
        <el-tag size="small" effect="plain">{{ items.length }} 条</el-tag></div>
      <div class="card-body">
        <el-table :data="items" v-loading="loading" empty-text="暂无预警">
          <el-table-column label="级别" width="120">
            <template #default="{ row }">
              <el-tag size="small" :type="levelType(row.level)" effect="light">{{ levelText(row.level) }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="message" label="问题描述" min-width="340" />
          <el-table-column label="操作" width="100" align="right">
            <template #default="{ row }">
              <el-button size="small" link type="primary" @click="locate(row)">定位</el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </div>
  </div>
</template>

<style scoped>
.stats { margin-bottom: 16px; }
.stat { padding: 16px 18px; display: flex; align-items: baseline; gap: 10px; }
.stat b { font-size: 28px; font-weight: 700; }
.stat span { font-size: 13px; color: var(--text-3); }
.stat.p1 b { color: var(--danger); }
.stat.p2 b { color: var(--warning); }
.stat.p3 b { color: #0ea5e9; }
</style>

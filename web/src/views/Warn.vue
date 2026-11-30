<script setup lang="ts">
import { computed } from 'vue'
import { store } from '../store'

const occupancy = computed(() => store.meta?.stats.rooms ?? [])
const teachers = computed(() => {
  const m = store.meta
  if (!m) return []
  return m.teachers.map((t) => ({ name: t.name, lessons: m.schedules.filter((s) => s.teacherId === t.id).length }))
})
</script>

<template>
  <div>
    <h2>预警中心</h2>
    <el-row :gutter="14">
      <el-col :span="12">
        <el-card shadow="never" class="panel">
          <template #header>教室占用监控</template>
          <div v-for="r in occupancy" :key="r.roomId" class="row">
            <span>{{ r.name }}</span>
            <el-progress :percentage="Math.min(100, Math.round(r.rate * 100))" :stroke-width="8" :show-text="false" style="flex:1" />
            <em>{{ r.used }} 节</em>
          </div>
        </el-card>
      </el-col>
      <el-col :span="12">
        <el-card shadow="never" class="panel">
          <template #header>教师课时</template>
          <div v-for="t in teachers" :key="t.name" class="row">
            <span>{{ t.name }}</span>
            <el-progress :percentage="Math.min(100, Math.round(t.lessons / 16 * 100))" :stroke-width="8" :show-text="false" style="flex:1" />
            <em>{{ t.lessons }} 节</em>
          </div>
        </el-card>
      </el-col>
    </el-row>
    <el-alert class="tip" type="info" :closable="false" show-icon
      title="排课冲突会在提交时返回具体原因，本条为监控视图。" />
  </div>
</template>

<style scoped>
h2 { margin: 0 0 14px; font-size: 16px; color: var(--title); }
.panel { background: var(--panel); border: 2px solid var(--line); min-height: 240px; }
.row { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; font-size: 12px; }
.row span { width: 96px; }
.row em { font-style: normal; font-size: 11px; opacity: .7; width: 46px; text-align: right; }
.tip { margin-top: 14px; }
</style>

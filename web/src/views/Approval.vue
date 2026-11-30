<script setup lang="ts">
import { computed } from 'vue'
import { store } from '../store'

const rows = computed(() => (store.meta?.schedules ?? []).slice(0, 10))

function nameOf(kind: 'courses' | 'classes' | 'teachers', id: string) {
  const m = store.meta
  if (!m) return id
  return (m[kind] as { id: string; name: string }[]).find((x) => x.id === id)?.name ?? id
}
</script>

<template>
  <div class="approval">
    <h2>排课审批</h2>
    <p class="tip">演示版本：已排课记录展示为「已通过」，后续接状态机与审批意见。</p>
    <table>
      <thead><tr><th>课程</th><th>班级</th><th>教师</th><th>时间</th><th>状态</th></tr></thead>
      <tbody>
        <tr v-for="r in rows" :key="r.id">
          <td>{{ nameOf('courses', r.courseId) }}</td>
          <td>{{ nameOf('classes', r.classId) }}</td>
          <td>{{ nameOf('teachers', r.teacherId) }}</td>
          <td>第{{ r.slot.week }}周 周{{ '一二三四五'[r.slot.day - 1] }} 第{{ r.slot.period }}节</td>
          <td><span class="ok">已通过</span></td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
h2 { margin: 0 0 8px; font-size: 16px; color: var(--title); }
.tip { font-size: 12px; opacity: .6; margin: 0 0 14px; }
table { width: 100%; border-collapse: collapse; font-size: 12px; }
th, td { padding: 8px 10px; border: 1px solid var(--line); text-align: left; }
th { background: var(--panel); color: var(--cyan); font-weight: 500; }
.ok { color: var(--green); }
</style>

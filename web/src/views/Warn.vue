<script setup lang="ts">
import { computed } from 'vue'
import { store } from '../store'

const occupancy = computed(() => store.meta?.stats.rooms ?? [])
const teachers = computed(() => {
  const m = store.meta
  if (!m) return []
  return m.teachers.map((t) => ({
    name: t.name,
    lessons: m.schedules.filter((s) => s.teacherId === t.id).length,
  }))
})
</script>

<template>
  <div class="warn">
    <h2>预警中心</h2>
    <div class="grid">
      <section class="panel">
        <h3>教室占用监控</h3>
        <div v-for="r in occupancy" :key="r.roomId" class="row">
          <span>{{ r.name }}</span>
          <div class="bar"><i :style="{ width: Math.max(3, r.rate * 100) + '%' }" /></div>
          <em>{{ r.used }} 节</em>
        </div>
      </section>
      <section class="panel">
        <h3>教师课时</h3>
        <div v-for="t in teachers" :key="t.name" class="row">
          <span>{{ t.name }}</span>
          <div class="bar"><i :style="{ width: Math.min(100, t.lessons / 16 * 100) + '%' }" /></div>
          <em>{{ t.lessons }} 节</em>
        </div>
      </section>
    </div>
    <p class="tip">提示：排课冲突会在提交时返回具体原因，本条为监控视图。</p>
  </div>
</template>

<style scoped>
h2 { margin: 0 0 14px; font-size: 16px; color: var(--title); }
.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.panel { background: var(--panel); border: 2px solid var(--line); padding: 12px 14px; min-height: 240px; }
.panel h3 { margin: 0 0 12px; font-size: 13px; color: var(--cyan); font-weight: 500; }
.row { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; font-size: 12px; }
.row span { width: 96px; }
.bar { flex: 1; height: 6px; background: rgba(81,169,201,.18); }
.bar i { display: block; height: 100%; background: var(--teal); }
.row em { font-style: normal; font-size: 11px; opacity: .7; width: 46px; text-align: right; }
.tip { margin-top: 14px; font-size: 12px; opacity: .6; }
</style>

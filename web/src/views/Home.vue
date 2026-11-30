<script setup lang="ts">
import { computed } from 'vue'
import { store } from '../store'

const stats = computed(() => store.meta?.stats)
const rooms = computed(() => stats.value?.rooms ?? [])
const total = computed(() => stats.value?.totals.schedules ?? 0)
</script>

<template>
  <div class="home">
    <div class="kpis">
      <div class="kpi"><b>{{ total }}</b><span>本周排课</span></div>
      <div class="kpi"><b>{{ store.meta?.rooms.length ?? 0 }}</b><span>教室数</span></div>
      <div class="kpi"><b>{{ store.meta?.teachers.length ?? 0 }}</b><span>教师数</span></div>
      <div class="kpi"><b>{{ store.meta?.classes.length ?? 0 }}</b><span>班级数</span></div>
    </div>

    <div class="panels">
      <section class="panel">
        <h3>教室占用率</h3>
        <div v-for="r in rooms" :key="r.roomId" class="row">
          <span>{{ r.name }}</span>
          <div class="bar"><i :style="{ width: Math.max(4, r.rate * 100) + '%' }" /></div>
          <em>{{ (r.rate * 100).toFixed(0) }}%</em>
        </div>
      </section>

      <section class="panel placeholder">
        <h3>3D 实训楼（建设中）</h3>
        <p>这里将放 Three.js 场景：等距实训楼 + 教室状态着色 + 点击下钻 + 实时联动。</p>
        <p class="dim">当前先用 2D 指标占位，M3 替换为 3D。</p>
      </section>
    </div>
  </div>
</template>

<style scoped>
.kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; margin-bottom: 16px; }
.kpi { background: var(--card); border: 1px solid var(--line); padding: 14px 16px; }
.kpi b { display: block; font-size: 26px; color: var(--text-strong); }
.kpi span { font-size: 12px; opacity: .8; }
.panels { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.panel { background: var(--panel); border: 2px solid var(--line); padding: 12px 14px; min-height: 260px; }
.panel h3 { margin: 0 0 12px; font-size: 14px; color: var(--cyan); font-weight: 500; }
.row { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; font-size: 12px; }
.row span { width: 88px; }
.bar { flex: 1; height: 6px; background: rgba(81,169,201,.18); }
.bar i { display: block; height: 100%; background: var(--teal); }
.row em { font-style: normal; font-size: 11px; opacity: .7; width: 34px; text-align: right; }
.placeholder p { font-size: 13px; line-height: 1.7; }
.dim { opacity: .6; font-size: 12px; }
</style>

<script setup lang="ts">
import { computed } from 'vue'
import { store } from '../store'

const rooms = computed(() => store.meta?.stats.rooms ?? [])
const total = computed(() => store.meta?.stats.totals.schedules ?? 0)
</script>

<template>
  <div>
    <el-row :gutter="14" class="kpis">
      <el-col :span="6" v-for="k in [
        { v: total, l: '本周排课' },
        { v: store.meta?.rooms.length ?? 0, l: '教室数' },
        { v: store.meta?.teachers.length ?? 0, l: '教师数' },
        { v: store.meta?.classes.length ?? 0, l: '班级数' },
      ]" :key="k.l">
        <el-card shadow="never" class="kpi"><b>{{ k.v }}</b><span>{{ k.l }}</span></el-card>
      </el-col>
    </el-row>

    <el-row :gutter="14">
      <el-col :span="12">
        <el-card shadow="never" class="panel">
          <template #header>教室占用率</template>
          <div v-for="r in rooms" :key="r.roomId" class="row">
            <span>{{ r.name }}</span>
            <el-progress :percentage="Math.round(r.rate * 100)" :stroke-width="8" :show-text="false" style="flex:1" />
            <em>{{ Math.round(r.rate * 100) }}%</em>
          </div>
        </el-card>
      </el-col>
      <el-col :span="12">
        <el-card shadow="never" class="panel">
          <template #header>3D 实训楼（建设中）</template>
          <p>这里将放 Three.js 场景：等距实训楼 + 教室状态着色 + 点击下钻 + 实时联动。</p>
          <p class="dim">当前先用 2D 指标占位，M3 替换为 3D。</p>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<style scoped>
.kpis { margin-bottom: 14px; }
.kpi { background: var(--card); border: 1px solid var(--line); }
.kpi b { display: block; font-size: 26px; color: var(--text-strong); }
.kpi span { font-size: 12px; opacity: .8; }
.panel { background: var(--panel); border: 2px solid var(--line); min-height: 260px; }
.row { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; font-size: 12px; }
.row span { width: 90px; }
.row em { font-style: normal; font-size: 11px; opacity: .7; width: 34px; text-align: right; }
.dim { opacity: .6; font-size: 12px; }
</style>

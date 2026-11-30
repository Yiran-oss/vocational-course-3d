<script setup lang="ts">
import { computed } from 'vue'
import { store } from '../store'

const m = computed(() => store.meta)
const tabs = computed(() => [
  { key: 'teachers', label: '教师', rows: (m.value?.teachers ?? []).map((t) => ({ a: t.name, b: t.id })), head: ['姓名', '编码'] },
  { key: 'classes', label: '班级', rows: (m.value?.classes ?? []).map((c) => ({ a: c.name, b: `${c.size} 人` })), head: ['班级', '人数'] },
  { key: 'courses', label: '课程', rows: (m.value?.courses ?? []).map((k) => ({ a: k.name, b: k.roomType })), head: ['课程', '教室要求'] },
  { key: 'rooms', label: '教室', rows: (m.value?.rooms ?? []).map((r) => ({ a: r.name, b: `${r.capacity} 座` })), head: ['教室', '容量'] },
])
</script>

<template>
  <div>
    <h2>基础数据</h2>
    <el-tabs type="border-card" class="tabs">
      <el-tab-pane v-for="t in tabs" :key="t.key" :label="`${t.label}（${t.rows.length}）`">
        <el-table :data="t.rows" size="small" border>
          <el-table-column prop="a" :label="t.head[0]" />
          <el-table-column prop="b" :label="t.head[1]" />
        </el-table>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<style scoped>
h2 { margin: 0 0 14px; font-size: 16px; color: var(--title); }
.tabs { background: transparent; }
</style>

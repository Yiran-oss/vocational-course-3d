<script setup lang="ts">
import { computed } from 'vue'
import { store } from '../store'

const rows = computed(() => (store.meta?.schedules ?? []).slice(0, 10).map((s) => ({
  id: s.id,
  course: nameOf('courses', s.courseId),
  clazz: nameOf('classes', s.classId),
  teacher: nameOf('teachers', s.teacherId),
  time: `第${s.slot.week}周 周${'一二三四五'[s.slot.day - 1]} 第${s.slot.period}节`,
  status: '已通过',
})))

function nameOf(kind: 'courses' | 'classes' | 'teachers', id: string) {
  const m = store.meta
  if (!m) return id
  return (m[kind] as { id: string; name: string }[]).find((x) => x.id === id)?.name ?? id
}
</script>

<template>
  <div>
    <h2>排课审批</h2>
    <el-alert class="tip" type="info" :closable="false" show-icon
      title="演示版本：已排课记录展示为「已通过」，后续接状态机与审批意见。" />
    <el-table :data="rows" size="small" border class="table">
      <el-table-column prop="course" label="课程" />
      <el-table-column prop="clazz" label="班级" />
      <el-table-column prop="teacher" label="教师" />
      <el-table-column prop="time" label="时间" />
      <el-table-column label="状态" width="110">
        <template #default="{ row }"><el-tag type="success" size="small">{{ row.status }}</el-tag></template>
      </el-table-column>
    </el-table>
  </div>
</template>

<style scoped>
h2 { margin: 0 0 12px; font-size: 16px; color: var(--title); }
.tip { margin-bottom: 12px; }
.table { margin-top: 4px; }
</style>

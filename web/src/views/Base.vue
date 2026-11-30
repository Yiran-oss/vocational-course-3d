<script setup lang="ts">
import { computed } from 'vue'
import { User, School, Reading, OfficeBuilding } from '@element-plus/icons-vue'
import { store } from '../store'

const m = computed(() => store.meta)

const cards = computed(() => [
  { key: 'teachers', title: '教师', icon: User, count: m.value?.teachers.length ?? 0,
    cols: [{ label: '姓名', prop: 'name' }, { label: '编码', prop: 'id' }],
    rows: (m.value?.teachers ?? []) as unknown as Record<string, string>[] },
  { key: 'classes', title: '班级', icon: School, count: m.value?.classes.length ?? 0,
    cols: [{ label: '班级', prop: 'name' }, { label: '人数', prop: 'size' }],
    rows: (m.value?.classes ?? []) as unknown as Record<string, string>[] },
  { key: 'courses', title: '课程', icon: Reading, count: m.value?.courses.length ?? 0,
    cols: [{ label: '课程', prop: 'name' }, { label: '教室要求', prop: 'roomType' }],
    rows: (m.value?.courses ?? []) as unknown as Record<string, string>[] },
  { key: 'rooms', title: '教室', icon: OfficeBuilding, count: m.value?.rooms.length ?? 0,
    cols: [{ label: '教室', prop: 'name' }, { label: '容量', prop: 'capacity' }],
    rows: (m.value?.rooms ?? []) as unknown as Record<string, string>[] },
])
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1>基础数据</h1>
        <div class="sub">教师、班级、课程、教室的维护视图</div>
      </div>
    </div>

    <el-row :gutter="16">
      <el-col v-for="c in cards" :key="c.key" :span="12" class="col">
        <div class="card">
          <div class="card-head">
            <h3><el-icon class="ico"><component :is="c.icon" /></el-icon>{{ c.title }}</h3>
            <el-tag size="small" effect="plain">{{ c.count }} 条</el-tag>
          </div>
          <div class="card-body">
            <el-table :data="c.rows" size="default" :show-header="true">
              <el-table-column v-for="col in c.cols" :key="col.prop" :label="col.label" :prop="col.prop" />
            </el-table>
          </div>
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<style scoped>
.col { margin-bottom: 16px; }
.card-head h3 { display: flex; align-items: center; gap: 8px; }
.ico { color: var(--primary); }
</style>

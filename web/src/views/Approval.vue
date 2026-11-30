<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { api, type Schedule } from '../api'
import { store, refreshMeta } from '../store'

const busy = ref('')

const pending = computed(() => (store.meta?.schedules ?? []).filter((s) => s.status === 'pending'))
const history = computed(() => (store.meta?.schedules ?? []).filter((s) => s.status !== 'pending'))
const isAdmin = computed(() => store.user?.role === 'admin')

function nameOf(kind: 'courses' | 'classes' | 'teachers', id: string) {
  const m = store.meta
  if (!m) return id
  return (m[kind] as { id: string; name: string }[]).find((x) => x.id === id)?.name ?? id
}
const timeOf = (s: Schedule) => `第${s.slot.week}周 周${'一二三四五'[s.slot.day - 1]} 第${s.slot.period}节`
const tagType = (s: string) => (s === 'approved' ? 'success' : s === 'rejected' ? 'danger' : 'warning')
const tagText = (s: string) => (s === 'approved' ? '已通过' : s === 'rejected' ? '已驳回' : '待审核')

async function act(s: Schedule, kind: 'approve' | 'reject') {
  let comment = ''
  if (kind === 'reject') {
    try {
      const r = await ElMessageBox.prompt('请填写驳回原因', '驳回排课', { inputPlaceholder: '例如：教室冲突，请调整后重提' })
      comment = r.value || ''
    } catch { return }
  }
  busy.value = s.id
  try {
    if (kind === 'approve') await api.approveSchedule(s.id, comment)
    else await api.rejectSchedule(s.id, comment)
    ElMessage.success(kind === 'approve' ? '已通过' : '已驳回')
    await refreshMeta()
  } catch (e) {
    ElMessage.error(e instanceof Error ? e.message : '操作失败')
  } finally {
    busy.value = ''
  }
}
</script>

<template>
  <div>
    <h2>排课审批</h2>

    <el-alert v-if="!isAdmin" class="tip" type="info" :closable="false" show-icon
      title="当前角色只读，审批操作仅教务管理员可执行。" />

    <el-card shadow="never" class="block">
      <template #header>待审核（{{ pending.length }}）</template>
      <el-table :data="pending" size="small" border empty-text="暂无待审核排课">
        <el-table-column label="课程"><template #default="{ row }">{{ nameOf('courses', row.courseId) }}</template></el-table-column>
        <el-table-column label="班级"><template #default="{ row }">{{ nameOf('classes', row.classId) }}</template></el-table-column>
        <el-table-column label="教师"><template #default="{ row }">{{ nameOf('teachers', row.teacherId) }}</template></el-table-column>
        <el-table-column label="时间"><template #default="{ row }">{{ timeOf(row) }}</template></el-table-column>
        <el-table-column label="提交人" prop="submittedBy" width="100" />
        <el-table-column label="操作" width="170">
          <template #default="{ row }">
            <el-button size="small" type="primary" :disabled="!isAdmin || busy === row.id"
              @click="act(row, 'approve')">通过</el-button>
            <el-button size="small" type="danger" plain :disabled="!isAdmin || busy === row.id"
              @click="act(row, 'reject')">驳回</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-card shadow="never" class="block">
      <template #header>审批记录（{{ history.length }}）</template>
      <el-table :data="history" size="small" border>
        <el-table-column label="课程"><template #default="{ row }">{{ nameOf('courses', row.courseId) }}</template></el-table-column>
        <el-table-column label="时间"><template #default="{ row }">{{ timeOf(row) }}</template></el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }"><el-tag size="small" :type="tagType(row.status)">{{ tagText(row.status) }}</el-tag></template>
        </el-table-column>
        <el-table-column label="审核人" prop="reviewedBy" width="110" />
        <el-table-column label="意见" prop="comment" min-width="140" />
      </el-table>
    </el-card>
  </div>
</template>

<style scoped>
h2 { margin: 0 0 12px; font-size: 16px; color: var(--title); }
.tip { margin-bottom: 12px; }
.block { background: transparent; border: 2px solid var(--line); margin-bottom: 14px; }
</style>

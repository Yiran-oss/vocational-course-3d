<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { api, type AuditItem } from '../api'
import { store } from '../store'

const items = ref<AuditItem[]>([])
const loading = ref(false)
const denied = ref(false)

const actionType = (a: string) =>
  a.includes('delete') ? 'danger' : a.includes('reject') ? 'warning' : a.includes('approve') ? 'success' : 'info'
const actionText = (a: string) =>
  ({
    login: '登录',
    'schedule:add': '新增排课',
    'schedule:approved': '审批通过',
    'schedule:rejected': '审批驳回',
    'schedule:delete': '删除排课',
  } as Record<string, string>)[a] ?? a

async function load() {
  loading.value = true
  denied.value = false
  try {
    const res = await api.audit(100)
    items.value = res.items
  } catch (e) {
    denied.value = true
    ElMessage.error(e instanceof Error ? e.message : '加载失败')
  } finally {
    loading.value = false
  }
}
onMounted(load)
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1>审计日志</h1>
        <div class="sub">登录、新增排课、审批、删除等关键操作留痕（仅管理员可见）</div>
      </div>
      <el-button :loading="loading" @click="load">刷新</el-button>
    </div>

    <div v-if="denied" class="card empty">当前角色无审计查看权限（需要 admin）</div>

    <div v-else class="card">
      <div class="card-head">
        <h3>最近操作</h3>
        <el-tag size="small" effect="plain">{{ items.length }} 条</el-tag>
      </div>
      <div class="card-body">
        <el-table :data="items" v-loading="loading" empty-text="暂无记录">
          <el-table-column label="时间" width="190">
            <template #default="{ row }">{{ new Date(row.at).toLocaleString('zh-CN') }}</template>
          </el-table-column>
          <el-table-column prop="actor" label="操作人" width="110" />
          <el-table-column label="角色" width="100">
            <template #default="{ row }"><el-tag size="small" effect="plain">{{ row.role }}</el-tag></template>
          </el-table-column>
          <el-table-column label="动作" width="130">
            <template #default="{ row }">
              <el-tag size="small" :type="actionType(row.action)" effect="light">{{ actionText(row.action) }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="target" label="对象" width="120" />
          <el-table-column prop="detail" label="详情" min-width="200" show-overflow-tooltip />
          <el-table-column prop="ip" label="来源 IP" width="150" />
        </el-table>
      </div>
    </div>

    <div v-if="store.perms" class="scope-hint">
      当前权限：菜单 {{ store.perms.menus.length }} 项 · 按钮 {{ store.perms.buttons.length }} 个 · 数据范围
      <b>{{ store.perms.scope }}</b>
    </div>
  </div>
</template>

<style scoped>
.empty { padding: 40px; text-align: center; color: var(--text-3); font-size: 13px; }
.scope-hint { margin-top: 12px; font-size: 12px; color: var(--text-3); }
</style>

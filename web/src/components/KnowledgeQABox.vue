<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import { api } from '../api'

const props = defineProps<{
  kbId?: string
  placeholder?: string
  title?: string
}>()

const q = ref('')
const answer = ref('')
const sources = ref<{ id: string; title: string; score: number }[]>([])
const mode = ref('')
const loading = ref(false)
const asked = ref(false)

async function ask() {
  const text = q.value.trim()
  if (!text) return
  loading.value = true
  asked.value = true
  try {
    const res = await api.kbAsk({ kbId: props.kbId || 'kb-train', q: text })
    answer.value = res.answer
    sources.value = res.sources
    mode.value = res.mode
  } catch (e) {
    answer.value = ''
    sources.value = []
    ElMessage.error(e instanceof Error ? e.message : '问答失败')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="kb">
    <h3 v-if="title">{{ title }}</h3>
    <div class="kb-input">
      <el-input v-model="q" :placeholder="placeholder || '输入问题'" @keyup.enter="ask" />
      <el-button type="primary" :loading="loading" @click="ask">提问</el-button>
    </div>
    <div v-if="asked" class="kb-answer">
      <div class="kb-text">{{ answer || '（无回答）' }}</div>
      <div v-if="sources.length" class="kb-sources">
        <span class="cap">引用（{{ mode }}）：</span>
        <el-tag v-for="s in sources" :key="s.id" size="small" effect="plain">{{ s.title }}</el-tag>
      </div>
    </div>
  </div>
</template>

<style scoped>
.kb { border: 1px solid var(--border-soft); border-radius: 6px; padding: 14px 16px; background: #fff; }
.kb h3 { margin: 0 0 10px; font-size: 14px; }
.kb-input { display: flex; gap: 8px; }
.kb-answer { margin-top: 12px; }
.kb-text { font-size: 13px; color: var(--text-1); line-height: 1.7; white-space: pre-wrap; }
.kb-sources { margin-top: 10px; display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
.cap { font-size: 12px; color: var(--text-3); }
</style>

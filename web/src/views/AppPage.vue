<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { api, type PageSchema } from '../api'
import DynamicRenderer from '../builder/DynamicRenderer.vue'

const route = useRoute()
const page = ref<{ id: string; name: string; schema: PageSchema } | null>(null)
const error = ref('')

onMounted(async () => {
  try {
    const { item } = await api.page(String(route.params.id))
    page.value = item
  } catch (e) {
    error.value = e instanceof Error ? e.message : '加载失败'
  }
})
</script>

<template>
  <div class="page">
    <div v-if="error" class="card empty">{{ error }}</div>
    <template v-else-if="page">
      <div class="page-head">
        <div>
          <h1>{{ page.name }}</h1>
          <div class="sub">由组件工厂发布 · 页面 ID {{ page.id }} · 组件 {{ page.schema.components.length }} 个</div>
        </div>
      </div>
      <div class="card body">
        <DynamicRenderer :schema="page.schema" />
      </div>
    </template>
    <div v-else class="card empty">加载中…</div>
  </div>
</template>

<style scoped>
.body { padding: 18px; }
.empty { padding: 40px; text-align: center; color: var(--text-3); }
</style>

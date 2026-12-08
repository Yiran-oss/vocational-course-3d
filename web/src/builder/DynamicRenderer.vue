<script setup lang="ts">
import { computed } from 'vue'
import Scene3D from '../components/Scene3D.vue'
import KnowledgeQABox from '../components/KnowledgeQABox.vue'
import type { RoomView } from '../components/types'

export interface PageComponent {
  id: string
  type: string
  props: Record<string, any>
}
export interface PageSchema {
  components: PageComponent[]
}

const props = defineProps<{ schema: PageSchema }>()

const demoRooms: RoomView[] = [
  { id: 'r1', name: '实训楼 A301', capacity: 45, status: 'busy', lessons: 3 },
  { id: 'r2', name: '实训楼 A302', capacity: 40, status: 'idle', lessons: 0 },
  { id: 'r3', name: '教学楼 B201', capacity: 60, status: 'alert', lessons: 5 },
  { id: 'r4', name: '实训楼 A205', capacity: 30, status: 'busy', lessons: 2 },
]

const list = computed(() => props.schema?.components ?? [])
const asArray = (v: unknown) => (Array.isArray(v) ? v : [])
</script>

<template>
  <div class="renderer">
    <template v-for="c in list" :key="c.id">
      <div v-if="c.type === 'Text'" class="r-text" :style="{ fontSize: c.props.size, textAlign: c.props.align }">
        {{ c.props.text }}
      </div>

      <div v-else-if="c.type === 'Table'" class="r-table card">
        <h3 v-if="c.props.title">{{ c.props.title }}</h3>
        <table>
          <thead>
            <tr><th v-for="col in asArray(c.props.columns)" :key="String(col)">{{ col }}</th></tr>
          </thead>
          <tbody>
            <tr v-for="(row, i) in asArray(c.props.rows)" :key="i">
              <td v-for="(cell, j) in asArray(row)" :key="j">{{ cell }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-else-if="c.type === 'KnowledgeQA'" class="r-kb">
        <KnowledgeQABox :title="c.props.title" :kb-id="c.props.kbId" :placeholder="c.props.placeholder" />
      </div>

      <div v-else-if="c.type === 'Scene3D'" class="r-scene">
        <Scene3D :rooms="demoRooms" :height="c.props.height || '320px'" />
      </div>
    </template>
    <div v-if="!list.length" class="empty">还没有组件，从左侧点击添加</div>
  </div>
</template>

<style scoped>
.renderer { display: flex; flex-direction: column; gap: 14px; }
.r-text { color: var(--text-1); font-weight: 600; }
.r-table { padding: 14px 16px; }
.r-table h3 { margin: 0 0 10px; font-size: 14px; }
.r-table table { width: 100%; border-collapse: collapse; font-size: 13px; }
.r-table th, .r-table td { text-align: left; padding: 7px 9px; border-bottom: 1px solid var(--border-soft); }
.r-table th { color: var(--text-3); font-weight: 500; background: #fafbfc; }
.r-scene { border: 1px solid var(--border-soft); border-radius: 6px; overflow: hidden; }
.empty { padding: 40px; text-align: center; color: var(--text-3); font-size: 13px; }
</style>

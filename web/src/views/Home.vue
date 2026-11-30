<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { store, refreshMeta } from '../store'
import Scene3D, { type RoomView } from '../components/Scene3D.vue'
import DeviceViewer, { type Part } from '../components/DeviceViewer.vue'

const tab = ref<'building' | 'device'>('building')
const selected = ref<RoomView | null>(null)
const part = ref<Part | null>(null)
const connected = ref(false)
let ws: WebSocket | null = null
let retry = 0

const PARTS: Part[] = [
  { id: 'base', name: '实训台体', spec: '1800×800mm 钢架结构' },
  { id: 'cabinet', name: '控制柜', spec: '西门子 S7-1200 安装位' },
  { id: 'plc', name: 'PLC 模块', spec: 'CPU 1214C · 14DI/10DO' },
  { id: 'screen', name: 'HMI 触摸屏', spec: '7 寸 · 以太网通讯' },
  { id: 'motor', name: '三相异步电机', spec: '0.75kW · 380V' },
  { id: 'belt', name: '传送带机构', spec: '行程 1200mm · 变频调速' },
]

const rooms = computed<RoomView[]>(() => {
  const m = store.meta
  if (!m) return []
  return m.rooms.map((r) => {
    const lessons = m.schedules.filter((s) => s.roomId === r.id && s.status !== 'rejected')
    const over = lessons.some((s) => {
      const c = m.classes.find((x) => x.id === s.classId)
      return (c?.size ?? 0) > r.capacity
    })
    return {
      id: r.id, name: r.name, capacity: r.capacity, lessons: lessons.length,
      status: over ? 'alert' : lessons.length > 0 ? 'busy' : 'idle',
    }
  })
})

const total = computed(() => store.meta?.stats.totals.schedules ?? 0)

function connect() {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws'
  ws = new WebSocket(`${proto}://${location.host}/vws`)
  ws.onopen = () => { connected.value = true; retry = 0 }
  ws.onclose = () => {
    connected.value = false
    retry = Math.min(retry + 1, 6)
    setTimeout(connect, 1000 * retry)
  }
  ws.onmessage = async (ev) => {
    try {
      const msg = JSON.parse(ev.data)
      if (['schedule:add', 'schedule:remove', 'schedule:approved', 'schedule:rejected', 'enroll'].includes(msg.type)) {
        await refreshMeta()
      }
    } catch { /* ignore */ }
  }
}

onMounted(() => { if (store.user) connect() })
onBeforeUnmount(() => { ws?.close(); ws = null })
</script>

<template>
  <div class="home">
    <div class="head">
      <h2>{{ tab === 'building' ? '虚拟实训楼 · 实时占用' : 'PLC 实训台 · 设备分解' }}</h2>
      <div class="meta">
        <span class="dot" :class="{ on: connected }" />
        <span>{{ connected ? '实时同步中' : '连接中…' }}</span>
        <el-tag size="small" type="info">本周排课 {{ total }}</el-tag>
        <el-radio-group v-model="tab" size="small">
          <el-radio-button label="building">实训楼</el-radio-button>
          <el-radio-button label="device">设备</el-radio-button>
        </el-radio-group>
      </div>
    </div>

    <div class="body">
      <div class="stage">
        <Scene3D v-show="tab === 'building'" :rooms="rooms" @select="selected = $event" />
        <DeviceViewer v-if="tab === 'device'" :parts="PARTS" @select="part = $event" />

        <template v-if="tab === 'building'">
          <div class="legend">
            <span><i class="idle" />空闲</span>
            <span><i class="busy" />使用中</span>
            <span><i class="alert" />超员告警</span>
          </div>
          <div class="hint">拖拽旋转 · 滚轮缩放 · 点击教室查看</div>
        </template>
        <div v-else class="hint">拖拽旋转 · 点击部件查看参数 · 支持分解视图</div>
      </div>

      <aside class="detail">
        <template v-if="tab === 'building'">
          <template v-if="selected">
            <h3>{{ selected.name }}</h3>
            <p class="cap">{{ selected.capacity }} 座 · 本周 {{ selected.lessons }} 节课</p>
            <el-divider />
            <div v-if="!selected.lessons" class="empty">本周暂无排课</div>
            <ul v-else class="lessons">
              <li v-for="s in store.meta?.schedules.filter(x => x.roomId === selected!.id && x.status !== 'rejected')" :key="s.id">
                <b>{{ store.meta?.courses.find(c => c.id === s.courseId)?.name }}</b>
                <span>周{{ '一二三四五'[s.slot.day - 1] }} 第{{ s.slot.period }}节</span>
                <em>{{ store.meta?.teachers.find(t => t.id === s.teacherId)?.name }}</em>
              </li>
            </ul>
          </template>
          <div v-else class="empty">点击左侧任意教室查看课表</div>
        </template>

        <template v-else>
          <template v-if="part">
            <h3>{{ part.name }}</h3>
            <p class="cap">部件参数</p>
            <el-divider />
            <p class="spec">{{ part.spec }}</p>
          </template>
          <div v-else class="empty">点击 3D 场景中的部件查看参数</div>
        </template>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
h2 { margin: 0; font-size: 16px; color: var(--title); }
.meta { display: flex; align-items: center; gap: 10px; font-size: 12px; }
.dot { width: 8px; height: 8px; border-radius: 50%; background: #5c86a8; }
.dot.on { background: var(--green); box-shadow: 0 0 8px var(--green); }
.body { display: grid; grid-template-columns: 1fr 300px; gap: 14px; height: calc(100vh - 130px); min-height: 420px; }
.stage { position: relative; border: 2px solid var(--line); background: #05112a; }
.legend { position: absolute; right: 12px; bottom: 10px; display: flex; gap: 12px; font-size: 11px; color: var(--text); }
.legend i { display: inline-block; width: 9px; height: 9px; margin-right: 4px; }
.legend .idle { background: #1c3b52; }
.legend .busy { background: #29b4cb; }
.legend .alert { background: #f97316; }
.hint { position: absolute; left: 12px; bottom: 10px; font-size: 11px; color: #4d7a9e; }
.detail { border: 2px solid var(--line); background: var(--panel); padding: 14px; overflow: auto; }
.detail h3 { margin: 0 0 4px; font-size: 15px; color: var(--cyan); }
.cap { margin: 0; font-size: 12px; opacity: .75; }
.spec { font-size: 13px; color: var(--text-strong); }
.empty { font-size: 12px; opacity: .6; text-align: center; padding: 24px 0; }
.lessons { list-style: none; margin: 0; padding: 0; font-size: 12px; }
.lessons li { padding: 8px 0; border-bottom: 1px dashed rgba(81,169,201,.2); }
.lessons b { display: block; color: var(--text-strong); font-weight: 500; }
.lessons span { color: var(--cyan); font-size: 11px; }
.lessons em { display: block; font-style: normal; font-size: 11px; opacity: .65; }
</style>

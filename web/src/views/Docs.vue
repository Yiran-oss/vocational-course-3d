<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import Scene3D from '../components/Scene3D.vue'
import DeviceViewer from '../components/DeviceViewer.vue'
import { componentRegistry } from '../components/registry'
import type { RoomView, DevicePart } from '../components/types'

const kind = ref<'3d' | 'chart' | 'layout' | 'all'>('all')
const list = computed(() => (kind.value === 'all' ? componentRegistry : componentRegistry.filter((c) => c.group === kind.value)))

const demoRooms: RoomView[] = [
  { id: 'r1', name: '实训楼 A301', capacity: 45, status: 'busy', lessons: 3 },
  { id: 'r2', name: '实训楼 A302', capacity: 40, status: 'idle', lessons: 0 },
  { id: 'r3', name: '教学楼 B201', capacity: 60, status: 'alert', lessons: 5 },
  { id: 'r4', name: '实训楼 A205', capacity: 30, status: 'busy', lessons: 2 },
]
const demoParts: DevicePart[] = [
  { id: 'base', name: '实训台体', spec: '1800×800mm 钢架结构' },
  { id: 'cabinet', name: '控制柜', spec: 'S7-1200 安装位' },
  { id: 'plc', name: 'PLC 模块', spec: 'CPU 1214C · 14DI/10DO' },
  { id: 'screen', name: 'HMI 触摸屏', spec: '7 寸 · 以太网' },
  { id: 'motor', name: '三相异步电机', spec: '0.75kW · 380V' },
  { id: 'belt', name: '传送带机构', spec: '行程 1200mm' },
]
const picked = ref('')

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    ElMessage.success('已复制用法')
  } catch {
    ElMessage.warning('浏览器不支持剪贴板，请手动选择')
  }
}
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1>组件注册表</h1>
        <div class="sub">组件市场的最小实现：每个组件声明 props / events / 示例，页面与平台共用同一份契约</div>
      </div>
      <el-radio-group v-model="kind" size="small">
        <el-radio-button label="all">全部</el-radio-button>
        <el-radio-button label="3d">3D</el-radio-button>
        <el-radio-button label="layout">布局</el-radio-button>
      </el-radio-group>
    </div>

    <div class="grid">
      <div v-for="c in list" :key="c.name" class="card comp">
        <div class="comp-head">
          <div>
            <h3>{{ c.name }} <el-tag size="small" effect="plain">{{ c.version }}</el-tag></h3>
            <div class="comp-title">{{ c.title }}</div>
          </div>
          <el-tag size="small" type="info" effect="plain">{{ c.group }}</el-tag>
        </div>
        <p class="comp-desc">{{ c.desc }}</p>

        <div class="tbl">
          <div class="tbl-title">Props</div>
          <table>
            <thead><tr><th>名称</th><th>类型</th><th>必填</th><th>说明</th></tr></thead>
            <tbody>
              <tr v-for="p in c.props" :key="p.name">
                <td><code>{{ p.name }}</code></td>
                <td>{{ p.type }}</td>
                <td>{{ p.required ? '是' : '否' }}</td>
                <td>{{ p.desc }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="tbl" v-if="c.events.length">
          <div class="tbl-title">Events</div>
          <table>
            <thead><tr><th>名称</th><th>载荷</th><th>说明</th></tr></thead>
            <tbody>
              <tr v-for="e in c.events" :key="e.name">
                <td><code>{{ e.name }}</code></td>
                <td>{{ e.payload }}</td>
                <td>{{ e.desc }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="usage">
          <pre>{{ c.usage }}</pre>
          <el-button size="small" link type="primary" @click="copy(c.usage)">复制用法</el-button>
        </div>
      </div>

      <div class="card preview">
        <div class="comp-head"><h3>在线预览</h3><span class="hint">点击教室/部件试试</span></div>
        <div class="preview-box">
          <Scene3D :rooms="demoRooms" height="320px" @select="picked = '教室 ' + $event.name" />
        </div>
        <div class="preview-box">
          <DeviceViewer :parts="demoParts" height="320px" @select="picked = '部件 ' + $event.name" />
        </div>
        <div class="picked">选中：{{ picked || '—' }}</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.grid { display: grid; grid-template-columns: 1fr; gap: 16px; }
.comp { padding: 16px 18px; }
.comp-head { display: flex; align-items: flex-start; justify-content: space-between; }
.comp-head h3 { margin: 0; font-size: 15px; display: flex; align-items: center; gap: 8px; }
.comp-title { font-size: 12px; color: var(--text-3); margin-top: 2px; }
.comp-desc { font-size: 13px; color: var(--text-2); margin: 10px 0 12px; }
.tbl { margin-bottom: 10px; }
.tbl-title { font-size: 12px; color: var(--text-3); margin-bottom: 6px; font-weight: 600; }
table { width: 100%; border-collapse: collapse; font-size: 12px; }
th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid var(--border-soft); }
th { color: var(--text-3); font-weight: 500; background: #fafbfc; }
code { font-size: 11px; background: #f5f7fa; padding: 1px 4px; border-radius: 3px; }
.usage { display: flex; align-items: center; gap: 10px; background: #0f172a; border-radius: 6px; padding: 10px 12px; }
.usage pre { flex: 1; margin: 0; color: #cbd5e1; font-size: 12px; overflow-x: auto; }
.preview-box { height: 320px; border: 1px solid var(--border-soft); border-radius: 6px; overflow: hidden; margin-bottom: 12px; }
.hint { font-size: 12px; color: var(--text-3); }
.picked { font-size: 12px; color: var(--text-2); }
</style>

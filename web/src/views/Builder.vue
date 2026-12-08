<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { api, type PageComponent, type PageSchema } from '../api'
import { builderComponents, type BuilderComponent, type FieldDoc } from '../builder/registry'
import DynamicRenderer from '../builder/DynamicRenderer.vue'

const router = useRouter()
const name = ref('未命名页面')
const components = ref<PageComponent[]>([])
const selectedId = ref('')
const saving = ref(false)
const pages = ref<{ id: string; name: string; updatedAt: string }[]>([])
const catalog = ref<BuilderComponent[]>(builderComponents)
const pageId = ref('')

const selected = computed(() => components.value.find((c) => c.id === selectedId.value) || null)
const selectedType = computed<BuilderComponent | undefined>(() =>
  catalog.value.find((b) => b.type === selected.value?.type),
)
const schema = computed<PageSchema>(() => ({ components: components.value }))

function uid() {
  return 'c' + Math.random().toString(36).slice(2, 8)
}

function add(comp: BuilderComponent) {
  const id = uid()
  components.value.push({ id, type: comp.type, props: JSON.parse(JSON.stringify(comp.defaults)) })
  selectedId.value = id
}

function remove(id: string) {
  components.value = components.value.filter((c) => c.id !== id)
  if (selectedId.value === id) selectedId.value = ''
}

function move(id: string, dir: -1 | 1) {
  const i = components.value.findIndex((c) => c.id === id)
  const j = i + dir
  if (i < 0 || j < 0 || j >= components.value.length) return
  const arr = components.value
  ;[arr[i], arr[j]] = [arr[j], arr[i]]
}

function jsonValue(c: PageComponent, f: FieldDoc): string {
  return JSON.stringify(c.props[f.key] ?? [], null, 0)
}
function setJson(c: PageComponent, f: FieldDoc, v: string) {
  try { c.props[f.key] = JSON.parse(v) } catch { ElMessage.warning(`${f.label} 不是合法 JSON`) }
}

async function save() {
  if (!name.value.trim()) return ElMessage.warning('请填写页面名称')
  saving.value = true
  try {
    if (pageId.value) {
      await api.savePage(pageId.value, schema.value)
      ElMessage.success('已保存')
    } else {
      const res = await api.createPage(name.value.trim(), schema.value)
      pageId.value = res.item.id
      ElMessage.success('已创建')
    }
    await loadPages()
  } catch (e) {
    ElMessage.error(e instanceof Error ? e.message : '保存失败')
  } finally {
    saving.value = false
  }
}

async function saveAndOpen() {
  await save()
  if (pageId.value) router.push(`/app/${pageId.value}`)
}

async function loadPages() {
  try { pages.value = (await api.pages()).items } catch { pages.value = [] }
}

async function openPage(id: string) {
  try {
    const { item } = await api.page(id)
    pageId.value = item.id
    name.value = item.name
    components.value = JSON.parse(JSON.stringify(item.schema.components ?? []))
    selectedId.value = ''
  } catch (e) {
    ElMessage.error(e instanceof Error ? e.message : '加载失败')
  }
}

async function loadCatalog() {
  try {
    const res = await api.components()
    if (res.items?.length) catalog.value = res.items as unknown as BuilderComponent[]
  } catch { /* 保留本地回退 */ }
}

onMounted(() => { loadCatalog(); loadPages() })
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1>页面工厂</h1>
        <div class="sub">从组件库添加组件 → 改属性 → 保存发布，生成一个可访问的页面</div>
      </div>
      <div class="ops">
        <el-input v-model="name" size="small" style="width: 180px" placeholder="页面名称" />
        <el-button size="small" :loading="saving" @click="save">保存</el-button>
        <el-button size="small" type="primary" @click="saveAndOpen">保存并打开</el-button>
      </div>
    </div>

    <div class="builder">
      <aside class="card palette">
        <div class="panel-title">组件库</div>
        <div v-for="c in catalog" :key="c.type" class="comp-btn" @click="add(c)">
          <span class="comp-icon">{{ c.icon }}</span>
          <div><b>{{ c.title }}</b><i>{{ c.desc }}</i></div>
        </div>
        <div class="panel-title">我的页面</div>
        <div v-for="p in pages" :key="p.id" class="page-row" @click="openPage(p.id)">
          <b>{{ p.name }}</b><i>{{ p.id }}</i>
        </div>
        <div v-if="!pages.length" class="hint">还没有页面</div>
      </aside>

      <main class="canvas card">
        <div v-if="!components.length" class="canvas-empty">点击左侧组件开始搭建</div>
        <div v-for="c in components" :key="c.id" class="node" :class="{ on: c.id === selectedId }" @click="selectedId = c.id">
          <div class="node-ops">
            <el-button size="small" link @click.stop="move(c.id, -1)">↑</el-button>
            <el-button size="small" link @click.stop="move(c.id, 1)">↓</el-button>
            <el-button size="small" link type="danger" @click.stop="remove(c.id)">✕</el-button>
          </div>
          <DynamicRenderer :schema="{ components: [c] }" />
        </div>
      </main>

      <aside class="card props">
        <div class="panel-title">属性</div>
        <template v-if="selected && selectedType">
          <div class="prop-title">{{ selectedType.title }} <span class="cap">props</span></div>
          <el-form label-position="top" size="small">
            <el-form-item v-for="f in selectedType.fields" :key="f.key" :label="f.label">
              <el-input v-if="f.type === 'string'" v-model="selected.props[f.key]" />
              <el-input v-else-if="f.type === 'textarea'" v-model="selected.props[f.key]" type="textarea" :rows="3" />
              <el-select v-else-if="f.type === 'select'" v-model="selected.props[f.key]">
                <el-option v-for="o in f.options" :key="o" :label="o" :value="o" />
              </el-select>
              <el-input
                v-else-if="f.type === 'json'"
                :model-value="jsonValue(selected, f)"
                @change="(v: string) => setJson(selected!, f, v)"
              />
            </el-form-item>
          </el-form>
        </template>
        <div v-else class="hint">选中画布里的组件以编辑属性</div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.ops { display: flex; gap: 8px; align-items: center; }
.builder { display: grid; grid-template-columns: 210px 1fr 260px; gap: 14px; min-height: 560px; }
.palette, .props { padding: 14px; }
.panel-title { font-size: 12px; color: var(--text-3); font-weight: 600; margin: 4px 0 10px; }
.comp-btn { display: flex; gap: 8px; align-items: center; padding: 8px; border: 1px solid var(--border-soft); border-radius: 6px; margin-bottom: 8px; cursor: pointer; }
.comp-btn:hover { border-color: var(--primary); }
.comp-icon { width: 24px; height: 24px; display: grid; place-items: center; background: #f2f6fa; border-radius: 4px; color: var(--primary); font-weight: 700; }
.comp-btn b { display: block; font-size: 13px; }
.comp-btn i { display: block; font-style: normal; font-size: 11px; color: var(--text-3); }
.page-row { padding: 6px 4px; border-bottom: 1px dashed var(--border-soft); cursor: pointer; font-size: 12px; }
.page-row b { display: block; font-size: 12px; }
.page-row i { font-style: normal; color: var(--text-3); font-size: 11px; }
.canvas { padding: 16px; }
.canvas-empty { padding: 60px; text-align: center; color: var(--text-3); font-size: 13px; }
.node { position: relative; padding: 12px; border: 1px dashed transparent; border-radius: 6px; margin-bottom: 10px; }
.node:hover { border-color: var(--border); }
.node.on { border-color: var(--primary); background: #f7fbff; }
.node-ops { position: absolute; top: 4px; right: 6px; opacity: 0; transition: opacity .15s; }
.node:hover .node-ops, .node.on .node-ops { opacity: 1; }
.prop-title { font-size: 13px; font-weight: 600; margin-bottom: 10px; }
.cap { font-size: 11px; color: var(--text-3); font-weight: 400; }
.hint { font-size: 12px; color: var(--text-3); padding: 8px 0; }
</style>

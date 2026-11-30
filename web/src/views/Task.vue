<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { api, type Schedule } from '../api'
import { store, refreshMeta } from '../store'

const DAYS = ['周一', '周二', '周三', '周四', '周五']
const PERIODS = [1, 2, 3, 4, 5, 6]

const route = useRoute()
const view = ref<'class' | 'teacher' | 'room'>('class')
const selected = ref('c1')
const form = ref({ courseId: 'k1', teacherId: 't1', roomId: 'r1', day: 1, period: 1 })
const busy = ref(false)
const issues = ref<string[]>([])

const options = computed(() => {
  const m = store.meta
  if (!m) return []
  if (view.value === 'class') return m.classes.map((c) => ({ id: c.id, label: c.name }))
  if (view.value === 'teacher') return m.teachers.map((t) => ({ id: t.id, label: t.name }))
  return m.rooms.map((r) => ({ id: r.id, label: r.name }))
})

const filterKey = computed(() => (view.value === 'class' ? 'classId' : view.value === 'teacher' ? 'teacherId' : 'roomId'))
const rows = computed(() => {
  const list = store.meta?.schedules ?? []
  return list.filter((s) => (s as unknown as Record<string, string>)[filterKey.value] === selected.value)
})

function switchView(v: 'class' | 'teacher' | 'room') {
  view.value = v
  selected.value = options.value[0]?.id ?? ''
}

function cell(day: number, period: number): Schedule | undefined {
  return rows.value.find((s) => s.slot.day === day && s.slot.period === period)
}

function nameOf(kind: 'courses' | 'rooms' | 'teachers', id: string) {
  const m = store.meta
  if (!m) return id
  return (m[kind] as { id: string; name: string }[]).find((x) => x.id === id)?.name ?? id
}

async function add() {
  busy.value = true
  issues.value = []
  try {
    await api.addSchedule({
      courseId: form.value.courseId,
      classId: view.value === 'class' ? selected.value : (store.meta?.classes[0]?.id ?? 'c1'),
      teacherId: form.value.teacherId,
      roomId: form.value.roomId,
      slot: { week: 1, day: form.value.day, period: form.value.period },
    })
    ElMessage.success('排课成功')
    await refreshMeta()
  } catch (e) {
    const err = e as Error & { issues?: { message: string }[] }
    issues.value = (err.issues ?? []).map((i) => i.message)
    ElMessage.error(err.message)
  } finally {
    busy.value = false
  }
}

/** 从预警中心跳转：?room=r3 时自动切到该教室视角 */
onMounted(() => {
  const room = route.query.room as string | undefined
  if (room) {
    view.value = 'room'
    selected.value = room
  }
})

async function remove(id: string) {
  await api.removeSchedule(id).catch(() => {})
  await refreshMeta()
}
</script>

<template>
  <div>
    <div class="bar">
      <h2>排课工作台</h2>
      <el-radio-group v-model="view" size="small" @change="switchView(view)">
        <el-radio-button label="class">按班级</el-radio-button>
        <el-radio-button label="teacher">按教师</el-radio-button>
        <el-radio-button label="room">按教室</el-radio-button>
      </el-radio-group>
      <el-select v-model="selected" size="small" style="width: 180px">
        <el-option v-for="o in options" :key="o.id" :label="o.label" :value="o.id" />
      </el-select>
    </div>

    <div class="grid">
      <div class="head">节次</div>
      <div v-for="d in DAYS" :key="d" class="head">{{ d }}</div>

      <template v-for="p in PERIODS" :key="p">
        <div class="head">{{ p }}</div>
        <div v-for="(d, di) in DAYS" :key="d + p" class="cell" :class="{ on: !!cell(di + 1, p), pending: cell(di + 1, p)?.status === 'pending' }"
          @dblclick="cell(di + 1, p) && remove(cell(di + 1, p)!.id)">
          <template v-if="cell(di + 1, p)">
            <b>{{ nameOf('courses', cell(di + 1, p)!.courseId) }}</b>
            <span>{{ nameOf('rooms', cell(di + 1, p)!.roomId) }}</span>
            <em>{{ nameOf('teachers', cell(di + 1, p)!.teacherId) }}</em>
          </template>
        </div>
      </template>
    </div>

    <el-card class="form" shadow="never">
      <template #header><span class="card-title">新增排课（第 1 周）</span></template>
      <el-form inline size="small" label-width="56px" @submit.prevent>
        <el-form-item label="课程">
          <el-select v-model="form.courseId" style="width: 150px">
            <el-option v-for="c in store.meta?.courses" :key="c.id" :label="c.name" :value="c.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="教师">
          <el-select v-model="form.teacherId" style="width: 120px">
            <el-option v-for="t in store.meta?.teachers" :key="t.id" :label="t.name" :value="t.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="教室">
          <el-select v-model="form.roomId" style="width: 150px">
            <el-option v-for="r in store.meta?.rooms" :key="r.id" :label="r.name" :value="r.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="周几">
          <el-select v-model.number="form.day" style="width: 90px">
            <el-option v-for="(d, i) in DAYS" :key="d" :label="d" :value="i + 1" />
          </el-select>
        </el-form-item>
        <el-form-item label="节次">
          <el-select v-model.number="form.period" style="width: 80px">
            <el-option v-for="p in PERIODS" :key="p" :label="`第${p}节`" :value="p" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="busy" @click="add">提交排课</el-button>
        </el-form-item>
      </el-form>

      <el-alert v-if="issues.length" type="error" :closable="false" show-icon title="排课冲突">
        <ul class="issues"><li v-for="i in issues" :key="i">{{ i }}</li></ul>
      </el-alert>
    </el-card>
  </div>
</template>

<style scoped>
.bar { display: flex; gap: 12px; align-items: center; margin-bottom: 14px; }
h2 { margin: 0; font-size: 16px; color: var(--title); margin-right: auto; }
.grid { display: grid; grid-template-columns: 52px repeat(5, 1fr); gap: 4px; font-size: 11px; }
.head { display: flex; align-items: center; justify-content: center; background: var(--panel);
  border: 1px solid var(--line); min-height: 28px; }
.cell { border: 1px solid var(--line); min-height: 58px; padding: 4px 5px; background: rgba(8,32,56,.5); }
.cell.on { background: rgba(41,180,203,.16); border-color: rgba(86,255,255,.5); }
.cell.pending { border-style: dashed; }
.cell b { display: block; color: var(--text-strong); font-weight: 500; font-size: 11px; }
.cell span { display: block; font-size: 10px; color: var(--cyan); }
.cell em { font-style: normal; font-size: 10px; opacity: .65; }
.form { margin-top: 16px; background: transparent; border: 2px solid var(--line); }
.card-title { font-size: 13px; color: var(--cyan); }
.issues { margin: 6px 0 0; padding-left: 18px; font-size: 12px; }
</style>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { api, type Schedule } from '../api'
import { store, refreshMeta } from '../store'

const DAYS = ['周一', '周二', '周三', '周四', '周五']
const PERIODS = [1, 2, 3, 4, 5, 6]

const view = ref<'class' | 'teacher' | 'room'>('class')
const selected = ref('c1')
const form = ref({ courseId: 'k1', teacherId: 't1', roomId: 'r1', day: 1, period: 1 })
const message = ref('')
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

function cell(day: number, period: number): Schedule | undefined {
  return rows.value.find((s) => s.slot.day === day && s.slot.period === period)
}

function nameOf(kind: 'courses' | 'rooms' | 'teachers' | 'classes', id: string) {
  const m = store.meta
  if (!m) return id
  const arr = m[kind] as { id: string; name: string }[]
  return arr.find((x) => x.id === id)?.name ?? id
}

async function add() {
  message.value = ''
  issues.value = []
  try {
    await api.addSchedule({
      courseId: form.value.courseId,
      classId: view.value === 'class' ? selected.value : (store.meta?.classes[0]?.id ?? 'c1'),
      teacherId: form.value.teacherId,
      roomId: form.value.roomId,
      slot: { week: 1, day: form.value.day, period: form.value.period },
    })
    message.value = '排课成功'
    await refreshMeta()
  } catch (e) {
    const err = e as Error & { issues?: { message: string }[] }
    message.value = err.message
    issues.value = (err.issues ?? []).map((i) => i.message)
  }
}

async function remove(id: string) {
  await api.removeSchedule(id).catch(() => {})
  await refreshMeta()
}
</script>

<template>
  <div class="task">
    <header>
      <h2>排课工作台</h2>
      <div class="switches">
        <button v-for="v in (['class','teacher','room'] as const)" :key="v"
          :class="{ on: view === v }" @click="view = v; selected = options[0]?.id ?? ''">
          {{ v === 'class' ? '按班级' : v === 'teacher' ? '按教师' : '按教室' }}
        </button>
        <select v-model="selected">
          <option v-for="o in options" :key="o.id" :value="o.id">{{ o.label }}</option>
        </select>
      </div>
    </header>

    <div class="grid">
      <div class="head">节次</div>
      <div v-for="d in DAYS" :key="d" class="head">{{ d }}</div>

      <template v-for="p in PERIODS" :key="p">
        <div class="head">{{ p }}</div>
        <div v-for="(d, di) in DAYS" :key="d + p" class="cell" :class="{ on: !!cell(di + 1, p) }"
          @dblclick="cell(di + 1, p) && remove(cell(di + 1, p)!.id)">
          <template v-if="cell(di + 1, p)">
            <b>{{ nameOf('courses', cell(di + 1, p)!.courseId) }}</b>
            <span>{{ nameOf('rooms', cell(di + 1, p)!.roomId) }}</span>
            <em>{{ nameOf('teachers', cell(di + 1, p)!.teacherId) }}</em>
          </template>
        </div>
      </template>
    </div>

    <section class="form">
      <h3>新增排课（第 1 周）</h3>
      <div class="field"><label>课程</label>
        <select v-model="form.courseId"><option v-for="c in store.meta?.courses" :key="c.id" :value="c.id">{{ c.name }}</option></select>
      </div>
      <div class="field"><label>教师</label>
        <select v-model="form.teacherId"><option v-for="t in store.meta?.teachers" :key="t.id" :value="t.id">{{ t.name }}</option></select>
      </div>
      <div class="field"><label>教室</label>
        <select v-model="form.roomId"><option v-for="r in store.meta?.rooms" :key="r.id" :value="r.id">{{ r.name }}</option></select>
      </div>
      <div class="field"><label>周几</label>
        <select v-model.number="form.day"><option v-for="(d, i) in DAYS" :key="d" :value="i + 1">{{ d }}</option></select>
      </div>
      <div class="field"><label>节次</label>
        <select v-model.number="form.period"><option v-for="p in PERIODS" :key="p" :value="p">{{ p }}</option></select>
      </div>
      <button class="submit" @click="add">提交排课</button>
    </section>

    <p v-if="message" class="msg" :class="{ bad: issues.length }">{{ message }}</p>
    <ul v-if="issues.length" class="issues"><li v-for="i in issues" :key="i">{{ i }}</li></ul>
  </div>
</template>

<style scoped>
h2 { margin: 0; font-size: 16px; color: var(--title); }
header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; }
.switches { display: flex; gap: 8px; align-items: center; }
.switches button { padding: 5px 12px; font-size: 12px; background: transparent; border: 1px solid var(--line); color: var(--text); }
.switches button.on { background: var(--teal); color: #05112a; border-color: var(--teal); }
select { padding: 5px 8px; font-size: 12px; background: var(--card); border: 1px solid var(--line); color: var(--text-strong); }
.grid { display: grid; grid-template-columns: 52px repeat(5, 1fr); gap: 4px; font-size: 11px; }
.head { display: flex; align-items: center; justify-content: center; background: var(--panel);
  border: 1px solid var(--line); min-height: 28px; color: var(--text); }
.cell { border: 1px solid var(--line); min-height: 58px; padding: 4px 5px; background: rgba(8,32,56,.5); }
.cell.on { background: rgba(41,180,203,.16); border-color: rgba(86,255,255,.5); }
.cell b { display: block; color: var(--text-strong); font-weight: 500; font-size: 11px; }
.cell span { display: block; font-size: 10px; color: var(--cyan); }
.cell em { font-style: normal; font-size: 10px; opacity: .65; }
.form { margin-top: 16px; padding: 12px 14px; background: var(--panel); border: 2px solid var(--line); display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-end; }
.form h3 { margin: 0; width: 100%; font-size: 13px; color: var(--cyan); font-weight: 500; }
.field { display: flex; flex-direction: column; gap: 4px; font-size: 11px; }
.submit { padding: 6px 16px; background: var(--teal); color: #05112a; border: 0; font-weight: 600; }
.msg { margin: 10px 0 0; font-size: 12px; color: var(--green); }
.msg.bad { color: #ff9b9b; }
.issues { margin: 6px 0 0; padding-left: 18px; font-size: 12px; color: #ffb27a; }
</style>

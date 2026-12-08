<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { api, type Schedule } from '../api'
import { store, refreshMeta, can } from '../store'

const DAYS = ['周一', '周二', '周三', '周四', '周五']
const PERIODS = [1, 2, 3, 4, 5, 6]

const route = useRoute()
const view = ref<'class' | 'teacher' | 'room'>('class')
const selected = ref('c1')
const form = ref({ courseId: 'k1', classId: 'c1', teacherId: 't1', roomId: 'r1', day: 1, period: 1 })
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
const rows = computed(() => (store.meta?.schedules ?? []).filter(
  (s) => (s as unknown as Record<string, string>)[filterKey.value] === selected.value && s.status !== 'rejected'))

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

function jumpToWarn(w: string) { issues.value = []; ElMessage.warning(w) }

async function add() {
  busy.value = true
  issues.value = []
  try {
    await api.addSchedule({
      courseId: form.value.courseId,
      classId: view.value === 'class' ? selected.value : form.value.classId,
      teacherId: form.value.teacherId,
      roomId: form.value.roomId,
      slot: { week: 1, day: form.value.day, period: form.value.period },
    })
    ElMessage.success('排课已提交')
    await refreshMeta()
  } catch (e) {
    const err = e as Error & { issues?: { message: string }[] }
    issues.value = (err.issues ?? []).map((i) => i.message)
    ElMessage.error(err.message)
  } finally {
    busy.value = false
  }
}

async function remove(id: string) {
  await api.removeSchedule(id).catch(() => {})
  await refreshMeta()
}

onMounted(() => {
  const room = route.query.room as string | undefined
  if (room) { view.value = 'room'; selected.value = room }
})
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1>排课工作台</h1>
        <div class="sub">按班级 / 教师 / 教室三个视角查看与排课，冲突实时校验</div>
      </div>
      <div class="switches">
        <el-radio-group v-model="view" size="default" @change="switchView(view)">
          <el-radio-button label="class">按班级</el-radio-button>
          <el-radio-button label="teacher">按教师</el-radio-button>
          <el-radio-button label="room">按教室</el-radio-button>
        </el-radio-group>
        <el-select v-model="selected" style="width: 190px">
          <el-option v-for="o in options" :key="o.id" :label="o.label" :value="o.id" />
        </el-select>
      </div>
    </div>

    <div class="card">
      <div class="grid">
        <div class="gh">节次</div>
        <div v-for="d in DAYS" :key="d" class="gh">{{ d }}</div>

        <template v-for="p in PERIODS" :key="p">
          <div class="gh">{{ p }}</div>
          <div v-for="(d, di) in DAYS" :key="d + p" class="cell"
            :class="{ on: !!cell(di + 1, p), pending: cell(di + 1, p)?.status === 'pending' }"
            @dblclick="cell(di + 1, p) && remove(cell(di + 1, p)!.id)">
            <template v-if="cell(di + 1, p)">
              <b>{{ nameOf('courses', cell(di + 1, p)!.courseId) }}</b>
              <span>{{ nameOf('rooms', cell(di + 1, p)!.roomId) }}</span>
              <em>{{ nameOf('teachers', cell(di + 1, p)!.teacherId) }}</em>
              <i v-if="cell(di + 1, p)!.status === 'pending'" class="badge">待审</i>
            </template>
          </div>
        </template>
      </div>
    </div>

    <div class="card form">
      <div class="card-head"><h3>新增排课（第 1 周）</h3>
        <span class="tip">双击课表格子可撤销该条排课</span></div>
      <div class="card-body">
        <el-form inline label-width="56px">
          <el-form-item label="课程">
            <el-select v-model="form.courseId" style="width: 160px">
              <el-option v-for="c in store.meta?.courses" :key="c.id" :label="c.name" :value="c.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="班级">
            <el-select v-model="form.classId" style="width: 190px" :disabled="view === 'class'">
              <el-option v-for="c in store.meta?.classes" :key="c.id" :label="c.name" :value="c.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="教师">
            <el-select v-model="form.teacherId" style="width: 120px">
              <el-option v-for="t in store.meta?.teachers" :key="t.id" :label="t.name" :value="t.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="教室">
            <el-select v-model="form.roomId" style="width: 160px">
              <el-option v-for="r in store.meta?.rooms" :key="r.id" :label="r.name" :value="r.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="周几">
            <el-select v-model.number="form.day" style="width: 96px">
              <el-option v-for="(d, i) in DAYS" :key="d" :label="d" :value="i + 1" />
            </el-select>
          </el-form-item>
          <el-form-item label="节次">
            <el-select v-model.number="form.period" style="width: 88px">
              <el-option v-for="p in PERIODS" :key="p" :label="`第${p}节`" :value="p" />
            </el-select>
          </el-form-item>
          <el-form-item>
            <el-button v-if="can('schedule:add')" type="primary" :loading="busy" @click="add">提交排课</el-button>
          </el-form-item>
        </el-form>

        <el-alert v-if="issues.length" type="error" :closable="false" show-icon title="排课冲突" class="alert">
          <ul class="issues"><li v-for="i in issues" :key="i">{{ i }}</li></ul>
        </el-alert>
      </div>
    </div>
  </div>
</template>

<style scoped>
.switches { display: flex; gap: 12px; align-items: center; }
.grid { display: grid; grid-template-columns: 56px repeat(5, 1fr); gap: 6px; padding: 16px 18px; }
.gh { display: flex; align-items: center; justify-content: center; height: 34px;
  background: #fafbfc; border: 1px solid var(--border-soft); border-radius: 6px;
  font-size: 12px; color: var(--text-2); font-weight: 500; }
.cell { position: relative; min-height: 64px; padding: 7px 9px; border-radius: 6px;
  border: 1px dashed var(--border); background: #fcfdfe; transition: all .16s ease; }
.cell.on { border-style: solid; border-color: #b9e2ea; background: var(--primary-soft); }
.cell.on.pending { border-color: #fcd9a0; background: #fff8ec; }
.cell b { display: block; font-size: 12px; color: var(--text-1); font-weight: 600; }
.cell span { display: block; font-size: 11px; color: var(--primary); margin-top: 2px; }
.cell em { font-style: normal; font-size: 11px; color: var(--text-3); }
.badge { position: absolute; top: 6px; right: 6px; font-style: normal; font-size: 10px;
  color: #b45309; background: #fef3c7; padding: 0 4px; border-radius: 3px; }
.form { margin-top: 16px; }
.tip { font-size: 12px; color: var(--text-3); }
.alert { margin-top: 4px; }
.issues { margin: 6px 0 0; padding-left: 18px; font-size: 12px; }
</style>

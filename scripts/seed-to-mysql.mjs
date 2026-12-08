/**
 * 把内存 seed 迁移到 MySQL（幂等，可重复执行）。
 *
 *   DB_HOST=... DB_USER=vc_app DB_PASS=... DB_NAME=vc_demo DB_SSL_CA=... \
 *     node scripts/seed-to-mysql.mjs
 *
 * 说明：只迁 users 与 schedules（L1 范围），其余基础数据仍来自 seed。
 */
import { seed } from '../server/src/seed.js'
import { useDb, ensureSchema, upsertUser, upsertSchedule, upsertTeachers, upsertClasses, upsertCourses, upsertRooms, upsertTasks, upsertKbDocs, getPage, createPage, loadUsers, loadSchedules } from '../server/src/db.js'
import { TRAINING_TASKS } from '../server/src/training-seed.js'
import { KB_DOCS } from '../server/src/kb.js'

if (!useDb) {
  console.error('缺少 DB_HOST 等环境变量，无法迁移')
  process.exit(1)
}

await ensureSchema()
const db = seed()
await upsertTeachers(db.teachers)
await upsertClasses(db.classes)
await upsertCourses(db.courses)
await upsertRooms(db.rooms)
for (const u of db.users) await upsertUser(u)
for (const s of db.schedules) await upsertSchedule(s)
await upsertTasks(TRAINING_TASKS)
await upsertKbDocs(KB_DOCS)

const users = await loadUsers()
const schedules = await loadSchedules()
// 第一个业务应用：由平台组件拼装的「职教实训管理」演示页
const DEMO_APP = {
  components: [
    { id: 'c1', type: 'Text', props: { text: '职教实训管理中心', size: '32px', align: 'left' } },
    { id: 'c2', type: 'Text', props: { text: '这是用平台组件拼出来的第一个业务应用：3D 实训楼 + 技能对照 + 实训知识问答。', size: '14px', align: 'left' } },
    { id: 'c3', type: 'Scene3D', props: { height: '320px' } },
    { id: 'c4', type: 'Table', props: { title: '本周实训安排', columns: ['班级', '课程', '教室'], rows: [['机电一体化 2301', 'PLC 编程实训', '实训楼 A301'], ['计算机应用 2302', 'Web 前端开发', '实训楼 A302']] } },
    { id: 'c5', type: 'KnowledgeQA', props: { title: '实训知识问答', kbId: 'kb-train', placeholder: '例如：PLC 接线前要做哪些检查？' } },
  ],
}
if (!(await getPage('demo-app'))) {
  await createPage({ id: 'demo-app', name: '职教实训管理（第一个应用）', schema: DEMO_APP, createdBy: 'admin' })
}
console.log(`迁移完成：users=${users.length} schedules=${schedules.length}`)
console.log('样本：', JSON.stringify(schedules[0] ?? null))
process.exit(0)

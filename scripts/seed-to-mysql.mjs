/**
 * 把内存 seed 迁移到 MySQL（幂等，可重复执行）。
 *
 *   DB_HOST=... DB_USER=vc_app DB_PASS=... DB_NAME=vc_demo DB_SSL_CA=... \
 *     node scripts/seed-to-mysql.mjs
 *
 * 说明：只迁 users 与 schedules（L1 范围），其余基础数据仍来自 seed。
 */
import { seed } from '../server/src/seed.js'
import { useDb, ensureSchema, upsertUser, upsertSchedule, upsertTeachers, upsertClasses, upsertCourses, upsertRooms, upsertTasks, loadUsers, loadSchedules } from '../server/src/db.js'
import { TRAINING_TASKS } from '../server/src/training-seed.js'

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

const users = await loadUsers()
const schedules = await loadSchedules()
console.log(`迁移完成：users=${users.length} schedules=${schedules.length}`)
console.log('样本：', JSON.stringify(schedules[0] ?? null))
process.exit(0)

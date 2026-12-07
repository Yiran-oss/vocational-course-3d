import assert from 'node:assert'
import { seed } from './seed.js'
import { detectConflicts } from './schedule.js'

const db = seed()
const cases = []

// 1. 正常排课：无冲突
cases.push(['正常排课', detectConflicts({ courseId: 'k5', classId: 'c1', teacherId: 't1', roomId: 'r3', slot: { week: 1, day: 3, period: 1 } }, db).length, 0])

// 2. 教师冲突（t1 周一1节已排 k1）
const teacherClash = detectConflicts({ courseId: 'k5', classId: 'c3', teacherId: 't1', roomId: 'r3', slot: { week: 1, day: 1, period: 1 } }, db)
cases.push(['教师冲突', teacherClash.some((i) => i.rule === 'teacher-time'), true])

// 3. 班级冲突（c1 周一1节已排）
const classClash = detectConflicts({ courseId: 'k5', classId: 'c1', teacherId: 't2', roomId: 'r3', slot: { week: 1, day: 1, period: 1 } }, db)
cases.push(['班级冲突', classClash.some((i) => i.rule === 'class-time'), true])

// 4. 教室冲突（r1 周一1节已排）
const roomClash = detectConflicts({ courseId: 'k5', classId: 'c3', teacherId: 't3', roomId: 'r1', slot: { week: 1, day: 1, period: 1 } }, db)
cases.push(['教室冲突', roomClash.some((i) => i.rule === 'room-time'), true])

// 5. 容量不足（c1 42 人 → r4 30 座）
const capClash = detectConflicts({ courseId: 'k1', classId: 'c1', teacherId: 't1', roomId: 'r4', slot: { week: 1, day: 4, period: 1 } }, db)
cases.push(['容量不足', capClash.some((i) => i.rule === 'room-capacity'), true])

// 6. 教室类型不符（Web 前端需要机房，排普通教室）
const typeClash = detectConflicts({ courseId: 'k2', classId: 'c2', teacherId: 't2', roomId: 'r3', slot: { week: 1, day: 4, period: 2 } }, db)
cases.push(['教室类型不符', typeClash.some((i) => i.rule === 'room-type'), true])

// 7. 教师资质不符（王建国教计算机）
const subjClash = detectConflicts({ courseId: 'k2', classId: 'c2', teacherId: 't1', roomId: 'r2', slot: { week: 1, day: 5, period: 1 } }, db)
cases.push(['教师资质不符', subjClash.some((i) => i.rule === 'teacher-subject'), true])

// 8. 已驳回的排课不占用资源（否则驳回后无法在原时段重排）
const db2 = seed()
db2.schedules[0].status = 'rejected' // s1: t1/c1/r1 周一第1节
const afterReject = detectConflicts({ courseId: 'k1', classId: 'c1', teacherId: 't1', roomId: 'r1', slot: { week: 1, day: 1, period: 1 } }, db2)
cases.push(['驳回后可重排', afterReject.length, 0])

let pass = 0
for (const [name, actual, expected] of cases) {
  try {
    assert.deepStrictEqual(actual, expected)
    console.log(`✅ ${name}`)
    pass++
  } catch {
    console.log(`❌ ${name}: 期望 ${expected}，实际 ${actual}`)
  }
}
console.log(`\n${pass}/${cases.length} 通过`)

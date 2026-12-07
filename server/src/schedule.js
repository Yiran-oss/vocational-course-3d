import { slotKey, slotLabel } from './model.js'

/**
 * 排课冲突检测。返回问题列表，空数组表示可排。
 * @param {object} req   { courseId, classId, teacherId, roomId, slot: {week, day, period} }
 * @param {object} db    { courses, classes, teachers, rooms, schedules }
 * @param {string=} ignoreId 更新时忽略自身
 */
export function detectConflicts(req, db, ignoreId) {
  const issues = []
  const course = db.courses.find((c) => c.id === req.courseId)
  const clazz = db.classes.find((c) => c.id === req.classId)
  const teacher = db.teachers.find((t) => t.id === req.teacherId)
  const room = db.rooms.find((r) => r.id === req.roomId)

  if (!course) return [{ rule: 'data', message: '课程不存在' }]
  if (!clazz) return [{ rule: 'data', message: '班级不存在' }]
  if (!teacher) return [{ rule: 'data', message: '教师不存在' }]
  if (!room) return [{ rule: 'data', message: '教室不存在' }]

  const key = slotKey(req.slot)
  // 已驳回的排课不占用资源（否则驳回后无法在原时段重排）
  const others = db.schedules.filter((s) => s.id !== ignoreId && s.status !== 'rejected')

  // 1 教师冲突
  const teacherClash = others.find((s) => s.teacherId === req.teacherId && slotKey(s.slot) === key)
  if (teacherClash) {
    issues.push({
      rule: 'teacher-time',
      message: `教师 ${teacher.name} 在「${slotLabel(req.slot)}」已排「${nameOf(db, 'courses', teacherClash.courseId)}」`,
    })
  }

  // 2 班级冲突
  const classClash = others.find((s) => s.classId === req.classId && slotKey(s.slot) === key)
  if (classClash) {
    issues.push({
      rule: 'class-time',
      message: `班级 ${clazz.name} 在「${slotLabel(req.slot)}」已有课「${nameOf(db, 'courses', classClash.courseId)}」`,
    })
  }

  // 3 教室冲突
  const roomClash = others.find((s) => s.roomId === req.roomId && slotKey(s.slot) === key)
  if (roomClash) {
    issues.push({
      rule: 'room-time',
      message: `教室 ${room.name} 在「${slotLabel(req.slot)}」已被「${nameOf(db, 'courses', roomClash.courseId)}」占用`,
    })
  }

  // 4 容量
  if (room.capacity < clazz.size) {
    issues.push({
      rule: 'room-capacity',
      message: `教室 ${room.name} 容量 ${room.capacity} < 班级人数 ${clazz.size}`,
    })
  }

  // 5 教室类型匹配
  if (!room.types.includes(course.roomType)) {
    issues.push({
      rule: 'room-type',
      message: `「${course.name}」需要 ${course.roomType}，而 ${room.name} 是 ${room.types.join('/')}`,
    })
  }

  // 6 教师资质
  if (!teacher.subjects.includes(course.subject)) {
    issues.push({
      rule: 'teacher-subject',
      message: `教师 ${teacher.name} 不具备「${course.subject}」授课资质`,
    })
  }

  return issues
}

function nameOf(db, key, id) {
  return db[key].find((x) => x.id === id)?.name ?? id
}

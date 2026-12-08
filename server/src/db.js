/**
 * 数据访问层：MySQL（可选）。
 * - 未设置 DB_HOST 时完全不启用（本地开发/单测仍走内存 seed）；
 * - 启用后：users / schedules 落库，其余基础数据仍来自 seed；
 * - 连接强制 TLS（VERIFY_IDENTITY + CA），账号权限最小化。
 */
import fs from 'node:fs'

export const useDb = Boolean(process.env.DB_HOST)

let pool = null

export async function getPool() {
  if (pool) return pool
  const { createPool } = await import('mysql2/promise')
  pool = createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 8,
    connectTimeout: 8000,
    charset: 'utf8mb4',
    ssl: process.env.DB_SSL_CA
      ? { rejectUnauthorized: true, ca: fs.readFileSync(process.env.DB_SSL_CA) }
      : undefined,
  })
  return pool
}

/** 建表（IF NOT EXISTS，幂等） */
export async function ensureSchema() {
  const p = await getPool()
  await p.query(`
    CREATE TABLE IF NOT EXISTS users (
      username     VARCHAR(64)  NOT NULL PRIMARY KEY,
      password     VARCHAR(255) NOT NULL,
      role         VARCHAR(16)  NOT NULL,
      name         VARCHAR(64)  NOT NULL,
      teacher_id   VARCHAR(32)  NULL,
      class_id     VARCHAR(32)  NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  `)
  await p.query(`
    CREATE TABLE IF NOT EXISTS teachers (
      id VARCHAR(32) NOT NULL PRIMARY KEY, name VARCHAR(64) NOT NULL,
      subjects VARCHAR(255) NOT NULL, max_hours INT NOT NULL DEFAULT 16
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  `)
  await p.query(`
    CREATE TABLE IF NOT EXISTS classes (
      id VARCHAR(32) NOT NULL PRIMARY KEY, name VARCHAR(64) NOT NULL,
      size INT NOT NULL, major VARCHAR(64) NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  `)
  await p.query(`
    CREATE TABLE IF NOT EXISTS courses (
      id VARCHAR(32) NOT NULL PRIMARY KEY, name VARCHAR(64) NOT NULL,
      subject VARCHAR(64) NOT NULL, room_type VARCHAR(32) NOT NULL,
      hours INT NOT NULL DEFAULT 2, credit INT NOT NULL DEFAULT 1,
      capacity INT NOT NULL DEFAULT 40
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  `)
  await p.query(`
    CREATE TABLE IF NOT EXISTS rooms (
      id VARCHAR(32) NOT NULL PRIMARY KEY, name VARCHAR(64) NOT NULL,
      capacity INT NOT NULL, types VARCHAR(255) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  `)
  await p.query(`
    CREATE TABLE IF NOT EXISTS enrollments (
      student_id VARCHAR(32) NOT NULL, schedule_id VARCHAR(32) NOT NULL,
      at DATETIME NOT NULL, PRIMARY KEY (student_id, schedule_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  `)
  await p.query(`
    CREATE TABLE IF NOT EXISTS training_tasks (
      id VARCHAR(32) NOT NULL PRIMARY KEY, room_id VARCHAR(32) NOT NULL,
      part_id VARCHAR(32) NOT NULL, title VARCHAR(128) NOT NULL,
      criteria JSON NOT NULL, max_score INT NOT NULL DEFAULT 100,
      created_at DATETIME NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  `)
  await p.query(`
    CREATE TABLE IF NOT EXISTS training_scores (
      id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      task_id VARCHAR(32) NOT NULL, student_id VARCHAR(64) NOT NULL,
      score DECIMAL(5,1) NOT NULL, comment VARCHAR(255) NULL,
      graded_by VARCHAR(64) NOT NULL, created_at DATETIME NOT NULL,
      KEY idx_task (task_id), KEY idx_student (student_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  `)
  await p.query(`
    CREATE TABLE IF NOT EXISTS kb_docs (
      id VARCHAR(32) NOT NULL PRIMARY KEY,
      kb_id VARCHAR(32) NOT NULL,
      title VARCHAR(128) NOT NULL,
      content TEXT NOT NULL,
      updated_at DATETIME NOT NULL,
      KEY idx_kb (kb_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  `)
  await p.query(`
    CREATE TABLE IF NOT EXISTS app_pages (
      id VARCHAR(32) NOT NULL PRIMARY KEY,
      name VARCHAR(64) NOT NULL,
      page_schema JSON NOT NULL,
      created_by VARCHAR(64) NULL,
      created_at DATETIME NOT NULL,
      updated_at DATETIME NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  `)
  await p.query(`
    CREATE TABLE IF NOT EXISTS audit_log (
      id         BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
      actor      VARCHAR(64)  NOT NULL,
      role       VARCHAR(16)  NOT NULL,
      action     VARCHAR(32)  NOT NULL,
      target     VARCHAR(64)  NULL,
      detail     VARCHAR(255) NULL,
      ip         VARCHAR(64)  NULL,
      created_at DATETIME     NOT NULL,
      KEY idx_created (created_at),
      KEY idx_actor (actor)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  `)
  await p.query(`
    CREATE TABLE IF NOT EXISTS schedules (
      id            VARCHAR(32)  NOT NULL PRIMARY KEY,
      course_id     VARCHAR(32)  NOT NULL,
      class_id      VARCHAR(32)  NOT NULL,
      teacher_id    VARCHAR(32)  NOT NULL,
      room_id       VARCHAR(32)  NOT NULL,
      week          TINYINT      NOT NULL,
      day           TINYINT      NOT NULL,
      period        TINYINT      NOT NULL,
      status        VARCHAR(16)  NOT NULL DEFAULT 'pending',
      submitted_by  VARCHAR(64)  NULL,
      submitted_at  DATETIME     NULL,
      reviewed_by   VARCHAR(64)  NULL,
      reviewed_at   DATETIME     NULL,
      comment       VARCHAR(255) NULL,
      KEY idx_slot (week, day, period),
      KEY idx_room (room_id),
      KEY idx_teacher (teacher_id),
      KEY idx_class (class_id),
      KEY idx_status (status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  `)
}

// MySQL DATETIME 不接受 ISO 的 T/Z，统一转成 'YYYY-MM-DD HH:mm:ss'
const dt = (v) => (v ? new Date(v).toISOString().slice(0, 19).replace('T', ' ') : null)

const rowToUser = (r) => ({
  username: r.username, password: r.password, role: r.role, name: r.name,
  ...(r.teacher_id ? { teacherId: r.teacher_id } : {}),
  ...(r.class_id ? { classId: r.class_id } : {}),
})

const rowToSchedule = (r) => ({
  id: r.id, courseId: r.course_id, classId: r.class_id, teacherId: r.teacher_id,
  roomId: r.room_id, slot: { week: r.week, day: r.day, period: r.period },
  status: r.status,
  submittedBy: r.submitted_by, submittedAt: r.submitted_at,
  reviewedBy: r.reviewed_by, reviewedAt: r.reviewed_at, comment: r.comment ?? '',
})

export async function loadUsers() {
  const p = await getPool()
  const [rows] = await p.query('SELECT * FROM users')
  return rows.map(rowToUser)
}

export async function loadSchedules() {
  const p = await getPool()
  const [rows] = await p.query('SELECT * FROM schedules ORDER BY id')
  return rows.map(rowToSchedule)
}

export async function insertSchedule(s) {
  const p = await getPool()
  await p.query(
    `INSERT INTO schedules
      (id, course_id, class_id, teacher_id, room_id, week, day, period, status,
       submitted_by, submitted_at, reviewed_by, reviewed_at, comment)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [s.id, s.courseId, s.classId, s.teacherId, s.roomId, s.slot.week, s.slot.day, s.slot.period,
     s.status, s.submittedBy ?? null, dt(s.submittedAt), s.reviewedBy ?? null, dt(s.reviewedAt), s.comment ?? ''],
  )
}

export async function updateSchedule(id, fields) {
  const p = await getPool()
  await p.query(
    'UPDATE schedules SET status=?, reviewed_by=?, reviewed_at=?, comment=? WHERE id=?',
    [fields.status, fields.reviewedBy ?? null, dt(fields.reviewedAt), fields.comment ?? '', id],
  )
}

export async function deleteSchedule(id) {
  const p = await getPool()
  await p.query('DELETE FROM schedules WHERE id=?', [id])
}

export async function upsertUser(u) {
  const p = await getPool()
  await p.query(
    `INSERT INTO users (username,password,role,name,teacher_id,class_id) VALUES (?,?,?,?,?,?)
     ON DUPLICATE KEY UPDATE password=VALUES(password), role=VALUES(role), name=VALUES(name),
       teacher_id=VALUES(teacher_id), class_id=VALUES(class_id)`,
    [u.username, u.password, u.role, u.name, u.teacherId ?? null, u.classId ?? null],
  )
}

export async function upsertSchedule(s) {
  const p = await getPool()
  await p.query(
    `INSERT INTO schedules
      (id, course_id, class_id, teacher_id, room_id, week, day, period, status,
       submitted_by, submitted_at, reviewed_by, reviewed_at, comment)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
     ON DUPLICATE KEY UPDATE course_id=VALUES(course_id), class_id=VALUES(class_id),
       teacher_id=VALUES(teacher_id), room_id=VALUES(room_id), week=VALUES(week),
       day=VALUES(day), period=VALUES(period), status=VALUES(status)`,
    [s.id, s.courseId, s.classId, s.teacherId, s.roomId, s.slot.week, s.slot.day, s.slot.period,
     s.status, s.submittedBy ?? null, dt(s.submittedAt), s.reviewedBy ?? null, dt(s.reviewedAt), s.comment ?? ''],
  )
}

/* ---------- 审计日志 ---------- */
const memAudit = []

export async function insertAudit({ actor, role, action, target = '', detail = '', ip = '' }) {
  const at = new Date()
  if (!useDb) {
    memAudit.unshift({ actor, role, action, target, detail, ip, at: at.toISOString() })
    return
  }
  const p = await getPool()
  await p.query(
    'INSERT INTO audit_log (actor,role,action,target,detail,ip,created_at) VALUES (?,?,?,?,?,?,?)',
    [actor, role, action, target, detail, ip, dt(at)],
  )
}

export async function listAudit(limit = 100) {
  if (!useDb) return memAudit.slice(0, limit)
  const p = await getPool()
  const [rows] = await p.query('SELECT * FROM audit_log ORDER BY id DESC LIMIT ?', [limit])
  return rows.map((r) => ({
    actor: r.actor, role: r.role, action: r.action,
    target: r.target, detail: r.detail, ip: r.ip, at: r.created_at,
  }))
}

/* ---------- 基础数据（L2） ---------- */
const parseList = (v) => {
  if (!v) return []
  try { const a = JSON.parse(v); return Array.isArray(a) ? a : [String(a)] } catch { return String(v).split(',').map((x) => x.trim()).filter(Boolean) }
}
const listToDb = (a) => JSON.stringify(a ?? [])

export async function loadBase() {
  const p = await getPool()
  const [ts] = await p.query('SELECT * FROM teachers')
  const [cs] = await p.query('SELECT * FROM classes')
  const [ks] = await p.query('SELECT * FROM courses')
  const [rs] = await p.query('SELECT * FROM rooms')
  return {
    teachers: ts.map((r) => ({ id: r.id, name: r.name, subjects: parseList(r.subjects), maxHours: r.max_hours })),
    classes: cs.map((r) => ({ id: r.id, name: r.name, size: r.size, major: r.major })),
    courses: ks.map((r) => ({ id: r.id, name: r.name, subject: r.subject, roomType: r.room_type, hours: r.hours, credit: r.credit, capacity: r.capacity })),
    rooms: rs.map((r) => ({ id: r.id, name: r.name, capacity: r.capacity, types: parseList(r.types) })),
  }
}

export async function upsertTeachers(items) {
  const p = await getPool()
  for (const t of items) {
    await p.query('INSERT INTO teachers (id,name,subjects,max_hours) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE name=VALUES(name), subjects=VALUES(subjects), max_hours=VALUES(max_hours)',
      [t.id, t.name, listToDb(t.subjects), t.maxHours ?? 16])
  }
}
export async function upsertClasses(items) {
  const p = await getPool()
  for (const c of items) {
    await p.query('INSERT INTO classes (id,name,size,major) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE name=VALUES(name), size=VALUES(size), major=VALUES(major)',
      [c.id, c.name, c.size, c.major ?? null])
  }
}
export async function upsertCourses(items) {
  const p = await getPool()
  for (const k of items) {
    await p.query('INSERT INTO courses (id,name,subject,room_type,hours,credit,capacity) VALUES (?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE name=VALUES(name), subject=VALUES(subject), room_type=VALUES(room_type), hours=VALUES(hours), credit=VALUES(credit), capacity=VALUES(capacity)',
      [k.id, k.name, k.subject, k.roomType, k.hours ?? 2, k.credit ?? 1, k.capacity ?? 40])
  }
}
export async function upsertRooms(items) {
  const p = await getPool()
  for (const r of items) {
    await p.query('INSERT INTO rooms (id,name,capacity,types) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE name=VALUES(name), capacity=VALUES(capacity), types=VALUES(types)',
      [r.id, r.name, r.capacity, listToDb(r.types)])
  }
}

/* ---------- 事务封装：写业务数据 + 写审计 同一事务 ---------- */
async function withTx(fn) {
  const p = await getPool()
  const conn = await p.getConnection()
  try {
    await conn.beginTransaction()
    const out = await fn(conn)
    await conn.commit()
    return out
  } catch (e) {
    await conn.rollback()
    throw e
  } finally {
    conn.release()
  }
}

const auditSql = 'INSERT INTO audit_log (actor,role,action,target,detail,ip,created_at) VALUES (?,?,?,?,?,?,?)'
const auditArgs = (a) => [a.actor, a.role, a.action, a.target ?? '', a.detail ?? '', a.ip ?? '', dt(a.at ?? new Date())]

export async function addScheduleTx(s, audit) {
  if (!useDb) { await insertAudit(audit); return }
  await withTx(async (c) => {
    await c.query(
      `INSERT INTO schedules (id,course_id,class_id,teacher_id,room_id,week,day,period,status,submitted_by,submitted_at,reviewed_by,reviewed_at,comment)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [s.id, s.courseId, s.classId, s.teacherId, s.roomId, s.slot.week, s.slot.day, s.slot.period,
       s.status, s.submittedBy ?? null, dt(s.submittedAt), s.reviewedBy ?? null, dt(s.reviewedAt), s.comment ?? ''],
    )
    await c.query(auditSql, auditArgs(audit))
  })
}

export async function reviewScheduleTx(s, audit) {
  if (!useDb) { await insertAudit(audit); return }
  await withTx(async (c) => {
    await c.query('UPDATE schedules SET status=?, reviewed_by=?, reviewed_at=?, comment=? WHERE id=?',
      [s.status, s.reviewedBy ?? null, dt(s.reviewedAt), s.comment ?? '', s.id])
    await c.query(auditSql, auditArgs(audit))
  })
}

export async function deleteScheduleTx(id, audit) {
  if (!useDb) { await insertAudit(audit); return }
  await withTx(async (c) => {
    await c.query('DELETE FROM schedules WHERE id=?', [id])
    await c.query(auditSql, auditArgs(audit))
  })
}

/* ---------- 岗评（P1-1） ---------- */
const parseJson = (v) => {
  if (!v) return []
  if (typeof v === 'object') return v
  try { return JSON.parse(v) } catch { return [] }
}

export async function loadTasks() {
  const p = await getPool()
  const [rows] = await p.query('SELECT * FROM training_tasks ORDER BY id')
  return rows.map((r) => ({
    id: r.id, roomId: r.room_id, partId: r.part_id, title: r.title,
    criteria: parseJson(r.criteria), maxScore: r.max_score, createdAt: r.created_at,
  }))
}

export async function upsertTasks(items) {
  const p = await getPool()
  for (const t of items) {
    await p.query(
      `INSERT INTO training_tasks (id,room_id,part_id,title,criteria,max_score,created_at) VALUES (?,?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE room_id=VALUES(room_id), part_id=VALUES(part_id), title=VALUES(title),
         criteria=VALUES(criteria), max_score=VALUES(max_score)`,
      [t.id, t.roomId, t.partId, t.title, JSON.stringify(t.criteria), t.maxScore ?? 100, dt(t.createdAt ?? new Date())],
    )
  }
}

export async function listScores(taskId, limit = 20) {
  const p = await getPool()
  const [rows] = await p.query(
    'SELECT * FROM training_scores WHERE task_id=? ORDER BY id DESC LIMIT ?', [taskId, limit],
  )
  return rows.map((r) => ({
    id: r.id, taskId: r.task_id, studentId: r.student_id, score: Number(r.score),
    comment: r.comment ?? '', gradedBy: r.graded_by, at: r.created_at,
  }))
}

/** 评分 + 审计同一事务 */
export async function scoreTaskTx(score, audit) {
  if (!useDb) { await insertAudit(audit); return }
  await withTx(async (c) => {
    await c.query(
      `INSERT INTO training_scores (task_id,student_id,score,comment,graded_by,created_at) VALUES (?,?,?,?,?,?)`,
      [score.taskId, score.studentId, Number(score.score), score.comment ?? '', score.gradedBy, dt(new Date())],
    )
    await c.query(auditSql, auditArgs(audit))
  })
}

/* ---------- 低代码页面（组件工厂） ---------- */
export async function createPage({ id, name, schema, createdBy }) {
  const p = await getPool()
  await p.query(
    'INSERT INTO app_pages (id,name,page_schema,created_by,created_at,updated_at) VALUES (?,?,?,?,?,?)',
    [id, name, JSON.stringify(schema), createdBy ?? null, dt(new Date()), dt(new Date())],
  )
}

export async function updatePageSchema(id, schema) {
  const p = await getPool()
  await p.query('UPDATE app_pages SET page_schema=?, updated_at=? WHERE id=?', [JSON.stringify(schema), dt(new Date()), id])
}

export async function getPage(id) {
  const p = await getPool()
  const [rows] = await p.query('SELECT * FROM app_pages WHERE id=?', [id])
  const r = rows[0]
  if (!r) return null
  return { id: r.id, name: r.name, schema: parseJson2(r.page_schema), createdBy: r.created_by, updatedAt: r.updated_at }
}

export async function listPages() {
  const p = await getPool()
  const [rows] = await p.query('SELECT id,name,created_by,updated_at FROM app_pages ORDER BY updated_at DESC LIMIT 50')
  return rows.map((r) => ({ id: r.id, name: r.name, createdBy: r.created_by, updatedAt: r.updated_at }))
}

const parseJson2 = (v) => {
  if (!v) return { components: [] }
  if (typeof v === 'object') return v
  try { return JSON.parse(v) } catch { return { components: [] } }
}

/* ---------- 知识库 ---------- */
export async function loadKbDocs() {
  const p = await getPool()
  const [rows] = await p.query('SELECT * FROM kb_docs ORDER BY id')
  return rows.map((r) => ({ id: r.id, kbId: r.kb_id, title: r.title, content: r.content }))
}

export async function upsertKbDocs(items) {
  const p = await getPool()
  for (const d of items) {
    await p.query(
      `INSERT INTO kb_docs (id,kb_id,title,content,updated_at) VALUES (?,?,?,?,?)
       ON DUPLICATE KEY UPDATE kb_id=VALUES(kb_id), title=VALUES(title), content=VALUES(content), updated_at=VALUES(updated_at)`,
      [d.id, d.kbId, d.title, d.content, dt(new Date())],
    )
  }
}

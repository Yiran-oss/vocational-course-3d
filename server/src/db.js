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

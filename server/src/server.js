import http from 'node:http'
import { WebSocketServer } from 'ws'
import { seed } from './seed.js'
import { detectConflicts } from './schedule.js'
import { slotKey } from './model.js'
import { verifyPassword, issueToken, readSession, revokeToken, canWrite } from './auth.js'
import { useDb, ensureSchema, loadUsers, loadSchedules, loadBase, loadTasks, loadKbDocs, listScores, scoreTaskTx, insertAudit, listAudit, addScheduleTx, reviewScheduleTx, deleteScheduleTx, createPage, updatePageSchema, getPage, listPages } from './db.js'
import { permsOf, can, visibleSchedules } from './permissions.js'
import { TRAINING_TASKS } from './training-seed.js'
import { COMPONENT_CATALOG } from './components-catalog.js'
import { KB_DOCS, answerFrom } from './kb.js'

const PORT = Number(process.argv[2] || 9200)
const db = seed()
let seq = 100
let tasks = TRAINING_TASKS.map((t) => ({ ...t }))
let kbDocs = KB_DOCS.map((d) => ({ ...d }))

// 启用 MySQL 时：建表 + 用库里的 users/schedules 覆盖内存种子
if (useDb) {
  await ensureSchema()
  db.users = await loadUsers()
  db.schedules = await loadSchedules()
  const base = await loadBase()
  if (base.teachers.length) db.teachers = base.teachers
  if (base.classes.length) db.classes = base.classes
  if (base.courses.length) db.courses = base.courses
  if (base.rooms.length) db.rooms = base.rooms
  const dbTasks = await loadTasks()
  if (dbTasks.length) tasks = dbTasks
  const dbKb = await loadKbDocs()
  if (dbKb.length) kbDocs = dbKb
  const maxId = db.schedules.reduce((m, s) => Math.max(m, Number(String(s.id).replace(/\D/g, '')) || 0), 100)
  seq = maxId
  console.log(`[db] loaded ${db.users.length} users, ${db.schedules.length} schedules from MySQL`)
}

// ---------- 工具 ----------
const json = (res, code, body) => {
  res.writeHead(code, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': '*',
    'access-control-allow-headers': '*',
  })
  res.end(JSON.stringify(body))
}
function currentUser(req) {
  const s = readSession(req.headers['x-token'])
  if (!s) return null
  const u = db.users.find((x) => x.username === s.username)
  return u ? { ...u, role: u.role || s.role } : { username: s.username, role: s.role }
}

const clientIp = (req) => (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').toString().split(',')[0].trim()

const readBody = (req) => new Promise((resolve) => {
  let buf = ''
  req.on('data', (c) => (buf += c))
  req.on('end', () => { try { resolve(JSON.parse(buf || '{}')) } catch { resolve({}) } })
})

// 教室占用率：已排节次 / 总节次（按房间统计）
function occupancy() {
  const totalSlots = 5 * 6 // 一周 5 天 × 6 节
  return db.rooms.map((room) => {
    const used = db.schedules.filter((s) => s.roomId === room.id && s.status !== 'rejected').length
    return { roomId: room.id, name: room.name, used, total: totalSlots, rate: +(used / totalSlots).toFixed(3) }
  })
}

function teacherLoad() {
  return db.teachers.map((t) => {
    const lessons = db.schedules.filter((s) => s.teacherId === t.id).length
    return { id: t.id, name: t.name, lessons, maxHours: t.maxHours, over: lessons > t.maxHours }
  })
}

/**
 * 预警规则：从当前数据推导需要人工处理的问题。
 * 级别：P1 阻断（数据错误）/ P2 需处理（资源超限）/ P3 提醒（积压）
 */
function warnings() {
  const list = []
  const active = db.schedules.filter((s) => s.status !== 'rejected')

  for (const s of active) {
    const clazz = db.classes.find((c) => c.id === s.classId)
    const room = db.rooms.find((r) => r.id === s.roomId)
    const course = db.courses.find((c) => c.id === s.courseId)
    if (!clazz || !room) continue
    if (clazz.size > room.capacity) {
      list.push({
        level: 'P1',
        rule: 'room-capacity',
        message: `${clazz.name}（${clazz.size} 人）排入 ${room.name}（${room.capacity} 座），超员 ${clazz.size - room.capacity} 人`,
        target: { scheduleId: s.id, roomId: s.roomId, courseId: s.courseId, label: course?.name ?? '' },
      })
    }
    if (room.types && course && !room.types.includes(course.roomType)) {
      list.push({
        level: 'P2',
        rule: 'room-type',
        message: `「${course.name}」要求 ${course.roomType}，实际排在 ${room.name}（${room.types.join('/')}）`,
        target: { scheduleId: s.id, roomId: s.roomId, label: course.name },
      })
    }
  }

  for (const t of db.teachers) {
    const lessons = active.filter((s) => s.teacherId === t.id).length
    if (lessons > t.maxHours) {
      list.push({
        level: 'P2',
        rule: 'teacher-hours',
        message: `${t.name} 已排 ${lessons} 节，超过上限 ${t.maxHours} 节`,
        target: { teacherId: t.id, label: t.name },
      })
    }
  }

  const pending = active.filter((s) => s.status === 'pending').length
  if (pending > 0) {
    list.push({
      level: 'P3',
      rule: 'pending-backlog',
      message: `有 ${pending} 条排课待审核`,
      target: { label: '审批中心' },
    })
  }

  const order = { P1: 0, P2: 1, P3: 2 }
  return list.sort((a, b) => order[a.level] - order[b.level])
}

function stats() {
  return {
    rooms: occupancy(),
    teachers: teacherLoad(),
    totals: {
      schedules: db.schedules.filter((s) => s.status !== 'rejected').length,
      pending: db.schedules.filter((s) => s.status === 'pending').length,
      courses: db.courses.length,
      enrollments: db.enrollments.length,
    },
  }
}

// ---------- WebSocket 广播 ----------
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost')
  const path = url.pathname

  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end() }

  try {
    // ---------- 鉴权 ----------
    if (req.method === 'POST' && path === '/api/auth/login') {
      const { username, password } = await readBody(req)
      const user = db.users.find((u) => u.username === username)
      if (!user || !verifyPassword(password, user.password)) {
        return json(res, 401, { error: '账号或密码错误' })
      }
      const token = issueToken(user)
      insertAudit({ actor: user.username, role: user.role, action: 'login', ip: clientIp(req) }).catch(() => {})
      return json(res, 200, {
        token,
        user: { username: user.username, role: user.role, name: user.name },
      })
    }

    if (req.method === 'POST' && path === '/api/auth/logout') {
      revokeToken(req.headers['x-token'])
      return json(res, 200, { ok: true })
    }

    if (req.method === 'GET' && path === '/api/auth/me') {
      const s = readSession(req.headers['x-token'])
      if (!s) return json(res, 401, { error: '未登录或已过期' })
      return json(res, 200, { user: s })
    }

    if (req.method === 'GET' && path === '/api/me/permissions') {
      const s = readSession(req.headers['x-token'])
      if (!s) return json(res, 401, { error: '请先登录' })
      const p = permsOf(s.role)
      return json(res, 200, { role: s.role, menus: p.menus, buttons: p.buttons, scope: p.scope })
    }

    // 除登录外，所有 /api 写操作都要求登录
    const method = req.method
    const needAuth = (method === 'POST' || method === 'DELETE' || method === 'PUT') && path !== '/api/auth/login'
    if (needAuth) {
      const s = readSession(req.headers['x-token'])
      if (!s) return json(res, 401, { error: '请先登录' })
      if (!canWrite(s.role, method, path)) {
        return json(res, 403, { error: `角色 ${s.role} 无权执行该操作` })
      }
    }

    if (req.method === 'GET' && path === '/api/meta') {
      const me = currentUser(req)
      return json(res, 200, {
        teachers: db.teachers, classes: db.classes, courses: db.courses,
        rooms: db.rooms, schedules: visibleSchedules(db.schedules, me), stats: stats(),
        students: db.users.filter((u) => u.role === 'student').map((u) => ({ username: u.username, name: u.name })),
        scope: me ? permsOf(me.role).scope : 'all',
      })
    }

    if (req.method === 'GET' && path === '/api/schedule') {
      const { classId, teacherId, roomId } = Object.fromEntries(url.searchParams)
      let rows = visibleSchedules(db.schedules, currentUser(req))
      if (classId) rows = rows.filter((s) => s.classId === classId)
      if (teacherId) rows = rows.filter((s) => s.teacherId === teacherId)
      if (roomId) rows = rows.filter((s) => s.roomId === roomId)
      return json(res, 200, { items: rows })
    }

    if (req.method === 'POST' && path === '/api/schedule') {
      const body = await readBody(req)
      if (!body.courseId || !body.classId || !body.teacherId || !body.roomId || !body.slot) {
        return json(res, 400, { error: '缺少必填字段' })
      }
      const issues = detectConflicts(body, db)
      if (issues.length) return json(res, 409, { error: '排课冲突', issues })
      const session = readSession(req.headers['x-token'])
      const status = session?.role === 'admin' ? 'approved' : 'pending'
      const record = {
        id: 's' + ++seq, ...body, status,
        submittedBy: session?.username ?? 'unknown',
        submittedAt: new Date().toISOString(),
        reviewedBy: status === 'approved' ? session?.username : null,
        reviewedAt: status === 'approved' ? new Date().toISOString() : null,
        comment: '',
      }
      db.schedules.push(record)
      await addScheduleTx(record, { actor: record.submittedBy, role: session?.role ?? 'unknown', action: 'schedule:add', target: record.id, detail: `${record.courseId} ${record.roomId}`, ip: clientIp(req) })
      broadcast({ type: 'schedule:add', data: record, stats: stats() })
      return json(res, 201, { item: record })
    }

    // 审批：通过 / 驳回（仅 admin）
    const review = path.match(/^\/api\/schedule\/([^/]+)\/(approve|reject)$/)
    if (req.method === 'POST' && review) {
      const [, id, action] = review
      const record = db.schedules.find((s) => s.id === id)
      if (!record) return json(res, 404, { error: '排课不存在' })
      if (record.status !== 'pending') return json(res, 409, { error: '该排课不在待审状态' })

      // 通过前再校验一次：待审期间可能有其它排课被通过，导致此刻已冲突
      if (action === 'approve') {
        const issues = detectConflicts(record, db, record.id)
        if (issues.length) return json(res, 409, { error: '排课已冲突，无法通过', issues })
      }

      const body = await readBody(req)
      const session = readSession(req.headers['x-token'])
      record.status = action === 'approve' ? 'approved' : 'rejected'
      record.reviewedBy = session?.username
      record.reviewedAt = new Date().toISOString()
      record.comment = body?.comment ?? ''
      await reviewScheduleTx(record, { actor: record.reviewedBy ?? 'unknown', role: session?.role ?? 'unknown', action: `schedule:${record.status}`, target: record.id, detail: record.comment ?? '', ip: clientIp(req) })
      broadcast({ type: `schedule:${record.status}`, data: record, stats: stats() })
      return json(res, 200, { item: record })
    }

    const del = path.match(/^\/api\/schedule\/([^/]+)$/)
    if (req.method === 'DELETE' && del) {
      const id = del[1]
      const i = db.schedules.findIndex((s) => s.id === id)
      if (i < 0) return json(res, 404, { error: '排课不存在' })

      // 资源归属：教师只能撤回自己提交的排课
      const session = readSession(req.headers['x-token'])
      const record = db.schedules[i]
      if (session?.role === 'teacher' && record.submittedBy !== session.username) {
        return json(res, 403, { error: '只能撤回自己提交的排课' })
      }
      if (record.status === 'approved' && session?.role !== 'admin') {
        return json(res, 409, { error: '已通过的排课需教务撤销' })
      }

      db.schedules.splice(i, 1)
      await deleteScheduleTx(record.id, { actor: session?.username ?? 'unknown', role: session?.role ?? 'unknown', action: 'schedule:delete', target: record.id, detail: record.status, ip: clientIp(req) })
      broadcast({ type: 'schedule:remove', data: record, stats: stats() })
      return json(res, 200, { removed: true })
    }

    // 选课：容量 + 时间冲突 + 学分上限
    if (req.method === 'POST' && path === '/api/enroll') {
      const { studentId, scheduleId } = await readBody(req)
      const target = db.schedules.find((s) => s.id === scheduleId)
      if (!target) return json(res, 404, { error: '排课不存在' })
      const course = db.courses.find((c) => c.id === target.courseId)

      const enrolled = db.enrollments.filter((e) => e.scheduleId === scheduleId)
      if (enrolled.length >= course.capacity) {
        return json(res, 409, { error: '人数已满', enrolled: enrolled.length, capacity: course.capacity })
      }
      const mine = db.enrollments.filter((e) => e.studentId === studentId)
      if (mine.some((e) => e.scheduleId === scheduleId)) {
        return json(res, 409, { error: '已选过该课程' })
      }
      const clash = mine
        .map((e) => db.schedules.find((s) => s.id === e.scheduleId))
        .find((s) => s && slotKey(s.slot) === slotKey(target.slot))
      if (clash) return json(res, 409, { error: '上课时间冲突', with: clash.id })

      db.enrollments.push({ studentId, scheduleId, at: new Date().toISOString() })
      const count = db.enrollments.filter((e) => e.scheduleId === scheduleId).length
      broadcast({ type: 'enroll', data: { scheduleId, studentId, count, capacity: course.capacity } })
      return json(res, 201, { count, capacity: course.capacity })
    }

    if (req.method === 'GET' && path === '/api/audit') {
      const me = currentUser(req)
      if (!me || !can(me.role, 'audit:read')) return json(res, 403, { error: '无审计查询权限' })
      const limit = Math.min(Number(url.searchParams.get('limit') || 100), 300)
      return json(res, 200, { items: await listAudit(limit) })
    }

    if (req.method === 'GET' && path === '/api/stats') return json(res, 200, stats())

    if (req.method === 'GET' && path === '/api/training/tasks') {
      const { roomId, partId } = Object.fromEntries(url.searchParams)
      let rows = tasks
      if (roomId) rows = rows.filter((t) => t.roomId === roomId)
      if (partId) rows = rows.filter((t) => t.partId === partId)
      return json(res, 200, { items: rows })
    }

    if (req.method === 'GET' && path === '/api/training/scores') {
      const taskId = url.searchParams.get('taskId')
      if (!taskId) return json(res, 400, { error: '缺少 taskId' })
      if (!tasks.some((t) => t.id === taskId)) return json(res, 404, { error: '任务不存在' })
      return json(res, 200, { items: useDb ? await listScores(taskId) : [] })
    }

    if (req.method === 'POST' && path === '/api/training/score') {
      const me = currentUser(req)
      if (!me || !can(me.role, 'training:score')) return json(res, 403, { error: '无评分权限' })
      const body = await readBody(req)
      const task = tasks.find((t) => t.id === body.taskId)
      if (!task) return json(res, 404, { error: '任务不存在' })
      const score = Number(body.score)
      if (!Number.isFinite(score) || score < 0 || score > task.maxScore) {
        return json(res, 400, { error: `分数需在 0~${task.maxScore} 之间` })
      }
      if (!body.studentId) return json(res, 400, { error: '缺少学生' })
      const rec = {
        taskId: task.id, studentId: body.studentId, score,
        comment: body.comment ?? '', gradedBy: me.username,
      }
      await scoreTaskTx(rec, { actor: me.username, role: me.role, action: 'training:score', target: task.id, detail: `${body.studentId} ${score}`, ip: clientIp(req) })
      return json(res, 201, { item: { ...rec, at: new Date().toISOString() } })
    }

    // ---------- 知识问答（AI 组件） ----------
    if (req.method === 'POST' && path === '/api/kb/ask') {
      const me = currentUser(req)
      if (!me) return json(res, 401, { error: '请先登录' })
      const body = await readBody(req)
      const q = String(body.q ?? '').trim()
      if (!q) return json(res, 400, { error: '缺少问题' })
      const kbId = body.kbId ?? 'kb-train'
      const docs = kbDocs.filter((d) => d.kbId === kbId)
      if (!docs.length) return json(res, 404, { error: '知识库不存在或为空' })
      const result = answerFrom(docs, q)
      insertAudit({ actor: me.username, role: me.role, action: 'kb:ask', target: kbId, detail: q.slice(0, 60), ip: clientIp(req) }).catch(() => {})
      return json(res, 200, { ...result, kbId, tookMs: 0 })
    }

    // ---------- 组件市场 ----------
    if (req.method === 'GET' && path === '/api/components') {
      const me = currentUser(req)
      if (!me) return json(res, 401, { error: '请先登录' })
      return json(res, 200, { items: COMPONENT_CATALOG, updatedAt: new Date().toISOString() })
    }

    // ---------- 低代码页面（组件工厂） ----------
    if (req.method === 'GET' && path === '/api/pages') {
      const me = currentUser(req)
      if (!me) return json(res, 401, { error: '请先登录' })
      if (!useDb) return json(res, 200, { items: [] })
      return json(res, 200, { items: await listPages() })
    }

    const pageGet = path.match(/^\/api\/pages\/([^/]+)$/)
    if (req.method === 'GET' && pageGet) {
      const me = currentUser(req)
      if (!me) return json(res, 401, { error: '请先登录' })
      if (!useDb) return json(res, 404, { error: '页面不存在' })
      const page = await getPage(pageGet[1])
      if (!page) return json(res, 404, { error: '页面不存在' })
      return json(res, 200, { item: page })
    }

    if (req.method === 'POST' && path === '/api/pages') {
      const me = currentUser(req)
      if (!me || !can(me.role, 'page:write')) return json(res, 403, { error: '无页面创建权限' })
      const body = await readBody(req)
      if (!body.name || !body.schema) return json(res, 400, { error: '缺少 name/schema' })
      const id = 'p' + Date.now().toString(36)
      await createPage({ id, name: String(body.name).slice(0, 64), schema: body.schema, createdBy: me.username })
      await insertAudit({ actor: me.username, role: me.role, action: 'page:create', target: id, detail: String(body.name), ip: clientIp(req) })
      return json(res, 201, { item: { id, name: body.name, schema: body.schema } })
    }

    if (req.method === 'PUT' && pageGet) {
      const me = currentUser(req)
      if (!me || !can(me.role, 'page:write')) return json(res, 403, { error: '无页面编辑权限' })
      const body = await readBody(req)
      if (!body.schema) return json(res, 400, { error: '缺少 schema' })
      await updatePageSchema(pageGet[1], body.schema)
      await insertAudit({ actor: me.username, role: me.role, action: 'page:update', target: pageGet[1], detail: '', ip: clientIp(req) })
      return json(res, 200, { ok: true })
    }

    if (req.method === 'GET' && path === '/api/warnings') {
      const list = warnings()
      return json(res, 200, {
        items: list,
        summary: { P1: list.filter((w) => w.level === 'P1').length,
                   P2: list.filter((w) => w.level === 'P2').length,
                   P3: list.filter((w) => w.level === 'P3').length },
      })
    }

    json(res, 404, { error: 'Not Found' })
  } catch (err) {
    json(res, 500, { error: String(err) })
  }
})

const wss = new WebSocketServer({ server, path: '/ws' })
function broadcast(msg) {
  const text = JSON.stringify(msg)
  for (const client of wss.clients) if (client.readyState === 1) client.send(text)
}

const HOST = process.env.HOST || '127.0.0.1'
server.listen(PORT, HOST, () => {
  console.log(`vocational-course server: http://${HOST}:${PORT}  ws://${HOST}:${PORT}/ws`)
})

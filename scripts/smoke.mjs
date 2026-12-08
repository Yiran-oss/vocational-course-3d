/**
 * 端到端冒烟：不用任何测试框架，一条命令验证核心链路。
 *
 *   node scripts/smoke.mjs          # 需要 server 依赖已安装（server/ 下 npm i）
 *
 * 覆盖：登录 → 冲突 409 → 提交待审 → 撤回(本人/他人) → 审批 → 重复审批 409
 *      → 驳回后同槽位重排 → WebSocket 实时广播
 */
import { spawn } from 'node:child_process'
import { setTimeout as sleep } from 'node:timers/promises'
import { createRequire } from 'node:module'
import path from 'node:path'

const PORT = Number(process.env.PORT || 9399)
const BASE = `http://127.0.0.1:${PORT}`
const ROOT = path.resolve(import.meta.dirname, '..')
// Node 20 没有全局 WebSocket（22+ 才有），回退到 server 依赖里的 ws
const require = createRequire(path.join(ROOT, 'server/package.json'))
const WsClient = globalThis.WebSocket ?? require('ws')
let pass = 0
const fails = []

function check(name, ok, detail = '') {
  if (ok) { pass++; console.log(`✅ ${name}`) }
  else { fails.push(name); console.log(`❌ ${name} ${detail}`) }
}

async function call(pathname, { method = 'GET', token, body } = {}) {
  const res = await fetch(BASE + pathname, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { 'x-token': token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  let json = {}
  try { json = await res.json() } catch { /* 空响应 */ }
  return { status: res.status, json }
}

async function login(username, password) {
  const r = await call('/api/auth/login', { method: 'POST', body: { username, password } })
  return r.json.token
}

async function waitReady() {
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(BASE + '/api/meta'); if (r.ok) return } catch { /* 还没起来 */ }
    await sleep(100)
  }
  throw new Error('server 未能启动')
}

const child = spawn(process.execPath, [path.join(ROOT, 'server/src/server.js'), String(PORT)], {
  stdio: ['ignore', 'ignore', 'pipe'],
})
child.stderr.on('data', (d) => process.stderr.write(`[server] ${d}`))

const cleanup = () => { try { child.kill('SIGTERM') } catch { /* ignore */ } }

try {
  await waitReady()
  const admin = await login('admin', 'admin123')
  const teacher = await login('teacher', 'teacher123')
  check('登录 admin/teacher', Boolean(admin && teacher))

  // 1) 冲突一次返回全部原因
  const clash = await call('/api/schedule', {
    method: 'POST', token: admin,
    body: { courseId: 'k1', classId: 'c1', teacherId: 't1', roomId: 'r1', slot: { week: 1, day: 1, period: 1 } },
  })
  check('冲突返回 409', clash.status === 409, `got ${clash.status}`)
  check('冲突含 3 条原因', (clash.json.issues || []).length >= 3, JSON.stringify(clash.json.issues || []))

  // 2) 教师提交 → pending
  const slotA = { week: 1, day: 5, period: 5 }
  const created = await call('/api/schedule', {
    method: 'POST', token: teacher,
    body: { courseId: 'k5', classId: 'c1', teacherId: 't1', roomId: 'r3', slot: slotA },
  })
  const mine = created.json.item
  check('教师提交进入 pending', created.status === 201 && mine?.status === 'pending', JSON.stringify(created.json).slice(0, 120))

  // 3) 撤回：本人可撤，他人不可撤
  const delOther = await call('/api/schedule/s1', { method: 'DELETE', token: teacher })
  check('教师不能撤回他人排课(403)', delOther.status === 403, `got ${delOther.status}`)
  const delMine = await call(`/api/schedule/${mine.id}`, { method: 'DELETE', token: teacher })
  check('教师可撤回自己的排课', delMine.status === 200, `got ${delMine.status}`)

  // 4) 审批：通过 → 重复通过 409
  const created2 = await call('/api/schedule', {
    method: 'POST', token: teacher,
    body: { courseId: 'k5', classId: 'c1', teacherId: 't1', roomId: 'r3', slot: slotA },
  })
  const pending2 = created2.json.item
  const approve = await call(`/api/schedule/${pending2.id}/approve`, { method: 'POST', token: admin, body: {} })
  check('审批通过', approve.status === 200 && approve.json.item?.status === 'approved', `got ${approve.status}`)
  const again = await call(`/api/schedule/${pending2.id}/approve`, { method: 'POST', token: admin, body: {} })
  check('重复审批 409', again.status === 409, `got ${again.status}`)

  // 5) 驳回后，原槽位可重排（回归：rejected 不占用资源）
  const pending3 = (await call('/api/schedule', {
    method: 'POST', token: teacher,
    body: { courseId: 'k5', classId: 'c1', teacherId: 't1', roomId: 'r3', slot: { week: 1, day: 5, period: 6 } },
  })).json.item
  await call(`/api/schedule/${pending3.id}/reject`, { method: 'POST', token: admin, body: { comment: '测试驳回' } })
  const retry = await call('/api/schedule', {
    method: 'POST', token: teacher,
    body: { courseId: 'k5', classId: 'c1', teacherId: 't1', roomId: 'r3', slot: { week: 1, day: 5, period: 6 } },
  })
  check('驳回后可在原槽位重排', retry.status === 201, `got ${retry.status} ${JSON.stringify(retry.json).slice(0, 160)}`)

  // 6) WebSocket 实时广播
  const wsUrl = `ws://127.0.0.1:${PORT}/ws`
  const ws = new WsClient(wsUrl)
  const got = await new Promise((resolve) => {
    const t = setTimeout(() => resolve(null), 2500)
    ws.onmessage = (e) => { clearTimeout(t); resolve(e.data) }
    ws.onopen = () => {
      call('/api/schedule', {
        method: 'POST', token: admin,
        body: { courseId: 'k3', classId: 'c2', teacherId: 't4', roomId: 'r2', slot: { week: 1, day: 5, period: 4 } },
      }).catch(() => {})
    }
  })
  check('WebSocket 收到排课广播', typeof got === 'string' && got.includes('schedule:add'), String(got).slice(0, 80))
  ws.close()
} catch (err) {
  fails.push('运行异常: ' + err.message)
  console.error(err)
} finally {
  cleanup()
}

console.log(`\n${pass} 通过 / ${fails.length} 失败`)
if (fails.length) { console.log('失败项：\n- ' + fails.join('\n- ')); process.exit(1) }

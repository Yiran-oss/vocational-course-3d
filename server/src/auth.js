import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

/** 生成密码哈希：salt:hash（scrypt） */
export function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  const hash = scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${hash}`
}

/** 校验密码，防时序攻击 */
export function verifyPassword(password, stored) {
  const [salt, hash] = String(stored).split(':')
  if (!salt || !hash) return false
  const candidate = scryptSync(password, salt, 64)
  const expected = Buffer.from(hash, 'hex')
  return candidate.length === expected.length && timingSafeEqual(candidate, expected)
}

/** 内存会话表：token -> { username, role, at } */
const sessions = new Map()
const TTL = 8 * 3600_000 // 8 小时

export function issueToken(user) {
  const token = randomBytes(24).toString('hex')
  sessions.set(token, { username: user.username, role: user.role, at: Date.now() })
  return token
}

export function readSession(token) {
  if (!token) return null
  const s = sessions.get(token)
  if (!s) return null
  if (Date.now() - s.at > TTL) { sessions.delete(token); return null }
  return s
}

export function revokeToken(token) { sessions.delete(token) }

export const ROLE = { admin: 'admin', teacher: 'teacher', student: 'student' }

/** 各角色可写的接口前缀（资源归属校验在路由层做：教师只能撤回自己提交的排课） */
export function canWrite(role, method, path) {
  if (role === ROLE.admin) return true
  if (role === ROLE.teacher) {
    // 教师：提交排课 + 撤回排课（/api/schedule/:id），不能审批、不能改基础数据
    return (method === 'POST' && path === '/api/schedule') ||
           (method === 'DELETE' && /^\/api\/schedule\/[^/]+$/.test(path)) ||
           (method === 'POST' && path === '/api/training/score')
  }
  return false // 学生只读（选课后置时再放开）
}

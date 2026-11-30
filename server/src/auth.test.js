import assert from 'node:assert'
import { hashPassword, verifyPassword, issueToken, readSession, canWrite, ROLE } from './auth.js'

const cases = []
const h = hashPassword('admin123')
cases.push(['密码哈希含盐', h.includes(':'), true])
cases.push(['正确密码通过', verifyPassword('admin123', h), true])
cases.push(['错误密码拒绝', verifyPassword('admin124', h), false])
cases.push(['空密码拒绝', verifyPassword('', h), false])

const token = issueToken({ username: 'admin', role: ROLE.admin })
cases.push(['会话可读', readSession(token)?.username, 'admin'])
cases.push(['伪造 token 不可读', readSession('fake'), null])

cases.push(['admin 可写', canWrite(ROLE.admin, 'POST', '/api/schedule'), true])
cases.push(['teacher 可提排课', canWrite(ROLE.teacher, 'POST', '/api/schedule'), true])
cases.push(['teacher 不可改基础数据', canWrite(ROLE.teacher, 'POST', '/api/meta'), false])
cases.push(['student 不可写', canWrite(ROLE.student, 'POST', '/api/schedule'), false])

let pass = 0
for (const [name, actual, expected] of cases) {
  try { assert.deepStrictEqual(actual, expected); console.log(`✅ ${name}`); pass++ }
  catch { console.log(`❌ ${name}: 期望 ${expected} 实际 ${actual}`) }
}
console.log(`\n${pass}/${cases.length} 通过`)

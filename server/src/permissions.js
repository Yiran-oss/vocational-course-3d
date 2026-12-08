/**
 * RBAC：菜单 / 按钮 / 数据范围。
 * 角色与权限集中在一处，前后端共用同一份定义（前端通过 /api/me/permissions 获取）。
 */
export const ROLE_PERMS = {
  admin: {
    menus: ['/home', '/base', '/task', '/warn', '/approval', '/docs', '/builder', '/app/demo-app', '/audit'],
    buttons: [
      'schedule:add', 'schedule:delete', 'schedule:approve', 'schedule:reject',
      'base:write', 'audit:read', 'training:score', 'page:write',
    ],
    scope: 'all',
  },
  teacher: {
    menus: ['/home', '/base', '/task', '/warn', '/docs', '/builder', '/app/demo-app'],
    buttons: ['schedule:add', 'schedule:delete', 'training:score', 'page:write'],
    scope: 'own',
  },
  student: {
    menus: ['/home', '/base', '/warn', '/docs', '/app/demo-app'],
    buttons: [],
    scope: 'class',
  },
}

export function permsOf(role) {
  return ROLE_PERMS[role] ?? ROLE_PERMS.student
}

export function can(role, action) {
  return permsOf(role).buttons.includes(action)
}

/** 按角色数据范围过滤排课记录 */
export function visibleSchedules(schedules, user) {
  if (!user) return []
  const scope = permsOf(user.role).scope
  if (scope === 'all') return schedules
  if (scope === 'own') {
    return schedules.filter((s) => s.teacherId === user.teacherId || s.submittedBy === user.username)
  }
  return schedules.filter((s) => s.classId === user.classId)
}

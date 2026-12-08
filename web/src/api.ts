export interface User { username: string; role: 'admin' | 'teacher' | 'student'; name: string }
export interface Slot { week: number; day: number; period: number }
export type ScheduleStatus = 'pending' | 'approved' | 'rejected'
export interface Schedule {
  id: string; courseId: string; classId: string; teacherId: string; roomId: string; slot: Slot
  status: ScheduleStatus; submittedBy?: string; submittedAt?: string
  reviewedBy?: string | null; reviewedAt?: string | null; comment?: string
}
export interface Meta {
  teachers: { id: string; name: string }[]
  classes: { id: string; name: string; size: number }[]
  courses: { id: string; name: string; roomType: string }[]
  rooms: { id: string; name: string; capacity: number }[]
  schedules: Schedule[]
  students?: { username: string; name: string }[]
  stats: { rooms: { roomId: string; name: string; used: number; rate: number }[]; totals: { schedules: number } }
}

export interface Permissions {
  role: string
  menus: string[]
  buttons: string[]
  scope: 'all' | 'own' | 'class'
}

export interface AuditItem {
  actor: string
  role: string
  action: string
  target?: string
  detail?: string
  ip?: string
  at: string
}

export interface TrainingCriterion { name: string; score: number }

export interface TrainingTask {
  id: string; roomId: string; partId: string; title: string
  criteria: TrainingCriterion[]; maxScore: number
}

export interface TrainingScore {
  id?: number; taskId: string; studentId: string; score: number
  comment?: string; gradedBy: string; at?: string
}

export interface PageComponent { id: string; type: string; props: Record<string, unknown> }
export interface PageSchema { components: PageComponent[] }

export interface Warning {
  level: 'P1' | 'P2' | 'P3'
  rule: string
  message: string
  target: { scheduleId?: string; roomId?: string; teacherId?: string; courseId?: string; label?: string }
}

const BASE = '/vapi'

export const token = {
  get: () => localStorage.getItem('vc-token') || '',
  set: (t: string) => localStorage.setItem('vc-token', t),
  clear: () => localStorage.removeItem('vc-token'),
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(BASE + path, {
    ...init,
    headers: {
      'content-type': 'application/json',
      ...(token.get() ? { 'x-token': token.get() } : {}),
      ...(init.headers || {}),
    },
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err = new Error(body.error || `HTTP ${res.status}`) as Error & { issues?: unknown }
    err.issues = body.issues
    throw err
  }
  return body as T
}

export const api = {
  login: (username: string, password: string) =>
    request<{ token: string; user: User }>('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
  me: () => request<{ user: User }>('/auth/me'),
  logout: () => request('/auth/logout', { method: 'POST' }),
  meta: () => request<Meta>('/meta'),
  permissions: () => request<Permissions>('/me/permissions'),
  audit: (limit = 100) => request<{ items: AuditItem[] }>(`/audit?limit=${limit}`),
  tasks: (q: { roomId?: string; partId?: string }) => {
    const qs = new URLSearchParams(Object.entries(q).filter(([, v]) => v) as string[][]).toString()
    return request<{ items: TrainingTask[] }>(`/training/tasks?${qs}`)
  },
  scores: (taskId: string) => request<{ items: TrainingScore[] }>(`/training/scores?taskId=${taskId}`),
  score: (payload: { taskId: string; studentId: string; score: number; comment?: string }) =>
    request<{ item: TrainingScore }>('/training/score', { method: 'POST', body: JSON.stringify(payload) }),

  components: () =>
    request<{ items: { type: string; title: string; version: string; status: string; group: string; desc: string; fields: unknown[]; defaults: Record<string, unknown> }[] }>('/components'),
  kbAsk: (payload: { kbId: string; q: string }) =>
    request<{ mode: string; answer: string; sources: { id: string; title: string; score: number }[] }>('/kb/ask', {
      method: 'POST', body: JSON.stringify(payload),
    }),
  pages: () => request<{ items: { id: string; name: string; updatedAt: string }[] }>('/pages'),
  page: (id: string) => request<{ item: { id: string; name: string; schema: PageSchema } }>(`/pages/${id}`),
  createPage: (name: string, schema: PageSchema) =>
    request<{ item: { id: string } }>('/pages', { method: 'POST', body: JSON.stringify({ name, schema }) }),
  savePage: (id: string, schema: PageSchema) =>
    request<{ ok: boolean }>(`/pages/${id}`, { method: 'PUT', body: JSON.stringify({ schema }) }),
  warnings: () => request<{ items: Warning[]; summary: Record<string, number> }>('/warnings'),
  addSchedule: (payload: { courseId: string; classId: string; teacherId: string; roomId: string; slot: Slot }) =>
    request<{ item: Schedule }>('/schedule', { method: 'POST', body: JSON.stringify(payload) }),
  removeSchedule: (id: string) => request(`/schedule/${id}`, { method: 'DELETE' }),
  approveSchedule: (id: string, comment = '') =>
    request(`/schedule/${id}/approve`, { method: 'POST', body: JSON.stringify({ comment }) }),
  rejectSchedule: (id: string, comment = '') =>
    request(`/schedule/${id}/reject`, { method: 'POST', body: JSON.stringify({ comment }) }),
}

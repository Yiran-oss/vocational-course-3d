import { reactive } from 'vue'
import type { Meta, User, Permissions } from './api'
import { api, token } from './api'

export const store = reactive({
  user: null as User | null,
  meta: null as Meta | null,
  perms: null as Permissions | null,
  loading: false,
})

/** 按钮级权限判断；未加载时一律 false（默认拒绝） */
export function can(button: string): boolean {
  return Boolean(store.perms?.buttons.includes(button))
}

export async function refreshPerms() {
  try { store.perms = await api.permissions() } catch { store.perms = null }
}

export async function bootstrap() {
  if (!token.get()) return
  try {
    const { user } = await api.me()
    store.user = user
    await Promise.all([refreshMeta(), refreshPerms()])
  } catch {
    token.clear()
    store.user = null
  }
}

export async function login(username: string, password: string) {
  const { token: t, user } = await api.login(username, password)
  token.set(t)
  store.user = user
  await Promise.all([refreshMeta(), refreshPerms()])
}

export async function logout() {
  await api.logout().catch(() => {})
  token.clear()
  store.user = null
  store.meta = null
  store.perms = null
}

export async function refreshMeta() {
  store.loading = true
  try { store.meta = await api.meta() } finally { store.loading = false }
}

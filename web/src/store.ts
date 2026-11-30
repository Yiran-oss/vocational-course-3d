import { reactive } from 'vue'
import type { Meta, User } from './api'
import { api, token } from './api'

export const store = reactive({
  user: null as User | null,
  meta: null as Meta | null,
  loading: false,
})

export async function bootstrap() {
  if (!token.get()) return
  try {
    const { user } = await api.me()
    store.user = user
    await refreshMeta()
  } catch {
    token.clear()
    store.user = null
  }
}

export async function login(username: string, password: string) {
  const { token: t, user } = await api.login(username, password)
  token.set(t)
  store.user = user
  await refreshMeta()
}

export async function logout() {
  await api.logout().catch(() => {})
  token.clear()
  store.user = null
  store.meta = null
}

export async function refreshMeta() {
  store.loading = true
  try { store.meta = await api.meta() } finally { store.loading = false }
}

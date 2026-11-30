<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { login } from '../store'

const router = useRouter()
const username = ref('admin')
const password = ref('admin123')
const error = ref('')
const busy = ref(false)

async function submit() {
  error.value = ''
  busy.value = true
  try {
    await login(username.value.trim(), password.value)
    router.push('/home')
  } catch (e) {
    error.value = e instanceof Error ? e.message : '登录失败'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="login">
    <form class="card" @submit.prevent="submit">
      <h1>选课排课系统</h1>
      <p class="sub">双高职教 · 教务管理平台</p>
      <label>账号<input v-model="username" autocomplete="username" /></label>
      <label>密码<input v-model="password" type="password" autocomplete="current-password" /></label>
      <p v-if="error" class="err">{{ error }}</p>
      <button type="submit" :disabled="busy">{{ busy ? '登录中…' : '登录' }}</button>
      <p class="hint">admin / admin123 · teacher / teacher123 · student / student123</p>
    </form>
  </div>
</template>

<style scoped>
.login { min-height: 100vh; display: grid; place-items: center;
  background: radial-gradient(ellipse at 50% 0%, #0d3350, #05112a 60%); }
.card { width: 340px; padding: 28px; background: var(--panel);
  border: 2px solid var(--line); }
h1 { margin: 0; font-size: 22px; color: var(--title); letter-spacing: 2px; }
.sub { margin: 6px 0 22px; font-size: 12px; opacity: .8; }
label { display: block; margin-bottom: 14px; font-size: 13px; }
input { display: block; width: 100%; margin-top: 6px; padding: 8px 10px;
  background: var(--card); border: 1px solid var(--line); color: var(--text-strong); outline: none; }
input:focus { border-color: var(--teal); }
button { width: 100%; padding: 10px; background: var(--teal); color: #05112a;
  border: 0; font-weight: 600; letter-spacing: 2px; }
button:disabled { opacity: .6; }
.err { color: #ff9b9b; font-size: 12px; margin: 0 0 10px; }
.hint { margin: 16px 0 0; font-size: 11px; opacity: .55; line-height: 1.6; }
</style>

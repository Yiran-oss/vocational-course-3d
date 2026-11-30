<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { login } from '../store'

const router = useRouter()
const username = ref('admin')
const password = ref('admin123')
const busy = ref(false)

async function submit() {
  busy.value = true
  try {
    await login(username.value.trim(), password.value)
    router.push('/home')
  } catch (e) {
    ElMessage.error(e instanceof Error ? e.message : '登录失败')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="login">
    <el-card class="card" shadow="always">
      <h1>选课排课系统</h1>
      <p class="sub">双高职教 · 教务管理平台</p>
      <el-form label-position="top" @submit.prevent>
        <el-form-item label="账号">
          <el-input v-model="username" autocomplete="username" />
        </el-form-item>
        <el-form-item label="密码">
          <el-input v-model="password" type="password" show-password
            autocomplete="current-password" @keyup.enter="submit" />
        </el-form-item>
        <el-button type="primary" class="btn" :loading="busy" @click="submit">登录</el-button>
      </el-form>
      <p class="hint">admin / admin123 · teacher / teacher123 · student / student123</p>
    </el-card>
  </div>
</template>

<style scoped>
.login { min-height: 100vh; display: grid; place-items: center;
  background: radial-gradient(ellipse at 50% 0%, #0d3350, #05112a 60%); }
.card { width: 360px; border: 2px solid var(--line); }
h1 { margin: 0; font-size: 20px; color: var(--title); letter-spacing: 2px; }
.sub { margin: 6px 0 18px; font-size: 12px; opacity: .75; }
.btn { width: 100%; letter-spacing: 2px; }
.hint { margin: 16px 0 0; font-size: 11px; opacity: .55; line-height: 1.6; }
</style>

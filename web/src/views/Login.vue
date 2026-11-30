<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { User, Lock } from '@element-plus/icons-vue'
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
    <section class="hero">
      <div class="hero-inner">
        <span class="tag">双高职教 · 教务管理</span>
        <h1>选课排课<br />一站式管理</h1>
        <p>排课规则自动校验 · 学生选课实时生效 · 实训楼 3D 可视化</p>
        <ul>
          <li><i />6 条排课冲突规则，冲突可定位可解释</li>
          <li><i />审批状态机 + 角色权限</li>
          <li><i />Three.js 实训楼与设备分解视图</li>
        </ul>
      </div>
    </section>

    <section class="form-side">
      <div class="form-box">
        <h2>登录</h2>
        <p class="sub">使用教务账号进入系统</p>
        <el-form label-position="top" @submit.prevent>
          <el-form-item label="账号">
            <el-input v-model="username" size="large" :prefix-icon="User" placeholder="请输入账号" />
          </el-form-item>
          <el-form-item label="密码">
            <el-input v-model="password" size="large" type="password" show-password
              :prefix-icon="Lock" placeholder="请输入密码" @keyup.enter="submit" />
          </el-form-item>
          <el-button type="primary" size="large" class="btn" :loading="busy" @click="submit">登 录</el-button>
        </el-form>
        <div class="accounts">
          <span>演示账号</span>
          <code>admin / admin123</code>
          <code>teacher / teacher123</code>
          <code>student / student123</code>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.login { display: grid; grid-template-columns: 1.1fr 1fr; height: 100vh; }

.hero { position: relative; overflow: hidden; display: flex; align-items: center; padding: 0 8vw;
  background: radial-gradient(ellipse at 20% 20%, #1d2a3f, #11151c 70%); }
.hero::after { content: ''; position: absolute; inset: 0;
  background-image: linear-gradient(rgba(64,158,255,.06) 1px, transparent 1px),
    linear-gradient(90deg, rgba(64,158,255,.06) 1px, transparent 1px);
  background-size: 40px 40px; }
.hero-inner { position: relative; z-index: 1; max-width: 460px; }
.tag { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 11px;
  color: #a0cfff; background: rgba(64,158,255,.12); border: 1px solid rgba(64,158,255,.3); }
.hero h1 { margin: 18px 0 14px; font-size: 40px; line-height: 1.25; color: #eaf4fb; font-weight: 600; letter-spacing: -.5px; }
.hero p { margin: 0 0 22px; color: #8fa8bf; font-size: 14px; }
.hero ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
.hero li { display: flex; align-items: center; gap: 8px; color: #9fb4c9; font-size: 13px; }
.hero li i { width: 6px; height: 6px; border-radius: 50%; background: #409eff; }

.form-side { display: grid; place-items: center; background: #fff; }
.form-box { width: 340px; }
h2 { margin: 0; font-size: 24px; font-weight: 600; }
.sub { margin: 6px 0 24px; font-size: 13px; color: var(--text-3); }
.btn { width: 100%; margin-top: 6px; letter-spacing: 4px; }
.accounts { margin-top: 22px; padding-top: 16px; border-top: 1px solid var(--border-soft);
  display: flex; flex-direction: column; gap: 6px; font-size: 12px; color: var(--text-3); }
.accounts code { font-family: ui-monospace, Menlo, monospace; color: var(--text-2); }
</style>

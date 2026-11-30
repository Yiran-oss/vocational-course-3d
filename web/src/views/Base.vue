<script setup lang="ts">
import { computed } from 'vue'
import { store } from '../store'

const m = computed(() => store.meta)
</script>

<template>
  <div class="base">
    <h2>基础数据</h2>
    <div class="grid">
      <section class="panel">
        <h3>教师 {{ m?.teachers.length }}</h3>
        <table><tr v-for="t in m?.teachers" :key="t.id"><td>{{ t.name }}</td><td class="dim">{{ t.id }}</td></tr></table>
      </section>
      <section class="panel">
        <h3>班级 {{ m?.classes.length }}</h3>
        <table><tr v-for="c in m?.classes" :key="c.id"><td>{{ c.name }}</td><td class="dim">{{ c.size }} 人</td></tr></table>
      </section>
      <section class="panel">
        <h3>课程 {{ m?.courses.length }}</h3>
        <table><tr v-for="k in m?.courses" :key="k.id"><td>{{ k.name }}</td><td class="dim">{{ k.roomType }}</td></tr></table>
      </section>
      <section class="panel">
        <h3>教室 {{ m?.rooms.length }}</h3>
        <table><tr v-for="r in m?.rooms" :key="r.id"><td>{{ r.name }}</td><td class="dim">{{ r.capacity }} 座</td></tr></table>
      </section>
    </div>
  </div>
</template>

<style scoped>
h2 { margin: 0 0 14px; font-size: 16px; color: var(--title); }
.grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; }
.panel { background: var(--panel); border: 2px solid var(--line); padding: 12px 14px; }
.panel h3 { margin: 0 0 10px; font-size: 13px; color: var(--cyan); font-weight: 500; }
table { width: 100%; border-collapse: collapse; font-size: 12px; }
td { padding: 5px 4px; border-bottom: 1px dashed rgba(81,169,201,.16); }
.dim { opacity: .6; text-align: right; }
</style>

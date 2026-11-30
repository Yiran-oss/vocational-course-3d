<script setup lang="ts">
import { onMounted } from 'vue'
import { bootstrap } from './store'

onMounted(bootstrap)
</script>

<template>
  <router-view />
</template>

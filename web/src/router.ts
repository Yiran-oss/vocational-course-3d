import { createRouter, createWebHistory } from 'vue-router'
import { store } from './store'
import Login from './views/Login.vue'
import MainLayout from './views/MainLayout.vue'

const router = createRouter({
  history: createWebHistory('/v/'),
  routes: [
    { path: '/login', component: Login },
    {
      path: '/',
      component: MainLayout,
      children: [
        { path: '', redirect: '/home' },
        { path: 'home', component: () => import('./views/Home.vue') },
        { path: 'base', component: () => import('./views/Base.vue') },
        { path: 'task', component: () => import('./views/Task.vue') },
        { path: 'warn', component: () => import('./views/Warn.vue') },
        { path: 'approval', component: () => import('./views/Approval.vue') },
        { path: 'docs', component: () => import('./views/Docs.vue') },
        { path: 'audit', component: () => import('./views/Audit.vue') },
        { path: 'builder', component: () => import('./views/Builder.vue') },
        { path: 'app/:id', component: () => import('./views/AppPage.vue') },
      ],
    },
  ],
})

router.beforeEach((to) => {
  if (to.path !== '/login' && !store.user) return '/login'
  if (to.path === '/login' && store.user) return '/home'
})

export default router

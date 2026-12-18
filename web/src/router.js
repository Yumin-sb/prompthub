import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from './stores/auth.js';

const routes = [
  { path: '/', name: 'square', component: () => import('./pages/Square.vue'), meta: { title: '提示词广场' } },
  { path: '/login', name: 'login', component: () => import('./pages/Login.vue'), meta: { title: '登录 / 注册' } },
  { path: '/prompt/:id', name: 'detail', component: () => import('./pages/Detail.vue'), meta: { title: '提示词详情' } },
  { path: '/editor', name: 'editor', component: () => import('./pages/Editor.vue'), meta: { title: '创建提示词', requiresAuth: true } },
  { path: '/editor/:id', name: 'editor-edit', component: () => import('./pages/Editor.vue'), meta: { title: '编辑提示词', requiresAuth: true } },
  { path: '/mine', name: 'mine', component: () => import('./pages/Mine.vue'), meta: { title: '我的', requiresAuth: true } },
  { path: '/admin', name: 'admin', component: () => import('./pages/Admin.vue'), meta: { title: '管理后台', requiresAuth: true, requiresAdmin: true } },
  { path: '/:pathMatch(.*)*', redirect: '/' },
];

const router = createRouter({ history: createWebHistory(), routes });

router.beforeEach((to) => {
  const auth = useAuthStore();
  if (to.meta.requiresAuth && !auth.isLoggedIn) return { name: 'login', query: { redirect: to.fullPath } };
  if (to.meta.requiresAdmin && !auth.isAdmin) return { name: 'square' };
});

router.afterEach((to) => {
  document.title = `${to.meta.title || 'PromptHub'} · PromptHub`;
});

export default router;

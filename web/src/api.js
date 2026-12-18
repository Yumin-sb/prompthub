import axios from 'axios';
import { useAuthStore } from './stores/auth.js';
import router from './router.js';

/** 统一封装的 axios 实例：自动带 token、统一错误提示、401 自动跳登录 */
export const http = axios.create({ baseURL: '/api', timeout: 15000 });

http.interceptors.request.use((cfg) => {
  const auth = useAuthStore();
  if (auth.token) cfg.headers.Authorization = `Bearer ${auth.token}`;
  return cfg;
});

http.interceptors.response.use(
  (res) => res.data,
  (err) => {
    const status = err.response?.status;
    const message = err.response?.data?.message || '网络异常，请稍后再试';
    if (status === 401) {
      const auth = useAuthStore();
      auth.logout();
      if (router.currentRoute.value.meta.requiresAuth) router.push('/login');
    }
    return Promise.reject(new Error(message));
  }
);

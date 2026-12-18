<script setup>
import { ref, provide } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from './stores/auth.js';

const router = useRouter();
const auth = useAuthStore();
const toast = ref({ show: false, text: '', err: false });
let timer = null;

// 全局消息提示：任何组件 inject('notify') 即可使用
provide('notify', (text, err = false) => {
  toast.value = { show: true, text, err };
  clearTimeout(timer);
  timer = setTimeout(() => (toast.value.show = false), 2400);
});

function logout() {
  auth.logout();
  router.push('/');
}
</script>

<template>
  <nav class="nav">
    <div class="nav-inner">
      <router-link to="/" class="logo">💡 PromptHub</router-link>
      <div class="nav-links">
        <router-link to="/">广场</router-link>
        <router-link v-if="auth.isLoggedIn" to="/mine">我的</router-link>
        <router-link v-if="auth.isAdmin" to="/admin">管理</router-link>
      </div>
      <div class="nav-user">
        <template v-if="auth.isLoggedIn">
          <router-link to="/editor" class="btn btn-primary btn-sm">+ 创建</router-link>
          <span class="avatar" :title="auth.user.nickname">{{ auth.user.nickname.slice(0, 1) }}</span>
          <span class="hide-sm">{{ auth.user.nickname }}</span>
          <button class="btn btn-sm hide-sm" @click="logout">退出</button>
        </template>
        <router-link v-else to="/login" class="btn btn-primary btn-sm">登录 / 注册</router-link>
      </div>
    </div>
  </nav>

  <router-view />

  <div v-if="toast.show" class="toast" :class="{ err: toast.err }">{{ toast.text }}</div>
</template>

<script setup>
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { http } from '../api.js';
import { useAuthStore } from '../stores/auth.js';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const notify = () => {};

const mode = ref('login'); // login | register
const loading = ref(false);
const errMsg = ref('');

// 登录表单
const loginForm = ref({ account: '', password: '' });
// 注册表单
const regForm = ref({ username: '', email: '', password: '', nickname: '' });

async function submit() {
  errMsg.value = '';
  loading.value = true;
  try {
    const res =
      mode.value === 'login'
        ? await http.post('/auth/login', loginForm.value)
        : await http.post('/auth/register', regForm.value);
    auth.setSession(res.data);
    router.push(route.query.redirect || '/');
  } catch (e) {
    errMsg.value = e.message;
  } finally {
    loading.value = false;
  }
}

function switchMode(m) {
  mode.value = m;
  errMsg.value = '';
}

function fillDemo(account, password) {
  mode.value = 'login';
  loginForm.value = { account, password };
}
</script>

<template>
  <div class="container" style="max-width: 460px">
    <div class="card">
      <div style="text-align: center; margin-bottom: 20px">
        <h2>💡 PromptHub</h2>
        <p style="color: var(--muted); font-size: 13px; margin-top: 4px">AI 提示词灵感库 —— 收集、分享、管理你的提示词</p>
      </div>

      <div style="display: flex; gap: 8px; margin-bottom: 18px">
        <button class="btn" :class="{ 'btn-primary': mode === 'login' }" style="flex: 1" @click="switchMode('login')">登录</button>
        <button class="btn" :class="{ 'btn-primary': mode === 'register' }" style="flex: 1" @click="switchMode('register')">注册</button>
      </div>

      <p v-if="errMsg" style="color: var(--danger); font-size: 13px; margin-bottom: 12px">{{ errMsg }}</p>

      <!-- 登录 -->
      <form v-if="mode === 'login'" @submit.prevent="submit">
        <div class="field">
          <label>账号（用户名或邮箱）</label>
          <input v-model.trim="loginForm.account" placeholder="demo" required />
        </div>
        <div class="field">
          <label>密码</label>
          <input v-model="loginForm.password" type="password" placeholder="••••••" required />
        </div>
        <button class="btn btn-primary" style="width: 100%" :disabled="loading" type="submit">
          {{ loading ? '登录中…' : '登 录' }}
        </button>
        <div style="margin-top: 14px; font-size: 13px; color: var(--muted); text-align: center">
          测试账号：
          <a href="#" style="color: var(--primary)" @click.prevent="fillDemo('demo', 'demo123456')">demo / demo123456</a>
          <span class="hide-sm"> · </span>
          <a href="#" style="color: var(--primary)" @click.prevent="fillDemo('admin', 'admin123456')">admin / admin123456</a>
        </div>
      </form>

      <!-- 注册 -->
      <form v-else @submit.prevent="submit">
        <div class="field">
          <label>用户名（2-20 位中文/字母/数字/下划线）</label>
          <input v-model.trim="regForm.username" placeholder="例如：小张同学" required />
        </div>
        <div class="field">
          <label>昵称（可选）</label>
          <input v-model.trim="regForm.nickname" placeholder="不填默认同用户名" />
        </div>
        <div class="field">
          <label>邮箱</label>
          <input v-model.trim="regForm.email" type="email" placeholder="you@example.com" required />
        </div>
        <div class="field">
          <label>密码（6-64 位）</label>
          <input v-model="regForm.password" type="password" placeholder="至少 6 位" required />
        </div>
        <button class="btn btn-primary" style="width: 100%" :disabled="loading" type="submit">
          {{ loading ? '注册中…' : '注 册' }}
        </button>
      </form>
    </div>
  </div>
</template>

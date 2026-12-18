<script setup>
import { ref, inject, onMounted } from 'vue';
import { http } from '../api.js';

const notify = inject('notify');
const tab = ref('overview'); // overview | prompts | users
const stats = ref(null);
const pItems = ref([]);
const pTotalPages = ref(1);
const pPage = ref(1);
const pKeyword = ref('');
const uItems = ref([]);
const uTotalPages = ref(1);
const uPage = ref(1);
const uKeyword = ref('');
const loading = ref(false);

async function loadOverview() {
  stats.value = (await http.get('/admin/stats')).data;
}
async function loadPrompts() {
  loading.value = true;
  try {
    const res = await http.get('/admin/prompts', {
      params: { page: pPage.value, pageSize: 10, keyword: pKeyword.value },
    });
    pItems.value = res.data.items;
    pTotalPages.value = res.data.totalPages;
  } finally {
    loading.value = false;
  }
}
async function loadUsers() {
  loading.value = true;
  try {
    const res = await http.get('/admin/users', {
      params: { page: uPage.value, pageSize: 10, keyword: uKeyword.value },
    });
    uItems.value = res.data.items;
    uTotalPages.value = res.data.totalPages;
  } finally {
    loading.value = false;
  }
}

function switchTab(t) {
  tab.value = t;
  if (t === 'overview') loadOverview();
  else if (t === 'prompts') loadPrompts();
  else loadUsers();
}

async function toggleStatus(row) {
  const status = row.status === 'published' ? 'hidden' : 'published';
  const res = await http.patch(`/admin/prompts/${row.id}/status`, { status });
  notify(res.message);
  loadPrompts();
  loadOverview();
}
async function removePrompt(row) {
  if (!confirm(`确定删除提示词「${row.title}」吗？`)) return;
  await http.delete(`/admin/prompts/${row.id}`);
  notify('已删除');
  loadPrompts();
}
async function toggleUser(row) {
  const status = row.status === 1 ? 0 : 1;
  try {
    const res = await http.patch(`/admin/users/${row.id}/status`, { status });
    notify(res.message);
    loadUsers();
  } catch (e) {
    notify(e.message, true);
  }
}

let pTimer = null;
function onPromptSearch() {
  clearTimeout(pTimer);
  pTimer = setTimeout(() => {
    pPage.value = 1;
    loadPrompts();
  }, 350);
}
let uTimer = null;
function onUserSearch() {
  clearTimeout(uTimer);
  uTimer = setTimeout(() => {
    uPage.value = 1;
    loadUsers();
  }, 350);
}

onMounted(loadOverview);
</script>

<template>
  <div class="container">
    <h2 style="margin-bottom: 16px">🛠️ 管理后台</h2>

    <div style="display: flex; gap: 8px; margin-bottom: 18px">
      <button class="btn" :class="{ 'btn-primary': tab === 'overview' }" @click="switchTab('overview')">概览</button>
      <button class="btn" :class="{ 'btn-primary': tab === 'prompts' }" @click="switchTab('prompts')">提示词管理</button>
      <button class="btn" :class="{ 'btn-primary': tab === 'users' }" @click="switchTab('users')">用户管理</button>
    </div>

    <!-- 概览 -->
    <template v-if="tab === 'overview' && stats">
      <div class="stats-row">
        <div class="stat-card"><div class="stat-num">{{ stats.totals.users }}</div><div class="stat-label">注册用户</div></div>
        <div class="stat-card"><div class="stat-num">{{ stats.totals.prompts }}</div><div class="stat-label">提示词总数</div></div>
        <div class="stat-card"><div class="stat-num">{{ stats.totals.public_prompts }}</div><div class="stat-label">公开提示词</div></div>
        <div class="stat-card"><div class="stat-num">{{ stats.totals.hidden_prompts }}</div><div class="stat-label">已下架</div></div>
        <div class="stat-card hide-sm"><div class="stat-num">{{ stats.totals.new_today }}</div><div class="stat-label">今日新增</div></div>
      </div>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px">
        <div class="card">
          <h3 style="margin-bottom: 12px; font-size: 15px">分类分布</h3>
          <div v-for="c in stats.by_category" :key="c.name" style="margin-bottom: 10px">
            <div style="display: flex; justify-content: space-between; font-size: 13px">
              <span>{{ c.name }}</span><span style="color: var(--muted)">{{ c.value }}</span>
            </div>
            <div style="height: 6px; background: var(--border); border-radius: 4px; overflow: hidden">
              <div style="height: 100%; background: var(--primary)" :style="{ width: (c.value / Math.max(...stats.by_category.map((x) => x.value))) * 100 + '%' }" />
            </div>
          </div>
        </div>
        <div class="card">
          <h3 style="margin-bottom: 12px; font-size: 15px">热门 TOP5</h3>
          <div v-for="(t, i) in stats.top_prompts" :key="t.id" style="display: flex; gap: 8px; font-size: 13px; margin-bottom: 10px; align-items: center">
            <span style="font-weight: 700; color: var(--primary)">{{ i + 1 }}</span>
            <router-link :to="`/prompt/${t.id}`" style="flex: 1" class="p-title" title="">{{ t.title }}</router-link>
            <span style="color: var(--muted)">👍{{ t.likes }} 👁{{ t.views }}</span>
          </div>
        </div>
      </div>
    </template>

    <!-- 提示词管理 -->
    <template v-if="tab === 'prompts'">
      <div class="filter-bar">
        <input v-model="pKeyword" type="text" placeholder="🔍 按标题 / 作者搜索" @input="onPromptSearch" />
      </div>
      <div class="card" style="overflow-x: auto">
        <table class="table">
          <thead><tr><th>ID</th><th>标题</th><th>作者</th><th>分类</th><th>可见性</th><th>状态</th><th>数据</th><th>操作</th></tr></thead>
          <tbody>
            <tr v-for="row in pItems" :key="row.id">
              <td>{{ row.id }}</td>
              <td><router-link :to="`/prompt/${row.id}`" style="color: var(--primary)">{{ row.title }}</router-link></td>
              <td>{{ row.author_name }}</td>
              <td>{{ row.category_name }}</td>
              <td><span class="badge badge-pub">{{ row.visibility === 'public' ? '公开' : '私有' }}</span></td>
              <td><span class="badge" :class="row.status === 'published' ? 'badge-ok' : 'badge-off'">{{ row.status === 'published' ? '上架' : '下架' }}</span></td>
              <td>👍{{ row.likes }} 👁{{ row.views }}</td>
              <td style="white-space: nowrap">
                <button class="btn btn-sm" @click="toggleStatus(row)">{{ row.status === 'published' ? '下架' : '上架' }}</button>
                <button class="btn btn-sm btn-danger" style="margin-left: 6px" @click="removePrompt(row)">删除</button>
              </td>
            </tr>
          </tbody>
        </table>
        <div v-if="pTotalPages > 1" class="pager">
          <button class="btn btn-sm" :disabled="pPage <= 1" @click="pPage--; loadPrompts()">上一页</button>
          <span>第 {{ pPage }} 页</span>
          <button class="btn btn-sm" :disabled="pPage >= pTotalPages" @click="pPage++; loadPrompts()">下一页</button>
        </div>
      </div>
    </template>

    <!-- 用户管理 -->
    <template v-if="tab === 'users'">
      <div class="filter-bar">
        <input v-model="uKeyword" type="text" placeholder="🔍 按用户名 / 昵称 / 邮箱搜索" @input="onUserSearch" />
      </div>
      <div class="card" style="overflow-x: auto">
        <table class="table">
          <thead><tr><th>ID</th><th>用户名</th><th>昵称</th><th>邮箱</th><th>角色</th><th>状态</th><th>提示词</th><th>操作</th></tr></thead>
          <tbody>
            <tr v-for="row in uItems" :key="row.id">
              <td>{{ row.id }}</td>
              <td>{{ row.username }}</td>
              <td>{{ row.nickname }}</td>
              <td>{{ row.email }}</td>
              <td><span class="badge" :class="row.role === 'admin' ? 'badge-pub' : ''">{{ row.role === 'admin' ? '管理员' : '用户' }}</span></td>
              <td><span class="badge" :class="row.status === 1 ? 'badge-ok' : 'badge-off'">{{ row.status === 1 ? '正常' : '已停用' }}</span></td>
              <td>{{ row.prompt_count }}</td>
              <td>
                <button class="btn btn-sm" :class="{ 'btn-danger': row.status === 1 }" @click="toggleUser(row)">
                  {{ row.status === 1 ? '停用' : '启用' }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
        <div v-if="uTotalPages > 1" class="pager">
          <button class="btn btn-sm" :disabled="uPage <= 1" @click="uPage--; loadUsers()">上一页</button>
          <span>第 {{ uPage }} 页</span>
          <button class="btn btn-sm" :disabled="uPage >= uTotalPages" @click="uPage++; loadUsers()">下一页</button>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, inject, onMounted } from 'vue';
import { http } from '../api.js';
import { useAuthStore } from '../stores/auth.js';

const auth = useAuthStore();
const notify = inject('notify');

const tab = ref('mine'); // mine | favorites
const items = ref([]);
const total = ref(0);
const totalPages = ref(1);
const page = ref(1);
const loading = ref(false);

async function load() {
  loading.value = true;
  try {
    const res = await http.get('/prompts', {
      params: { scope: tab.value, page: page.value, pageSize: 9 },
    });
    items.value = res.data.items;
    total.value = res.data.total;
    totalPages.value = res.data.totalPages;
  } catch (e) {
    notify(e.message, true);
  } finally {
    loading.value = false;
  }
}

function switchTab(t) {
  tab.value = t;
  page.value = 1;
  load();
}
function goPage(p) {
  if (p < 1 || p > totalPages.value) return;
  page.value = p;
  load();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
async function remove(id) {
  if (!confirm('确定删除这条提示词吗？')) return;
  await http.delete(`/prompts/${id}`);
  notify('已删除');
  load();
}

// 刷新当前登录用户信息（头像昵称等）
onMounted(async () => {
  try {
    const me = await http.get('/auth/me');
    auth.setUser(me.data);
  } catch {}
  load();
});
</script>

<template>
  <div class="container">
    <div class="card" style="display: flex; align-items: center; gap: 14px; margin-bottom: 18px">
      <span class="avatar" style="width: 48px; height: 48px; font-size: 20px">{{ auth.user?.nickname?.slice(0, 1) }}</span>
      <div style="flex: 1">
        <div style="font-weight: 600">{{ auth.user?.nickname }}</div>
        <div style="font-size: 13px; color: var(--muted)">
          @{{ auth.user?.username }} · {{ auth.user?.role === 'admin' ? '管理员' : '普通用户' }}
        </div>
      </div>
      <router-link class="btn btn-primary btn-sm" to="/editor">+ 创建提示词</router-link>
    </div>

    <div style="display: flex; gap: 8px; margin-bottom: 16px">
      <button class="btn" :class="{ 'btn-primary': tab === 'mine' }" @click="switchTab('mine')">我的提示词（{{ total || '' }}）</button>
      <button class="btn" :class="{ 'btn-primary': tab === 'favorites' }" @click="switchTab('favorites')">我的收藏</button>
    </div>

    <div v-if="loading" class="empty">加载中…</div>
    <div v-else-if="items.length === 0" class="empty">
      {{ tab === 'mine' ? '还没有创建过提示词，点右上角「+ 创建提示词」开始吧' : '收藏夹是空的，去广场逛逛吧' }}
    </div>
    <div v-else class="grid">
      <div v-for="p in items" :key="p.id" class="p-card">
        <div style="display: flex; justify-content: space-between; align-items: center">
          <span v-if="p.category" class="cat-chip">{{ p.category.icon }} {{ p.category.name }}</span>
          <span v-if="tab === 'mine'" class="badge" :class="p.visibility === 'public' ? 'badge-pub' : 'badge-off'">
            {{ p.visibility === 'public' ? '公开' : '私有' }}
          </span>
        </div>
        <router-link :to="`/prompt/${p.id}`" class="p-title">{{ p.title }}</router-link>
        <div class="p-desc">{{ p.description || p.content }}</div>
        <div class="p-meta" style="margin-top: auto">
          <span>👁 {{ p.views }}</span><span>👍 {{ p.likes }}</span>
          <span style="margin-left: auto; display: flex; gap: 6px" v-if="tab === 'mine'">
            <router-link class="btn btn-sm" :to="`/editor/${p.id}`">编辑</router-link>
            <button class="btn btn-sm btn-danger" @click="remove(p.id)">删除</button>
          </span>
        </div>
      </div>
    </div>

    <div v-if="totalPages > 1" class="pager">
      <button class="btn btn-sm" :disabled="page <= 1" @click="goPage(page - 1)">上一页</button>
      <span>第 {{ page }} / {{ totalPages }} 页</span>
      <button class="btn btn-sm" :disabled="page >= totalPages" @click="goPage(page + 1)">下一页</button>
    </div>
  </div>
</template>

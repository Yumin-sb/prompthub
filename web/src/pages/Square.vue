<script setup>
import { ref, watch, onMounted } from 'vue';
import { http } from '../api.js';

const stats = ref({ prompts: 0, users: 0, categories: 0, views: 0, likes: 0 });
const categories = ref([]);
const items = ref([]);
const total = ref(0);
const totalPages = ref(1);
const loading = ref(false);

const query = ref({ keyword: '', categoryId: 0, sort: 'latest', page: 1, pageSize: 9 });

async function loadStats() {
  const [s, c] = await Promise.all([http.get('/meta/stats'), http.get('/meta/categories')]);
  stats.value = s.data;
  categories.value = [{ id: 0, name: '全部', icon: '🗂️', count: s.data.prompts }, ...c.data];
}

async function loadList() {
  loading.value = true;
  try {
    const res = await http.get('/prompts', { params: query.value });
    items.value = res.data.items;
    total.value = res.data.total;
    totalPages.value = res.data.totalPages;
  } finally {
    loading.value = false;
  }
}

// 搜索防抖
let timer = null;
watch(
  () => query.value.keyword,
  () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      query.value.page = 1;
      loadList();
    }, 350);
  }
);

function setCategory(id) {
  query.value.categoryId = id;
  query.value.page = 1;
  loadList();
}
function setSort(sort) {
  query.value.sort = sort;
  query.value.page = 1;
  loadList();
}
function goPage(p) {
  if (p < 1 || p > totalPages.value) return;
  query.value.page = p;
  loadList();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

onMounted(() => {
  loadStats();
  loadList();
});
</script>

<template>
  <div class="container">
    <!-- 平台统计 -->
    <div class="stats-row">
      <div class="stat-card"><div class="stat-num">{{ stats.prompts }}</div><div class="stat-label">公开提示词</div></div>
      <div class="stat-card"><div class="stat-num">{{ stats.users }}</div><div class="stat-label">注册用户</div></div>
      <div class="stat-card"><div class="stat-num">{{ stats.categories }}</div><div class="stat-label">分类</div></div>
      <div class="stat-card"><div class="stat-num">{{ stats.views }}</div><div class="stat-label">总浏览</div></div>
      <div class="stat-card hide-sm"><div class="stat-num">{{ stats.likes }}</div><div class="stat-label">总点赞</div></div>
    </div>

    <!-- 分类筛选 -->
    <div class="cat-list">
      <button
        v-for="c in categories" :key="c.id"
        class="cat-item" :class="{ active: query.categoryId === c.id }"
        @click="setCategory(c.id)"
      >
        {{ c.icon }} {{ c.name }} ({{ c.count }})
      </button>
    </div>

    <!-- 搜索 / 排序 -->
    <div class="filter-bar">
      <input v-model.trim="query.keyword" type="text" placeholder="🔍 搜索标题、简介、标签、适用模型…" />
      <select :value="query.sort" @change="setSort($event.target.value)">
        <option value="latest">最新发布</option>
        <option value="hot">最热点赞</option>
        <option value="views">最多浏览</option>
      </select>
    </div>

    <!-- 列表 -->
    <div v-if="loading" class="empty">加载中…</div>
    <div v-else-if="items.length === 0" class="empty">
      😶 没有找到相关提示词<br /><span style="font-size: 13px">换个关键词试试，或者来创建第一个吧</span>
    </div>
    <div v-else class="grid">
      <router-link v-for="p in items" :key="p.id" :to="`/prompt/${p.id}`" class="p-card">
        <div style="display: flex; justify-content: space-between; align-items: center">
          <span v-if="p.category" class="cat-chip">{{ p.category.icon }} {{ p.category.name }}</span>
          <span style="font-size: 12px; color: var(--muted)">{{ p.model }}</span>
        </div>
        <div class="p-title">{{ p.title }}</div>
        <div class="p-desc">{{ p.description || p.content }}</div>
        <div style="display: flex; gap: 6px; flex-wrap: wrap">
          <span v-for="t in p.tags.slice(0, 3)" :key="t" class="tag">#{{ t }}</span>
        </div>
        <div class="p-meta" style="margin-top: auto">
          <span>👤 {{ p.author.nickname }}</span>
          <span>👁 {{ p.views }}</span>
          <span>👍 {{ p.likes }}</span>
          <span style="margin-left: auto">{{ p.created_at.slice(0, 10) }}</span>
        </div>
      </router-link>
    </div>

    <!-- 分页 -->
    <div v-if="totalPages > 1" class="pager">
      <button class="btn btn-sm" :disabled="query.page <= 1" @click="goPage(query.page - 1)">上一页</button>
      <span>第 {{ query.page }} / {{ totalPages }} 页 · 共 {{ total }} 条</span>
      <button class="btn btn-sm" :disabled="query.page >= totalPages" @click="goPage(query.page + 1)">下一页</button>
    </div>
  </div>
</template>

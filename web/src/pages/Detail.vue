<script setup>
import { ref, inject, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { http } from '../api.js';
import { useAuthStore } from '../stores/auth.js';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const notify = inject('notify');

const prompt = ref(null);
const copied = ref(false);
const loading = ref(true);

async function load() {
  loading.value = true;
  try {
    const res = await http.get(`/prompts/${route.params.id}`);
    prompt.value = res.data;
  } catch (e) {
    notify(e.message, true);
  } finally {
    loading.value = false;
  }
}

async function toggleLike() {
  if (!auth.isLoggedIn) return router.push('/login');
  const res = await http.post(`/prompts/${prompt.value.id}/like`);
  prompt.value.liked = res.data.liked;
  prompt.value.likes = res.data.likes;
}

async function toggleFavorite() {
  if (!auth.isLoggedIn) return router.push('/login');
  const res = await http.post(`/prompts/${prompt.value.id}/favorite`);
  prompt.value.favorited = res.data.favorited;
  notify(res.data.favorited ? '已加入收藏 ⭐' : '已取消收藏');
}

async function copyContent() {
  await navigator.clipboard.writeText(prompt.value.content);
  copied.value = true;
  notify('提示词已复制到剪贴板 📋');
  setTimeout(() => (copied.value = false), 2000);
}

async function remove() {
  if (!confirm('确定删除这条提示词吗？删除后不可恢复。')) return;
  await http.delete(`/prompts/${prompt.value.id}`);
  notify('已删除');
  router.push('/mine');
}

onMounted(load);
</script>

<template>
  <div class="container" style="max-width: 820px">
    <div v-if="loading" class="empty">加载中…</div>
    <div v-else-if="!prompt" class="empty">提示词不存在或已被删除</div>
    <template v-else>
      <div class="card">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap">
          <div>
            <h2 style="margin-bottom: 8px">{{ prompt.title }}</h2>
            <div class="p-meta">
              <span v-if="prompt.category" class="cat-chip">{{ prompt.category.icon }} {{ prompt.category.name }}</span>
              <span class="tag">适用：{{ prompt.model }}</span>
              <span>👤 {{ prompt.author.nickname }}</span>
              <span>👁 {{ prompt.views }} 浏览</span>
              <span>👍 {{ prompt.likes }} 点赞</span>
              <span>{{ prompt.created_at.slice(0, 16).replace('T', ' ') }}</span>
            </div>
          </div>
          <div style="display: flex; gap: 8px; flex-shrink: 0">
            <button class="btn btn-sm" :class="{ 'btn-primary': prompt.liked }" @click="toggleLike">
              {{ prompt.liked ? '👍 已赞' : '👍 点赞' }} {{ prompt.likes }}
            </button>
            <button class="btn btn-sm" @click="toggleFavorite">{{ prompt.favorited ? '⭐ 已收藏' : '☆ 收藏' }}</button>
            <button class="btn btn-sm" @click="copyContent">{{ copied ? '✅ 已复制' : '📋 复制' }}</button>
            <template v-if="prompt.is_owner || auth.isAdmin">
              <router-link class="btn btn-sm" :to="`/editor/${prompt.id}`">✏️ 编辑</router-link>
              <button class="btn btn-sm btn-danger" @click="remove">🗑 删除</button>
            </template>
          </div>
        </div>

        <p v-if="prompt.description" style="color: var(--muted); font-size: 14px; margin-top: 12px">{{ prompt.description }}</p>
        <div style="display: flex; gap: 6px; flex-wrap: wrap; margin-top: 10px">
          <span v-for="t in prompt.tags" :key="t" class="tag">#{{ t }}</span>
        </div>

        <h3 style="margin: 18px 0 10px; font-size: 15px">提示词内容</h3>
        <div class="detail-content">{{ prompt.content }}</div>

        <div v-if="prompt.is_owner" style="margin-top: 10px; font-size: 12px; color: var(--muted)">
          可见性：{{ prompt.visibility === 'private' ? '🔒 私有（仅自己可见）' : '🌐 公开（所有人可见）' }}
        </div>
      </div>

      <!-- 相关推荐 -->
      <div v-if="prompt.related?.length" style="margin-top: 24px">
        <h3 style="margin-bottom: 12px; font-size: 16px">相关推荐</h3>
        <div class="grid">
          <router-link v-for="r in prompt.related" :key="r.id" :to="`/prompt/${r.id}`" class="p-card">
            <div class="p-title">{{ r.title }}</div>
            <div class="p-desc">{{ r.description || r.content }}</div>
            <div class="p-meta"><span>👍 {{ r.likes }}</span><span>👁 {{ r.views }}</span></div>
          </router-link>
        </div>
      </div>
    </template>
  </div>
</template>

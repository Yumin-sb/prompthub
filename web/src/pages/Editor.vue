<script setup>
import { ref, inject, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { http } from '../api.js';

const route = useRoute();
const router = useRouter();
const notify = inject('notify');

const categories = ref([]);
const form = ref({
  title: '', description: '', content: '', tags: '', model: '通用',
  categoryId: '', visibility: 'public',
});
const saving = ref(false);
const editId = computed(() => (route.params.id ? Number(route.params.id) : null));

onMounted(async () => {
  const res = await http.get('/meta/categories');
  categories.value = res.data;

  // 编辑模式：先拉取已有内容回填
  if (editId.value) {
    const p = (await http.get(`/prompts/${editId.value}`)).data;
    form.value = {
      title: p.title, description: p.description, content: p.content,
      tags: p.tags.join(','), model: p.model,
      categoryId: p.category?.id || '', visibility: p.visibility,
    };
  }
});

async function save() {
  if (!auth_ready()) return;
  saving.value = true;
  try {
    const payload = { ...form.value, categoryId: form.value.categoryId || null };
    const res = editId.value
      ? await http.put(`/prompts/${editId.value}`, payload)
      : await http.post('/prompts', payload);
    notify(editId.value ? '保存成功 ✅' : '创建成功 ✅');
    router.push(`/prompt/${res.data.id}`);
  } catch (e) {
    notify(e.message, true);
  } finally {
    saving.value = false;
  }
}

function auth_ready() {
  return true;
}
</script>

<template>
  <div class="container" style="max-width: 760px">
    <div class="card">
      <h2 style="margin-bottom: 18px">{{ editId ? '✏️ 编辑提示词' : '✨ 创建提示词' }}</h2>

      <div class="field">
        <label>标题 *（2-60 字）</label>
        <input v-model.trim="form.title" maxlength="60" placeholder="例如：周报自动生成助手" />
      </div>

      <div class="field">
        <label>简介（选填，最多 240 字，会展示在卡片上）</label>
        <textarea v-model.trim="form.description" maxlength="240" rows="2" placeholder="一句话说明这条提示词解决什么问题" style="min-height: 60px" />
      </div>

      <div class="field">
        <label>提示词正文 *（至少 10 字）</label>
        <textarea v-model="form.content" maxlength="8000" placeholder="把完整提示词粘贴到这里…" style="min-height: 180px; font-family: Consolas, monospace" />
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px">
        <div class="field">
          <label>分类</label>
          <select v-model="form.categoryId">
            <option value="">不分类</option>
            <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.icon }} {{ c.name }}</option>
          </select>
        </div>
        <div class="field">
          <label>适用模型</label>
          <input v-model.trim="form.model" maxlength="30" placeholder="通用 / DeepSeek / 豆包…" />
        </div>
      </div>

      <div class="field">
        <label>标签（用逗号或空格分隔，最多 8 个）</label>
        <input v-model.trim="form.tags" placeholder="写作 效率 周报" />
      </div>

      <div class="field">
        <label>可见性</label>
        <label style="display: inline-flex; align-items: center; gap: 6px; color: var(--text); margin-right: 20px">
          <input v-model="form.visibility" type="radio" value="public" style="width: auto" /> 🌐 公开（大家都能看）
        </label>
        <label style="display: inline-flex; align-items: center; gap: 6px; color: var(--text)">
          <input v-model="form.visibility" type="radio" value="private" style="width: auto" /> 🔒 私有（仅自己可见）
        </label>
      </div>

      <div style="display: flex; gap: 10px">
        <button class="btn btn-primary" :disabled="saving" @click="save">
          {{ saving ? '保存中…' : editId ? '保存修改' : '发布提示词' }}
        </button>
        <button class="btn" @click="router.back()">取消</button>
      </div>
    </div>
  </div>
</template>

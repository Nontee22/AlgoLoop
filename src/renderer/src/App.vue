<script setup lang="ts">
import { onMounted, ref } from 'vue'
import BaseModal from './components/BaseModal.vue'
import StudyPage from './pages/StudyPage.vue'
import LibraryPage from './pages/LibraryPage.vue'
import { useAppStore } from './stores/app'

type Page = 'study' | 'library'

const store = useAppStore()
const page = ref<Page>('study')

onMounted(() => store.load())
</script>

<template>
  <div class="app-shell">
    <header class="topbar">
      <button class="brand" type="button" aria-label="返回刷题页" @click="page = 'study'">
        <span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span>
        <span>
          <strong>AlgoLoop</strong>
          <small>间隔复习 · 本地优先</small>
        </span>
      </button>

      <nav class="main-nav" aria-label="主导航">
        <button :class="{ active: page === 'study' }" type="button" @click="page = 'study'">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4.5h11a3 3 0 013 3v12H8a3 3 0 01-3-3v-12z" /><path d="M8 19.5a3 3 0 010-6h11M9 8h6" /></svg>
          刷题
        </button>
        <button :class="{ active: page === 'library' }" type="button" @click="page = 'library'">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 016.5 3H10v16H6.5A2.5 2.5 0 004 21V5.5zM20 5.5A2.5 2.5 0 0017.5 3H14v16h3.5A2.5 2.5 0 0120 21V5.5z" /></svg>
          题库
        </button>
      </nav>

      <div class="local-badge" title="数据只保存在本机">
        <span></span>
        本地数据
      </div>
    </header>

    <main class="main-content">
      <div v-if="store.state.loading" class="loading-state" role="status">
        <span class="loader"></span>
        <p>正在整理你的学习计划…</p>
      </div>
      <Transition v-else name="page" mode="out-in">
        <StudyPage v-if="page === 'study'" key="study" @open-library="page = 'library'" />
        <LibraryPage v-else key="library" />
      </Transition>
    </main>

    <Transition name="toast">
      <div v-if="store.state.notice" class="toast toast--success" role="status">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4 4L19 7" /></svg>
        {{ store.state.notice }}
      </div>
    </Transition>

    <BaseModal
      :open="Boolean(store.state.error)"
      title="操作没有完成"
      description="本地数据未被写入不完整状态，你可以关闭提示后重试。"
      @close="store.clearError"
    >
      <div class="error-detail">{{ store.state.error }}</div>
      <template #footer>
        <button class="button button--primary" type="button" @click="store.clearError">我知道了</button>
      </template>
    </BaseModal>
  </div>
</template>

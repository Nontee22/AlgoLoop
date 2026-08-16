<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { STAGE_LABELS } from '@core/constants'
import type { Answer, TaskKind } from '@shared/types'
import { useAppStore } from '../stores/app'

const emit = defineEmits<{ 'open-library': [] }>()
const store = useAppStore()

const snapshot = computed(() => store.state.snapshot)
const pendingTasks = computed(() => snapshot.value?.tasks.filter((task) => task.status === 'pending') ?? [])
const currentTask = computed(() => pendingTasks.value[0] ?? null)
const progressPercent = computed(() => {
  const value = snapshot.value
  if (!value || value.totalCount === 0) return 0
  return Math.round((value.completedCount / value.totalCount) * 100)
})
const dateLabel = computed(() => {
  const date = snapshot.value?.date
  if (!date) return ''
  const [year, month, day] = date.split('-').map(Number) as [number, number, number]
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'long',
    day: 'numeric',
    weekday: 'long'
  }).format(new Date(year, month - 1, day))
})

async function submit(answer: Answer): Promise<void> {
  if (!currentTask.value || store.state.busy) return
  await store.answer(currentTask.value.taskId, answer)
}

async function openCurrent(): Promise<void> {
  if (currentTask.value?.problem.url) await store.openExternal(currentTask.value.problem.url)
}

async function openTaskLinks(): Promise<void> {
  const links = pendingTasks.value.flatMap((task) => (task.problem.url ? [task.problem.url] : []))
  const skipped = pendingTasks.value.length - links.length
  if (!links.length) {
    store.showNotice(`当前 ${skipped} 道题都没有链接`)
    return
  }
  const message = `将打开 ${links.length} 个题目链接${skipped ? `，跳过 ${skipped} 道无链接题` : ''}。`
  if (links.length > 8 && !window.confirm(`${message}\n\n窗口较多，确认继续吗？`)) return
  if (links.length <= 8 && !window.confirm(`${message}\n\n确认继续吗？`)) return
  for (const link of links) await store.openExternal(link)
}

function onKeydown(event: KeyboardEvent): void {
  const target = event.target as HTMLElement | null
  if (target?.matches('input, textarea, select, button, a')) return
  if (event.key === '1') void submit('known')
  if (event.key === '2') void submit('unknown')
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))

const kindLabel: Record<TaskKind, string> = {
  carryover: '顺延任务',
  review: '到期复习',
  new: '今日新题'
}
</script>

<template>
  <section v-if="snapshot" class="study-page">
    <header class="page-heading study-heading">
      <div>
        <p class="eyebrow">{{ dateLabel }}</p>
        <h1 v-if="snapshot.started && !snapshot.completed">保持节奏，继续今天的练习。</h1>
        <h1 v-else-if="snapshot.completed && snapshot.totalCount">今天的循环，已经完成。</h1>
        <h1 v-else>今天，稳稳推进一点。</h1>
        <p>不用追赶。只完成系统为今天安排的这一小步。</p>
      </div>
      <div
        class="progress-orbit"
        :style="{ '--progress': `${progressPercent * 3.6}deg` }"
        :aria-label="`今日进度 ${progressPercent}%`"
      >
        <div>
          <strong>{{ snapshot.completedCount }}</strong>
          <span>/ {{ snapshot.totalCount }}</span>
        </div>
      </div>
    </header>

    <div v-if="!snapshot.started && snapshot.totalCount" class="preview-strip">
      <span class="preview-icon">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7v5l3 2M20 12a8 8 0 11-2.34-5.66" /><path d="M20 4v5h-5" /></svg>
      </span>
      <div>
        <strong>这是实时预览，还没有锁定</strong>
        <span>开始前新增题目，今日新题仍会随之更新。</span>
      </div>
    </div>

    <div v-if="!snapshot.started && snapshot.totalCount" class="session-preview surface">
      <div class="preview-copy">
        <p class="eyebrow">TODAY'S LOOP</p>
        <h2>今天共 {{ snapshot.totalCount }} 道</h2>
        <p>先处理积压与到期复习，再加入少量新题。开始后，本日清单将保持不变。</p>
        <div class="task-metrics">
          <div><span class="metric-dot metric-dot--carry"></span><strong>{{ snapshot.counts.carryover }}</strong><small>顺延</small></div>
          <div><span class="metric-dot metric-dot--review"></span><strong>{{ snapshot.counts.review }}</strong><small>复习</small></div>
          <div><span class="metric-dot metric-dot--new"></span><strong>{{ snapshot.counts.new }}</strong><small>新题</small></div>
        </div>
      </div>
      <div class="preview-action">
        <span class="quiet-note">预计 {{ Math.max(8, snapshot.totalCount * 6) }} 分钟</span>
        <button class="button button--primary button--large" type="button" :disabled="store.state.busy" @click="store.startSession">
          <span>{{ store.state.busy ? '正在锁定…' : '开始刷题' }}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M14 7l5 5-5 5" /></svg>
        </button>
      </div>
    </div>

    <Transition name="task" mode="out-in">
      <article v-if="snapshot.started && currentTask" :key="currentTask.taskId" class="task-card surface">
        <div class="task-card-topline">
          <span class="status-label" :class="`status-label--${currentTask.kind}`">
            <i></i>{{ kindLabel[currentTask.kind] }}
          </span>
          <span class="task-position">第 {{ snapshot.completedCount + 1 }} / {{ snapshot.totalCount }} 题</span>
        </div>

        <div class="task-content">
          <p class="eyebrow">CURRENT PROBLEM</p>
          <h2>{{ currentTask.problem.title }}</h2>
          <button v-if="currentTask.problem.url" class="link-action" type="button" @click="openCurrent">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5h5v5M12 12l7-7M19 13v5a1 1 0 01-1 1H6a1 1 0 01-1-1V6a1 1 0 011-1h5" /></svg>
            在浏览器中打开题目
          </button>
          <span v-else class="no-link-note">这道题没有附加链接，可按题名自行检索</span>
        </div>

        <div class="stage-track" :aria-label="`当前阶段：${STAGE_LABELS[currentTask.progress.stage]}`">
          <div v-for="stage in 6" :key="stage" class="stage-step" :class="{ reached: stage - 1 <= currentTask.progress.stage, current: stage - 1 === currentTask.progress.stage }">
            <span>{{ stage - 1 }}</span>
            <small>{{ stage === 1 ? '新题' : stage === 6 ? '掌握' : `${stage - 1}轮` }}</small>
          </div>
        </div>

        <div class="answer-area">
          <div class="answer-hint">
            <strong>刚才独立完成了吗？</strong>
            <span>诚实反馈会让下一次安排更准确。</span>
          </div>
          <div class="answer-buttons">
            <button class="answer-button answer-button--unknown" type="button" :disabled="store.state.busy" @click="submit('unknown')">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 9a3.5 3.5 0 117 0c0 2-3.5 2.5-3.5 5M12 18h.01" /></svg>
              <span><strong>还不会</strong><small>明天再见 · 2</small></span>
            </button>
            <button class="answer-button answer-button--known" type="button" :disabled="store.state.busy" @click="submit('known')">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4 4L19 7" /></svg>
              <span><strong>会了</strong><small>进入下一阶段 · 1</small></span>
            </button>
          </div>
        </div>
      </article>

      <div v-else-if="snapshot.completed && snapshot.totalCount" key="complete" class="completion-state surface">
        <div class="completion-mark">
          <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M13 25l7 7 15-17" /></svg>
        </div>
        <p class="eyebrow">LOOP COMPLETE</p>
        <h2>今天的 {{ snapshot.totalCount }} 道题，全部收好。</h2>
        <p>进度已安全保存。现在离开也没关系，下一次打开会从新的节奏继续。</p>
      </div>
    </Transition>

    <div v-if="snapshot.started && snapshot.totalCount" class="session-footer">
      <button class="text-button" type="button" :disabled="!store.state.undoTaskId || store.state.busy" @click="store.undo">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7l-5 5 5 5M5 12h8a6 6 0 016 6" /></svg>
        撤销上一题
      </button>
      <button v-if="pendingTasks.length" class="text-button" type="button" @click="openTaskLinks">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 007.5.5l2-2a5 5 0 00-7-7l-1 1M14 11a5 5 0 00-7.5-.5l-2 2a5 5 0 007 7l1-1" /></svg>
        打开剩余 {{ pendingTasks.filter((task) => task.problem.url).length }} 个链接
      </button>
      <span>每次回答都会先保存，再切换下一题</span>
    </div>

    <div v-if="snapshot.totalCount === 0" class="empty-study surface">
      <div class="empty-illustration" aria-hidden="true">
        <span></span><span></span><span></span>
      </div>
      <p class="eyebrow">A QUIET DAY</p>
      <h2>{{ store.state.appState?.problems.length ? '今天没有到期任务。' : '题库还是空的。' }}</h2>
      <p v-if="store.state.appState?.problems.length">很好，间隔复习不需要每天堆满。你可以休息，或去题库补充下一批题。</p>
      <p v-else>先加入一道想真正掌握的题，AlgoLoop 会从今天开始安排复习节奏。</p>
      <button class="button button--primary" type="button" @click="emit('open-library')">
        {{ store.state.appState?.problems.length ? '查看题库' : '添加第一道题' }}
      </button>
    </div>
  </section>
</template>

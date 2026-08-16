<script setup lang="ts">
import { computed, ref } from 'vue'
import { STAGE_LABELS } from '@core/constants'
import { parseImportText } from '@core/import-parser'
import type { AddProblemsResult, Problem, Stage } from '@shared/types'
import BaseModal from '../components/BaseModal.vue'
import { useAppStore } from '../stores/app'

const store = useAppStore()
const search = ref('')
const stageFilter = ref<'all' | Stage>('all')
const addOpen = ref(false)
const importOpen = ref(false)
const settingsOpen = ref(false)
const deleteTarget = ref<Problem | null>(null)
const singleTitle = ref('')
const singleUrl = ref('')
const importText = ref('')
const importResult = ref<AddProblemsResult | null>(null)
const dailyNew = ref(store.state.appState?.settings.dailyNew ?? 3)
const resetArmed = ref(false)

const problems = computed(() => store.state.appState?.problems ?? [])
const progress = computed(() => store.state.appState?.progress ?? {})
const parsedRows = computed(() => parseImportText(importText.value))
const mergedImportRows = computed(() => parsedRows.value.filter((row) => row.lineEnd > row.line).length)
const filteredProblems = computed(() => {
  const query = search.value.trim().toLocaleLowerCase()
  return problems.value.filter((problem) => {
    const stage = progress.value[problem.id]?.stage ?? 0
    const matchesStage = stageFilter.value === 'all' || stage === stageFilter.value
    const matchesQuery = !query || problem.title.toLocaleLowerCase().includes(query) || problem.url?.toLocaleLowerCase().includes(query)
    return matchesStage && Boolean(matchesQuery)
  })
})
const masteredCount = computed(() => problems.value.filter((problem) => progress.value[problem.id]?.stage === 5).length)
const learnedCount = computed(() => problems.value.filter((problem) => (progress.value[problem.id]?.firstLearnedOn ?? null) !== null).length)

function openSingleAdd(): void {
  singleTitle.value = ''
  singleUrl.value = ''
  addOpen.value = true
}

async function addSingle(): Promise<void> {
  const title = singleTitle.value.trim()
  if (!title) return
  const text = `${title}${singleUrl.value.trim() ? `\t${singleUrl.value.trim()}` : ''}`
  const result = await store.addProblems(text)
  if (result?.added.length) {
    addOpen.value = false
    store.showNotice('题目已加入今天的预览')
  }
}

async function runImport(): Promise<void> {
  importResult.value = await store.addProblems(importText.value)
  if (importResult.value?.added.length) store.showNotice(`成功加入 ${importResult.value.added.length} 道题`)
}

function closeImport(): void {
  importOpen.value = false
  importText.value = ''
  importResult.value = null
}

async function copyFailures(): Promise<void> {
  if (!importResult.value) return
  const rows = [...importResult.value.invalid, ...importResult.value.duplicates]
    .sort((a, b) => a.line - b.line)
    .map((row) => row.raw)
    .join('\n')
  await navigator.clipboard.writeText(rows)
  store.showNotice('失败与重复行已复制')
}

async function changeStage(problemId: string, event: Event): Promise<void> {
  const stage = Number((event.target as HTMLSelectElement).value) as Stage
  await store.setStage(problemId, stage)
}

function stageStatus(problem: Problem): { label: string; tone: string } {
  const item = progress.value[problem.id]
  if (!item || (item.stage === 0 && !item.firstLearnedOn)) return { label: '等待学习', tone: 'new' }
  if (item.stage === 5) return { label: '已掌握', tone: 'mastered' }
  const today = store.state.snapshot?.date
  if (item.nextReviewOn && today && item.nextReviewOn <= today) return { label: '已到期', tone: 'due' }
  return { label: '复习中', tone: 'learning' }
}

function formatDate(value: string): string {
  return value.slice(0, 10).replaceAll('-', '.')
}

async function confirmDelete(): Promise<void> {
  if (!deleteTarget.value) return
  await store.deleteProblem(deleteTarget.value.id)
  deleteTarget.value = null
}

function openSettings(): void {
  dailyNew.value = store.state.appState?.settings.dailyNew ?? 3
  resetArmed.value = false
  settingsOpen.value = true
}

async function saveSettings(): Promise<void> {
  await store.saveDailyNew(dailyNew.value)
  settingsOpen.value = false
}

async function resetAllProgress(): Promise<void> {
  if (!resetArmed.value) {
    resetArmed.value = true
    return
  }
  await store.resetProgress()
  resetArmed.value = false
  settingsOpen.value = false
}
</script>

<template>
  <section class="library-page">
    <header class="page-heading library-heading">
      <div>
        <p class="eyebrow">PROBLEM LIBRARY</p>
        <h1>题库</h1>
        <p>收拢值得反复练习的题目，复习节奏交给系统。</p>
      </div>
      <div class="library-actions">
        <button class="button button--secondary" type="button" @click="importOpen = true">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M5 20h14" /></svg>
          批量导入
        </button>
        <button class="button button--primary" type="button" @click="openSingleAdd">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          添加题目
        </button>
      </div>
    </header>

    <div class="library-overview">
      <div><span>题目总数</span><strong>{{ problems.length }}</strong></div>
      <div><span>已进入学习</span><strong>{{ learnedCount }}</strong></div>
      <div><span>已掌握</span><strong>{{ masteredCount }}</strong></div>
      <button type="button" @click="openSettings">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15.5a3.5 3.5 0 100-7 3.5 3.5 0 000 7z" /><path d="M19 13.5v-3l-2-.7a7 7 0 00-.7-1.7l.9-1.9-2.1-2.1-1.9.9a7 7 0 00-1.7-.7L10.8 2h-3l-.7 2.3a7 7 0 00-1.7.7l-1.9-.9-2.1 2.1.9 1.9a7 7 0 00-.7 1.7l-2 .7v3l2 .7a7 7 0 00.7 1.7l-.9 1.9 2.1 2.1 1.9-.9a7 7 0 001.7.7l.7 2.3h3l.7-2.3a7 7 0 001.7-.7l1.9.9 2.1-2.1-.9-1.9a7 7 0 00.7-1.7l2-.7z" transform="translate(1.5 0) scale(.88)" /></svg>
        设置
      </button>
    </div>

    <div v-if="problems.length" class="library-table surface">
      <div class="table-toolbar">
        <label class="search-field">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="M16 16l4.2 4.2" /></svg>
          <input v-model="search" type="search" placeholder="搜索题目或链接" aria-label="搜索题目或链接" />
        </label>
        <label class="filter-field">
          <span>阶段</span>
          <select v-model="stageFilter" aria-label="按阶段筛选">
            <option value="all">全部阶段</option>
            <option v-for="(label, stage) in STAGE_LABELS" :key="stage" :value="Number(stage)">{{ label }}</option>
          </select>
        </label>
        <span class="result-count">显示 {{ filteredProblems.length }} / {{ problems.length }}</span>
      </div>

      <div class="table-scroll">
        <table>
          <thead><tr><th>Index</th><th>题目</th><th>学习状态</th><th>复习阶段</th><th>加入日期</th><th><span class="sr-only">操作</span></th></tr></thead>
          <tbody>
            <tr v-for="(problem, index) in filteredProblems" :key="problem.id">
              <td class="index-cell">{{ index + 1 }}</td>
              <td>
                <button v-if="problem.url" class="problem-link" type="button" @click="store.openExternal(problem.url)">
                  <strong>{{ problem.title }}</strong>
                  <span>{{ problem.url }}</span>
                </button>
                <div v-else class="problem-link problem-link--plain"><strong>{{ problem.title }}</strong><span>未附加链接</span></div>
              </td>
              <td><span class="table-status" :class="`table-status--${stageStatus(problem).tone}`"><i></i>{{ stageStatus(problem).label }}</span></td>
              <td>
                <select class="stage-select" :value="progress[problem.id]?.stage ?? 0" :disabled="store.state.busy" @change="changeStage(problem.id, $event)">
                  <option v-for="(label, stage) in STAGE_LABELS" :key="stage" :value="stage">{{ label }}</option>
                </select>
              </td>
              <td class="date-cell">{{ formatDate(problem.createdAt) }}</td>
              <td class="row-actions">
                <button class="icon-button" type="button" aria-label="删除题目" @click="deleteTarget = problem">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M9 7V4h6v3M8 10v8M12 10v8M16 10v8M6.5 7l1 14h9l1-14" /></svg>
                </button>
              </td>
            </tr>
            <tr v-if="!filteredProblems.length"><td colspan="6" class="no-results">没有符合当前筛选条件的题目。</td></tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-else class="empty-library surface">
      <div class="library-empty-mark" aria-hidden="true"><span></span><span></span></div>
      <p class="eyebrow">START SMALL</p>
      <h2>从一道真正想掌握的题开始。</h2>
      <p>添加题名和可选链接。今天开始练习后，AlgoLoop 会按你的反馈安排下一次见面。</p>
      <div>
        <button class="button button--primary" type="button" @click="openSingleAdd">添加第一道题</button>
        <button class="text-button" type="button" @click="importOpen = true">我已有一份题单</button>
      </div>
    </div>

    <BaseModal :open="addOpen" title="添加一道题" description="链接可以留空，稍后仍可通过题名找到它。" @close="addOpen = false">
      <form class="form-stack" @submit.prevent="addSingle">
        <label><span>题目名称</span><input v-model="singleTitle" maxlength="200" autofocus placeholder="例如：两数之和" /></label>
        <label><span>题目链接 <small>选填</small></span><input v-model="singleUrl" type="url" placeholder="https://leetcode.cn/problems/..." /></label>
      </form>
      <template #footer>
        <button class="button button--ghost" type="button" @click="addOpen = false">取消</button>
        <button class="button button--primary" type="button" :disabled="!singleTitle.trim() || store.state.busy" @click="addSingle">{{ store.state.busy ? '正在保存…' : '添加题目' }}</button>
      </template>
    </BaseModal>

    <BaseModal :open="importOpen" title="批量导入题目" description="支持 Tab、CSV 和单列题名；过长链接产生的真实换行会被智能合并。" wide @close="closeImport">
      <div class="import-layout">
        <label class="import-editor">
          <span>粘贴题单</span>
          <textarea v-model="importText" wrap="off" spellcheck="false" placeholder="两数之和&#9;https://leetcode.cn/problems/two-sum/&#10;最长回文子串&#9;https://leetcode.cn/problems/longest-palindromic-substring/&#10;无链接的自定义题"></textarea>
          <small class="import-wrap-hint">
            长链接不会在输入框中软换行；若粘贴内容本身含有硬换行，系统会识别 URL 续行并自动拼接。
          </small>
        </label>
        <div class="import-preview">
          <div class="preview-title">
            <span>导入预览</span>
            <strong>{{ parsedRows.length }} 道<span v-if="mergedImportRows"> · 已合并 {{ mergedImportRows }} 处</span></strong>
          </div>
          <div v-if="parsedRows.length" class="preview-rows">
            <div v-for="row in parsedRows.slice(0, 8)" :key="row.line" :class="{ invalid: row.error }">
              <span>{{ row.lineEnd > row.line ? `${row.line}–${row.lineEnd}` : row.line }}</span>
              <p>
                <strong>{{ row.title || '空标题' }}</strong>
                <small v-if="row.lineEnd > row.line" class="merged-line-note">已自动合并换行链接</small>
                <small>{{ row.error || row.url || '无链接' }}</small>
              </p>
            </div>
            <p v-if="parsedRows.length > 8" class="more-rows">另有 {{ parsedRows.length - 8 }} 道将在导入时校验</p>
          </div>
          <div v-else class="preview-placeholder">粘贴内容后，会在这里检查格式。</div>
        </div>
      </div>
      <div v-if="importResult" class="import-result">
        <div><strong>{{ importResult.added.length }}</strong><span>新增</span></div>
        <div><strong>{{ importResult.duplicates.length }}</strong><span>重复</span></div>
        <div><strong>{{ importResult.invalid.length }}</strong><span>失败</span></div>
        <button v-if="importResult.duplicates.length || importResult.invalid.length" class="text-button" type="button" @click="copyFailures">复制未导入行</button>
      </div>
      <template #footer>
        <button class="button button--ghost" type="button" @click="closeImport">{{ importResult ? '完成' : '取消' }}</button>
        <button class="button button--primary" type="button" :disabled="!parsedRows.length || store.state.busy" @click="runImport">{{ store.state.busy ? '正在导入…' : '确认导入' }}</button>
      </template>
    </BaseModal>

    <BaseModal :open="settingsOpen" title="学习设置" description="设置只影响尚未锁定的今日预览与未来任务。" @close="settingsOpen = false">
      <div class="settings-stack">
        <label class="setting-row">
          <span><strong>每日新题</strong><small>到期复习与顺延任务不占此配额</small></span>
          <select v-model.number="dailyNew"><option v-for="count in 5" :key="count" :value="count">{{ count }} 道</option></select>
        </label>
        <div class="storage-path">
          <span>数据位置</span>
          <code>{{ store.state.storageStatus?.dataDirectory }}</code>
        </div>
        <div class="danger-zone">
          <span><strong>重置全部进度</strong><small>保留题库，清空阶段、复习日期和每日任务记录。</small></span>
          <button type="button" :class="{ armed: resetArmed }" :disabled="store.state.busy" @click="resetAllProgress">{{ resetArmed ? '再次点击确认重置' : '重置进度' }}</button>
        </div>
      </div>
      <template #footer>
        <button class="button button--ghost" type="button" @click="settingsOpen = false">取消</button>
        <button class="button button--primary" type="button" :disabled="store.state.busy" @click="saveSettings">保存设置</button>
      </template>
    </BaseModal>

    <BaseModal :open="Boolean(deleteTarget)" title="删除这道题？" description="此操作会同时删除它的学习进度，以及所有尚未完成的每日任务。" @close="deleteTarget = null">
      <div class="delete-summary"><span>将删除</span><strong>{{ deleteTarget?.title }}</strong><small>已经完成的历史日志会保留，但不再显示题目详情。</small></div>
      <template #footer>
        <button class="button button--ghost" type="button" @click="deleteTarget = null">取消</button>
        <button class="button button--danger" type="button" :disabled="store.state.busy" @click="confirmDelete">确认删除</button>
      </template>
    </BaseModal>
  </section>
</template>

<script setup lang="ts">
defineProps<{
  open: boolean
  title: string
  description?: string
  wide?: boolean
}>()

const emit = defineEmits<{ close: [] }>()
</script>

<template>
  <Teleport to="body">
    <Transition name="modal">
      <div v-if="open" class="modal-backdrop" @mousedown.self="emit('close')">
        <section
          class="modal-panel"
          :class="{ 'modal-panel--wide': wide }"
          role="dialog"
          aria-modal="true"
          :aria-label="title"
        >
          <header class="modal-header">
            <div>
              <p class="eyebrow">AlgoLoop</p>
              <h2>{{ title }}</h2>
              <p v-if="description" class="modal-description">{{ description }}</p>
            </div>
            <button class="icon-button" type="button" aria-label="关闭" @click="emit('close')">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </header>
          <div class="modal-body"><slot /></div>
          <footer v-if="$slots.footer" class="modal-footer"><slot name="footer" /></footer>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

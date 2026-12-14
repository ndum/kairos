<script setup lang="ts" generic="T extends string">
import { computed, useId } from 'vue'

// A group of radio buttons that looks like a segmented control. Arrow keys move between the
// options, as with any radio group.

const model = defineModel<T>({ required: true })

const props = defineProps<{
  label: string
  options: readonly { value: T; label: string }[]
}>()

const name = useId()

/** Labels longer than this, such as the names of two places, put the options below each other. */
const SIDE_BY_SIDE_LIMIT = 20

const stacked = computed(() =>
  props.options.some((option) => option.label.length > SIDE_BY_SIDE_LIMIT),
)
</script>

<template>
  <fieldset class="flex flex-col gap-2">
    <legend class="mb-2 font-semibold">{{ label }}</legend>
    <div
      class="segments grid gap-1 p-1"
      :class="stacked ? 'stacked' : 'auto-cols-fr grid-flow-col'"
    >
      <label v-for="option in options" :key="option.value" class="segment">
        <input v-model="model" type="radio" :name :value="option.value" class="sr-only" />
        {{ option.label }}
      </label>
    </div>
  </fieldset>
</template>

<style scoped>
.segments {
  border: 1px solid var(--color-hairline);
  border-radius: 1.5rem;
  background: var(--color-glass-soft);
}

/* A label that wraps keeps its distance from the corners. */
.segment {
  display: flex;
  min-height: 2.5rem;
  cursor: pointer;
  align-items: center;
  justify-content: center;
  border-radius: 1.25rem;
  padding: 0.375rem 1rem;
  text-wrap: balance;
  color: var(--color-ink-muted);
  font-size: 0.9375rem;
  font-weight: 600;
  text-align: center;
  transition:
    background-color 0.2s,
    color 0.2s;
}

.stacked .segment {
  justify-content: flex-start;
  text-align: start;
}

.segment:has(input:checked) {
  background: var(--color-accent);
  color: var(--color-on-accent);
}

.segment:has(input:focus-visible) {
  outline: 2px solid var(--color-accent);
  outline-offset: 2px;
}
</style>

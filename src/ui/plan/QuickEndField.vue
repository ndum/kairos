<script setup lang="ts">
import { useId } from 'vue'
import { useI18n } from 'vue-i18n'
import IconLoader from '~icons/tabler/loader-2'

import type { NearbyStop } from '@/application/place-finder'
import type { QuickTarget } from '@/application/quick-trip'

import BaseButton from '../components/BaseButton.vue'
import { useFormat } from '../composables/use-format'
import QuickTargetField from './QuickTargetField.vue'
import type { QuickEndStatus } from './use-quick-trip'

// One end of a quick trip: what the user looks for, and around a place or the position the
// stops nearby to choose from.

const target = defineModel<QuickTarget | null>('target', { required: true })
const stop = defineModel<NearbyStop | null>('stop', { required: true })

defineProps<{
  label: string
  /** Legend of the stops nearby, such as where the user gets on. */
  stopsLabel: string
  nearby: readonly NearbyStop[]
  status: QuickEndStatus
}>()

const emit = defineEmits<{ retry: [] }>()

const { t } = useI18n()
const format = useFormat()
const name = useId()
</script>

<template>
  <div class="flex flex-col gap-3">
    <QuickTargetField v-model="target" :label :placeholder="t('quick.placeholder')" />
    <slot />

    <p
      v-if="status === 'loading'"
      class="flex items-center gap-2 text-ink-muted"
      aria-live="polite"
    >
      <IconLoader aria-hidden="true" class="animate-spin" />
      {{ t('quick.stops.loading') }}
    </p>
    <p v-else-if="status === 'no-stop'" class="text-ink-muted" role="alert">
      {{ t('quick.stops.none') }}
    </p>
    <div v-else-if="status === 'failed'" class="flex flex-col items-start gap-2" role="alert">
      <p class="text-ink-muted">{{ t('quick.stops.failed') }}</p>
      <BaseButton variant="quiet" @click="emit('retry')">{{ t('plan.retry') }}</BaseButton>
    </div>

    <fieldset v-if="nearby.length > 0" class="flex flex-col gap-2">
      <legend class="mb-2 text-sm font-semibold text-ink-muted">{{ stopsLabel }}</legend>
      <label v-for="option in nearby" :key="option.stop.id" class="choice">
        <input
          type="radio"
          :name
          :checked="stop?.stop.id === option.stop.id"
          @change="stop = option"
        />
        <span class="grid min-w-0">
          <span class="truncate font-semibold">{{ option.stop.name }}</span>
          <span class="text-sm text-ink-muted">
            {{
              t('editor.place.nearby.detail', {
                distance: format.distance(option.distance),
                minutes: format.minutes(option.walk),
              })
            }}
          </span>
        </span>
      </label>
    </fieldset>
  </div>
</template>

<style scoped>
/* A row per stop, which reacts as a whole like the radio button it holds. */
.choice {
  display: flex;
  min-height: 3.25rem;
  align-items: center;
  gap: 0.75rem;
  border: 1px solid var(--color-hairline);
  border-radius: 1rem;
  padding: 0.5rem 0.75rem;
  cursor: pointer;
  transition:
    background-color 0.2s,
    border-color 0.2s;
}

.choice:hover {
  background: var(--color-press);
}

.choice:has(input:checked) {
  border-color: var(--color-accent);
  background: var(--color-accent-soft);
}

.choice:has(input:focus-visible) {
  outline: 2px solid var(--color-accent);
  outline-offset: 2px;
}

.choice input {
  width: 1.25rem;
  height: 1.25rem;
  flex: none;
  accent-color: var(--color-accent);
}
</style>

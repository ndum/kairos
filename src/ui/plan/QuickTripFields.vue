<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import IconArrowsUpDown from '~icons/tabler/arrows-up-down'
import IconCurrentLocation from '~icons/tabler/current-location'
import IconLoader from '~icons/tabler/loader-2'

import type { QuickTarget } from '@/application/quick-trip'

import BaseButton from '../components/BaseButton.vue'
import IconButton from '../components/IconButton.vue'
import { useServices } from '../services'
import QuickTargetField from './QuickTargetField.vue'
import type { QuickTripStatus } from './use-quick-trip'

const from = defineModel<QuickTarget | null>('from', { required: true })
const to = defineModel<QuickTarget | null>('to', { required: true })

defineProps<{ status: QuickTripStatus }>()

const emit = defineEmits<{ swap: []; retry: [] }>()

const { t } = useI18n()
const { location } = useServices()

const locating = ref(false)
const positionMessage = ref('')

/** The position stays on the device, only a rounded one is used to find the stops nearby. */
async function locate(): Promise<void> {
  locating.value = true
  const result = await location.current()
  locating.value = false
  if (result.kind !== 'found') {
    positionMessage.value = t(`quick.position.${result.kind}`)
    return
  }
  positionMessage.value = ''
  from.value = { kind: 'position', name: t('quick.position.name'), coordinates: result.coordinates }
}
</script>

<template>
  <div class="flex flex-col gap-3">
    <QuickTargetField
      v-model="from"
      :label="t('quick.from')"
      :placeholder="t('quick.placeholder')"
    />
    <div class="flex flex-wrap items-center justify-between gap-2">
      <BaseButton variant="quiet" :disabled="locating" @click="locate">
        <IconLoader v-if="locating" aria-hidden="true" class="animate-spin" />
        <IconCurrentLocation v-else aria-hidden="true" />
        {{ t('quick.position.set') }}
      </BaseButton>
      <IconButton :label="t('quick.swap')" :disabled="!from || !to" @click="emit('swap')">
        <IconArrowsUpDown aria-hidden="true" />
      </IconButton>
    </div>
    <p role="status" class="text-sm text-ink-muted" :class="{ 'sr-only': !positionMessage }">
      {{ positionMessage }}
    </p>
    <QuickTargetField v-model="to" :label="t('quick.to')" :placeholder="t('quick.placeholder')" />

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
  </div>
</template>

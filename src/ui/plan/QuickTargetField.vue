<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import IconBuilding from '~icons/tabler/building'
import IconCurrentLocation from '~icons/tabler/current-location'
import IconHome from '~icons/tabler/home'
import IconMapPin from '~icons/tabler/map-pin'

import { type QuickTarget, findQuickTargets, quickTargetName } from '@/application/quick-trip'
import { MIN_QUERY_LENGTH } from '@/application/stop-search'

import SearchField from '../components/SearchField.vue'
import { useSearch } from '../composables/use-search'
import { useServices } from '../services'

// Finds a stop, an address or a company. The place services allow only a few searches a
// minute, so the search waits as long as the one for places.

const model = defineModel<QuickTarget | null>({ required: true })

defineProps<{
  label: string
  placeholder?: string
}>()

const { t } = useI18n()
const { stops, places } = useServices()
const { results, status, search } = useSearch(
  (text, signal) => findQuickTargets(stops, places, text, signal),
  { minLength: MIN_QUERY_LENGTH, delay: 400 },
)

const keyOf = (target: QuickTarget): string =>
  target.kind === 'stop' ? `stop:${target.stop.id}` : `${target.kind}:${quickTargetName(target)}`

const messages = {
  noResults: t('quick.noResults'),
  failed: t('quick.searchFailed'),
  found: (count: number) => t('quick.found', count),
}
</script>

<template>
  <SearchField
    v-model="model"
    :label
    :placeholder
    :results
    :status
    :key-of
    :text-of="quickTargetName"
    :messages
    @search="search"
  >
    <template #option="{ item }">
      <IconMapPin
        v-if="item.kind === 'stop'"
        aria-hidden="true"
        class="flex-none text-ink-subtle"
      />
      <IconCurrentLocation
        v-else-if="item.kind === 'position'"
        aria-hidden="true"
        class="flex-none text-ink-subtle"
      />
      <IconBuilding
        v-else-if="item.place.kind === 'poi'"
        aria-hidden="true"
        class="flex-none text-ink-subtle"
      />
      <IconHome v-else aria-hidden="true" class="flex-none text-ink-subtle" />
      {{ quickTargetName(item) }}
    </template>
  </SearchField>
</template>

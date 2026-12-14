<script setup lang="ts">
import { computed, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import IconListDetails from '~icons/tabler/list-details'
import IconPinned from '~icons/tabler/pinned'

import { ridesOf } from '@/domain/journey'
import { transferRiskOf } from '@/domain/transfer'
import type { Trip } from '@/domain/trip'

import BaseButton from '../components/BaseButton.vue'
import GlassCard from '../components/GlassCard.vue'
import LineBadge from '../components/LineBadge.vue'
import { useFormat } from '../composables/use-format'
import TransferRiskTag from '../now/TransferRiskTag.vue'

const props = withDefaults(
  defineProps<{
    trip: Trip
    recommended: boolean
    pinned: boolean
    /** Only a trip of a route can be kept, since its countdown runs on the board of the route. */
    canPin?: boolean
  }>(),
  { canPin: true },
)

const emit = defineEmits<{ details: []; pin: [] }>()

const { t } = useI18n()
const format = useFormat()
const headingId = useId()

const rides = computed(() => ridesOf(props.trip.journey))
const risk = computed(() => transferRiskOf(props.trip.journey))
</script>

<template>
  <GlassCard tag="article" :aria-labelledby="headingId" class="result">
    <div class="layout">
      <h3 :id="headingId" class="when flex flex-col">
        <span class="text-sm font-semibold text-ink-subtle">{{ t('now.leaveAt') }}</span>
        <span class="leave">{{ format.time(trip.leaveAt) }}</span>
        <span class="sr-only">
          {{ t('plan.with', { lines: rides.map((ride) => ride.line.name).join(', ') }) }}
        </span>
      </h3>
      <div class="tags flex flex-wrap gap-2">
        <span v-if="recommended" class="tag">{{ t('plan.recommended') }}</span>
        <span v-if="pinned" class="tag pinned">
          <IconPinned aria-hidden="true" />
          {{ t('plan.pinned') }}
        </span>
        <TransferRiskTag v-if="risk !== 'ok'" :risk />
      </div>

      <p class="ride flex flex-wrap items-center gap-1.5">
        <LineBadge
          v-for="ride in rides"
          :key="`${ride.line.name}@${ride.departure.scheduledAt}`"
          :name="ride.line.name"
          :mode="ride.line.mode"
        />
        <span class="ml-1 text-sm text-ink-muted">
          {{
            t('now.upcoming.times', {
              departure: format.time(trip.departureAt),
              arrival: format.time(trip.arrivalAt),
            })
          }}
        </span>
      </p>

      <div class="actions flex flex-wrap gap-2">
        <BaseButton :aria-describedby="headingId" @click="emit('details')">
          <IconListDetails aria-hidden="true" />
          {{ t('plan.details') }}
        </BaseButton>
        <BaseButton
          v-if="canPin && !pinned"
          variant="quiet"
          :aria-describedby="headingId"
          @click="emit('pin')"
        >
          <IconPinned aria-hidden="true" />
          {{ t('plan.pin') }}
        </BaseButton>
      </div>
    </div>
  </GlassCard>
</template>

<style scoped>
.result {
  container-type: inline-size;
}

/* Stacked in a narrow card, and in a single row once the card is wide enough. */
.layout {
  display: grid;
  align-items: start;
  gap: 0.75rem;
  grid-template-areas:
    'when tags'
    'ride ride'
    'actions actions';
  grid-template-columns: minmax(0, 1fr) auto;
}

.when {
  grid-area: when;
}

.tags {
  grid-area: tags;
  justify-content: flex-end;
}

.ride {
  grid-area: ride;
}

.actions {
  grid-area: actions;
}

@container (min-width: 38rem) {
  .layout {
    align-items: center;
    column-gap: 1.5rem;
    grid-template-areas: 'when ride tags actions';
    grid-template-columns: 7rem minmax(0, 1fr) auto auto;
  }

  .actions {
    flex-wrap: nowrap;
  }
}

.leave {
  font-size: 2.25rem;
  font-variant-numeric: tabular-nums;
  font-weight: 250;
  letter-spacing: -0.04em;
  line-height: 1.1;
}

.tag {
  display: inline-flex;
  height: 2rem;
  align-items: center;
  gap: 0.35em;
  border-radius: 9999px;
  padding-inline: 0.85em;
  background: var(--color-go-soft);
  color: var(--color-ink);
  font-size: 0.875rem;
  font-weight: 650;
}

.tag.pinned {
  background: var(--color-glass);
  box-shadow: inset 0 0 0 1px var(--color-hairline);
}
</style>

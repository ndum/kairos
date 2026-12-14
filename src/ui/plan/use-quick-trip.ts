import { onScopeDispose, ref, shallowRef, watch } from 'vue'

import { NoStopNearby, type QuickTarget, placeOf } from '@/application/quick-trip'
import type { Endpoints } from '@/domain/route'
import { DEFAULT_BUFFER } from '@/domain/route-rules'

import { useServices } from '../services'

export type QuickTripStatus = 'incomplete' | 'loading' | 'ready' | 'no-stop' | 'failed'

/**
 * Start and destination of a trip planned once, without a route. Nothing of it is stored: the
 * trip is gone as soon as the user leaves planning.
 */
export function useQuickTrip() {
  const { places } = useServices()
  const from = shallowRef<QuickTarget | null>(null)
  const to = shallowRef<QuickTarget | null>(null)
  const ends = shallowRef<Endpoints | null>(null)
  const status = ref<QuickTripStatus>('incomplete')
  let controller: AbortController | null = null

  async function resolve(): Promise<void> {
    controller?.abort()
    ends.value = null
    const [origin, destination] = [from.value, to.value]
    if (!origin || !destination) {
      status.value = 'incomplete'
      return
    }

    const current = new AbortController()
    controller = current
    status.value = 'loading'
    try {
      const [start, end] = await Promise.all([
        placeOf(origin, places, current.signal),
        placeOf(destination, places, current.signal),
      ])
      ends.value = { origin: start, destination: end, buffer: DEFAULT_BUFFER }
      status.value = 'ready'
    } catch (error) {
      if (current.signal.aborted) return
      status.value = error instanceof NoStopNearby ? 'no-stop' : 'failed'
    }
  }

  watch([from, to], () => void resolve())
  onScopeDispose(() => {
    controller?.abort()
  })

  function swap(): void {
    ;[from.value, to.value] = [to.value, from.value]
  }

  return { from, to, ends, status, swap, retry: resolve }
}

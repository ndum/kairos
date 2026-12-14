import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue'

import type { NearbyStop } from '@/application/place-finder'
import type { LocationResult } from '@/application/ports/location'
import { type QuickTarget, coordinatesOf, placeOf } from '@/application/quick-trip'
import type { Endpoints } from '@/domain/route'
import { DEFAULT_BUFFER } from '@/domain/route-rules'

import { useServices } from '../services'

export type QuickEndStatus = 'empty' | 'loading' | 'ready' | 'no-stop' | 'failed'

/**
 * One end of a quick trip. Around a place or the position, the stops nearby are offered and
 * the closest one is taken until the user chooses another.
 */
function useQuickEnd() {
  const { places } = useServices()
  const target = shallowRef<QuickTarget | null>(null)
  const nearby = shallowRef<readonly NearbyStop[]>([])
  const stop = shallowRef<NearbyStop | null>(null)
  const status = ref<QuickEndStatus>('empty')
  let controller: AbortController | null = null

  async function load(): Promise<void> {
    controller?.abort()
    nearby.value = []
    stop.value = null
    const current = target.value
    if (!current) {
      status.value = 'empty'
      return
    }
    const position = coordinatesOf(current)
    if (!position) {
      status.value = 'ready'
      return
    }

    const request = new AbortController()
    controller = request
    status.value = 'loading'
    try {
      nearby.value = await places.stopsNear(position, request.signal)
      stop.value = nearby.value[0] ?? null
      status.value = stop.value ? 'ready' : 'no-stop'
    } catch {
      if (!request.signal.aborted) status.value = 'failed'
    }
  }

  watch(target, () => void load())
  onScopeDispose(() => {
    controller?.abort()
  })

  const place = computed(() =>
    target.value && status.value === 'ready' ? placeOf(target.value, stop.value) : null,
  )

  return { target, nearby, stop, status, place, retry: load }
}

/**
 * Start and destination of a trip planned once, without a route. Nothing of it is stored: the
 * trip is gone as soon as the user leaves planning.
 */
export function useQuickTrip() {
  const { location } = useServices()
  const origin = useQuickEnd()
  const destination = useQuickEnd()

  const ends = computed((): Endpoints | null => {
    const [start, end] = [origin.place.value, destination.place.value]
    return start && end ? { origin: start, destination: end, buffer: DEFAULT_BUFFER } : null
  })

  function swap(): void {
    ;[origin.target.value, destination.target.value] = [
      destination.target.value,
      origin.target.value,
    ]
  }

  /** Starts at the position, named as given. It stays on the device apart from a rounded one. */
  async function startHere(name: string): Promise<LocationResult['kind']> {
    const result = await location.current()
    if (result.kind === 'found') {
      origin.target.value = { kind: 'position', name, coordinates: result.coordinates }
    }
    return result.kind
  }

  return { origin, destination, ends, swap, startHere }
}

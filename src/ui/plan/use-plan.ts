import { type Ref, onScopeDispose, ref, shallowRef, watch } from 'vue'

import { type Plan, type PlanRequest, planTrips } from '@/application/planning'
import type { Endpoints } from '@/domain/route'
import type { Duration } from '@/domain/time'

import { useServices } from '../services'

export interface PlanInput {
  readonly ends: Endpoints
  /** Names of the lines the user prefers. An empty list accepts every line. */
  readonly preferredLines: readonly string[]
  readonly request: PlanRequest
}

/**
 * Plans trips whenever the input changes. Changes in quick succession, such as turning the
 * wheels of a time picker, lead to one request for the last of them.
 */
export function usePlan(input: Ref<PlanInput | null>, delay: Duration = 300) {
  const { timetable } = useServices()
  const plan = shallowRef<Plan | null>(null)
  const status = ref<'loading' | 'done' | 'failed'>('loading')
  let timer: ReturnType<typeof setTimeout> | undefined
  let controller: AbortController | null = null

  async function run(): Promise<void> {
    clearTimeout(timer)
    controller?.abort()
    const current = input.value
    if (!current) return

    const request = new AbortController()
    controller = request
    status.value = 'loading'
    try {
      plan.value = await planTrips(
        timetable,
        current.ends,
        current.preferredLines,
        current.request,
        request.signal,
      )
      status.value = 'done'
    } catch {
      if (!request.signal.aborted) status.value = 'failed'
    }
  }

  watch(input, () => {
    clearTimeout(timer)
    timer = setTimeout(() => void run(), delay)
  })
  void run()

  onScopeDispose(() => {
    clearTimeout(timer)
    controller?.abort()
  })

  return { plan, status, retry: run }
}

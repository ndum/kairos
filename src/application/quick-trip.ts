import type { Coordinates } from '@/domain/geo'
import type { Place, StopRef } from '@/domain/route'

import type { PlaceFinder } from './place-finder'
import { MIN_PLACE_QUERY_LENGTH } from './place-finder'
import type { FoundPlace } from './ports/place-search'
import type { StopSearch } from './stop-search'

/** One end of a quick trip: a stop, a place found by address or company, or the position. */
export type QuickTarget =
  | { readonly kind: 'stop'; readonly stop: StopRef }
  | { readonly kind: 'place'; readonly place: FoundPlace }
  | { readonly kind: 'position'; readonly name: string; readonly coordinates: Coordinates }

/** Stops offered per search next to the places. */
const STOPS_PER_SEARCH = 5

export const quickTargetName = (target: QuickTarget): string => {
  if (target.kind === 'stop') return target.stop.name
  if (target.kind === 'place') return target.place.name
  return target.name
}

/**
 * Searches stops and places at once, stops first. Places need a longer text, and the search
 * fails only when both sources fail.
 */
export async function findQuickTargets(
  stops: Pick<StopSearch, 'find'>,
  places: Pick<PlaceFinder, 'find'>,
  text: string,
  signal?: AbortSignal,
): Promise<QuickTarget[]> {
  const askPlaces = text.trim().length >= MIN_PLACE_QUERY_LENGTH
  const [foundStops, foundPlaces] = await Promise.allSettled([
    stops.find(text, signal),
    askPlaces ? places.find(text, signal) : Promise.resolve([]),
  ])
  signal?.throwIfAborted()
  if (foundStops.status === 'rejected' && foundPlaces.status === 'rejected') {
    throw new Error('Neither stops nor places could be searched.', { cause: foundStops.reason })
  }

  const stopTargets =
    foundStops.status === 'fulfilled'
      ? foundStops.value
          .slice(0, STOPS_PER_SEARCH)
          .map((stop): QuickTarget => ({ kind: 'stop', stop }))
      : []
  const placeTargets =
    foundPlaces.status === 'fulfilled'
      ? foundPlaces.value.map((place): QuickTarget => ({ kind: 'place', place }))
      : []
  return [...stopTargets, ...placeTargets]
}

/** No stop lies near the place, so no trip can start or end there. */
export class NoStopNearby extends Error {
  constructor() {
    super('No stop lies near the place.')
    this.name = 'NoStopNearby'
  }
}

/**
 * The place of a quick trip. A stop is used as it is. Around a place or the position, the two
 * closest stops are taken with the walk to each, and planning picks whichever is faster.
 */
export async function placeOf(
  target: QuickTarget,
  places: Pick<PlaceFinder, 'stopsNear'>,
  signal?: AbortSignal,
): Promise<Place> {
  if (target.kind === 'stop') return { name: target.stop.name, stop: target.stop, walk: 0 }

  const coordinates = target.kind === 'place' ? target.place.coordinates : target.coordinates
  const [closest, next] = await places.stopsNear(coordinates, signal)
  if (!closest) throw new NoStopNearby()
  return {
    name: quickTargetName(target),
    stop: closest.stop,
    walk: closest.walk,
    ...(next && { secondStop: { stop: next.stop, walk: next.walk } }),
    coordinates,
  }
}

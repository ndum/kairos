import type { Coordinates } from '@/domain/geo'
import type { Place, StopRef } from '@/domain/route'

import { MIN_PLACE_QUERY_LENGTH, type NearbyStop, type PlaceFinder } from './place-finder'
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

/** Where to look for stops around a target. A stop needs no search, so it has none. */
export const coordinatesOf = (target: QuickTarget): Coordinates | null => {
  if (target.kind === 'stop') return null
  return target.kind === 'place' ? target.place.coordinates : target.coordinates
}

/**
 * The place of a quick trip. A stop is used as it is. A place or the position needs the stop
 * the user chose among those nearby, with the walk to it.
 */
export function placeOf(target: QuickTarget, chosen: NearbyStop | null): Place | null {
  if (target.kind === 'stop') return { name: target.stop.name, stop: target.stop, walk: 0 }
  if (!chosen) return null
  return {
    name: quickTargetName(target),
    stop: chosen.stop,
    walk: chosen.walk,
    coordinates: target.kind === 'place' ? target.place.coordinates : target.coordinates,
  }
}

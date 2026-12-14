import { describe, expect, it, vi } from 'vitest'

import type { StopRef } from '@/domain/route'
import { minutes } from '@/domain/time'

import type { NearbyStop } from './place-finder'
import type { FoundPlace } from './ports/place-search'
import { type QuickTarget, coordinatesOf, findQuickTargets, placeOf } from './quick-trip'

const stop = (name: string): StopRef => ({ id: name, name })

const messeplatz: FoundPlace = {
  name: 'Messeplatz 1, 4058 Basel',
  kind: 'address',
  coordinates: { latitude: 47.5636, longitude: 7.6002 },
}

const nearby = (name: string, walk: number): NearbyStop => ({
  stop: stop(name),
  distance: walk * 80,
  walk: minutes(walk),
})

const answer = <T>(value: T[] | Error) =>
  vi.fn(() => (value instanceof Error ? Promise.reject(value) : Promise.resolve(value)))

describe('findQuickTargets', () => {
  it('lists stops before places', async () => {
    const stops = { find: answer([stop('Basel SBB'), stop('Basel Bad Bf')]) }
    const places = { find: answer([messeplatz]) }

    const targets = await findQuickTargets(stops, places, 'Basel')

    expect(targets).toEqual([
      { kind: 'stop', stop: stop('Basel SBB') },
      { kind: 'stop', stop: stop('Basel Bad Bf') },
      { kind: 'place', place: messeplatz },
    ])
  })

  it('asks for places only from three characters on', async () => {
    const stops = { find: answer([stop('Aarau')]) }
    const places = { find: answer([messeplatz]) }

    expect(await findQuickTargets(stops, places, 'Aa')).toEqual([
      { kind: 'stop', stop: stop('Aarau') },
    ])
    expect(places.find).not.toHaveBeenCalled()
  })

  it('keeps the stops when the places fail, and the other way round', async () => {
    const failing = { find: answer<never>(new Error('offline')) }

    expect(await findQuickTargets({ find: answer([stop('Liestal')]) }, failing, 'Liestal')).toEqual(
      [{ kind: 'stop', stop: stop('Liestal') }],
    )
    expect(await findQuickTargets(failing, { find: answer([messeplatz]) }, 'Messe')).toEqual([
      { kind: 'place', place: messeplatz },
    ])
  })

  it('fails when both sources fail', async () => {
    const failing = { find: answer<never>(new Error('offline')) }

    await expect(findQuickTargets(failing, failing, 'Basel')).rejects.toThrow()
  })
})

describe('coordinatesOf', () => {
  it('needs no search around a stop', () => {
    expect(coordinatesOf({ kind: 'stop', stop: stop('Liestal') })).toBeNull()
  })

  it('searches around a place and around the position', () => {
    expect(coordinatesOf({ kind: 'place', place: messeplatz })).toEqual(messeplatz.coordinates)
    expect(
      coordinatesOf({ kind: 'position', name: 'Standort', coordinates: messeplatz.coordinates }),
    ).toEqual(messeplatz.coordinates)
  })
})

describe('placeOf', () => {
  it('takes a stop as it is, without a walk', () => {
    expect(placeOf({ kind: 'stop', stop: stop('Liestal') }, null)).toEqual({
      name: 'Liestal',
      stop: stop('Liestal'),
      walk: 0,
    })
  })

  it('takes the chosen stop near a place with its walk', () => {
    const place = placeOf({ kind: 'place', place: messeplatz }, nearby('Badischer Bahnhof', 7))

    expect(place).toEqual({
      name: messeplatz.name,
      stop: stop('Badischer Bahnhof'),
      walk: minutes(7),
      coordinates: messeplatz.coordinates,
    })
  })

  it('names the position as asked', () => {
    const target: QuickTarget = {
      kind: 'position',
      name: 'Standort',
      coordinates: messeplatz.coordinates,
    }

    expect(placeOf(target, nearby('Messeplatz', 3))?.name).toBe('Standort')
  })

  it('has no place yet while no stop is chosen', () => {
    expect(placeOf({ kind: 'place', place: messeplatz }, null)).toBeNull()
  })
})

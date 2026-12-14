import { describe, expect, it, vi } from 'vitest'

import type { StopRef } from '@/domain/route'
import { minutes } from '@/domain/time'

import type { NearbyStop } from './place-finder'
import type { FoundPlace } from './ports/place-search'
import { NoStopNearby, type QuickTarget, findQuickTargets, placeOf } from './quick-trip'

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

describe('placeOf', () => {
  it('takes a stop as it is, without a walk', async () => {
    const stopsNear = vi.fn()

    const place = await placeOf({ kind: 'stop', stop: stop('Liestal') }, { stopsNear })

    expect(place).toEqual({ name: 'Liestal', stop: stop('Liestal'), walk: 0 })
    expect(stopsNear).not.toHaveBeenCalled()
  })

  it('takes the two closest stops around a place with their walks', async () => {
    const stopsNear = answer([nearby('Messeplatz', 2), nearby('Badischer Bahnhof', 7)])

    const place = await placeOf({ kind: 'place', place: messeplatz }, { stopsNear })

    expect(stopsNear).toHaveBeenCalledWith(messeplatz.coordinates, undefined)
    expect(place).toEqual({
      name: messeplatz.name,
      stop: stop('Messeplatz'),
      walk: minutes(2),
      secondStop: { stop: stop('Badischer Bahnhof'), walk: minutes(7) },
      coordinates: messeplatz.coordinates,
    })
  })

  it('names the position as asked and works with a single stop', async () => {
    const target: QuickTarget = {
      kind: 'position',
      name: 'Standort',
      coordinates: messeplatz.coordinates,
    }

    const place = await placeOf(target, { stopsNear: answer([nearby('Messeplatz', 3)]) })

    expect(place.name).toBe('Standort')
    expect(place.secondStop).toBeUndefined()
  })

  it('fails when no stop lies nearby', async () => {
    const target: QuickTarget = { kind: 'place', place: messeplatz }

    await expect(placeOf(target, { stopsNear: answer([]) })).rejects.toBeInstanceOf(NoStopNearby)
  })
})

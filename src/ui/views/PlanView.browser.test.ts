import { afterEach, expect, test, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import type { TimetablePort } from '@/application/ports/timetable'
import { at, busLine, home, morningCommute, office, route, stop, trainLine } from '@/test/builders'
import { renderWithApp } from '@/test/render'

import PlanView from './PlanView.vue'

const commute = route('commute', 'Commute', [home, office], [trainLine('S1'), busLine('20')])

function timetable() {
  const findJourneys = vi
    .fn<TimetablePort['findJourneys']>()
    .mockResolvedValue([morningCommute('07:20'), morningCommute('07:35'), morningCommute('07:50')])
  return { findJourneys }
}

afterEach(() => {
  localStorage.clear()
})

test('starts with a free destination and asks for a route only when chosen', async () => {
  const screen = await renderWithApp(PlanView, { path: '/plan' })

  await expect.element(screen.getByRole('combobox', { name: 'Nach' })).toBeVisible()
  await screen.getByText('Meinen Routen').click()

  await expect
    .element(screen.getByRole('heading', { name: 'Zuerst eine Route anlegen' }))
    .toBeVisible()
})

test('plans once from the position to a stop found by name, without keeping the trip', async () => {
  const position = { latitude: 47.5596, longitude: 7.5886 }
  const source = {
    ...timetable(),
    stopsNear: vi
      .fn<TimetablePort['stopsNear']>()
      .mockResolvedValue([{ ...stop('Riverside'), coordinates: position }]),
    searchStops: vi.fn<TimetablePort['searchStops']>().mockResolvedValue([stop('Market Square')]),
  }
  const screen = await renderWithApp(PlanView, {
    path: '/plan',
    routes: [commute],
    timetable: source,
    location: { kind: 'found', coordinates: position },
  })

  await screen.getByText('Freiem Ziel').click()
  await screen.getByRole('button', { name: 'Mein Standort' }).click()
  await expect.element(screen.getByRole('combobox', { name: 'Von' })).toHaveValue('Mein Standort')
  await userEvent.fill(screen.getByRole('combobox', { name: 'Nach' }), 'Market')
  await screen.getByRole('option', { name: 'Market Square' }).click()

  await expect.element(screen.getByRole('article', { name: /07:09/ })).toBeVisible()
  expect(source.findJourneys).toHaveBeenLastCalledWith(
    expect.objectContaining({ from: stop('Riverside'), to: stop('Market Square') }),
    expect.any(AbortSignal),
  )
  await expect.element(screen.getByRole('button', { name: 'Merken' })).not.toBeInTheDocument()
})

test('offers the stops near an address and plans to the one chosen', async () => {
  const messeplatz = { latitude: 47.5636, longitude: 7.6002 }
  const source = {
    ...timetable(),
    searchStops: vi.fn<TimetablePort['searchStops']>().mockResolvedValue([stop('Riverside')]),
    stopsNear: vi.fn<TimetablePort['stopsNear']>().mockResolvedValue([
      { ...stop('Market Square'), coordinates: { latitude: 47.5638, longitude: 7.6004 } },
      { ...stop('Central'), coordinates: { latitude: 47.5662, longitude: 7.6031 } },
    ]),
  }
  const screen = await renderWithApp(PlanView, {
    path: '/plan',
    timetable: source,
    addresses: {
      searchPlaces: () =>
        Promise.resolve([
          { name: 'Messeplatz 1, 4058 Basel', kind: 'address', coordinates: messeplatz },
        ]),
    },
  })

  await userEvent.fill(screen.getByRole('combobox', { name: 'Von' }), 'Riverside')
  await screen.getByRole('option', { name: 'Riverside' }).click()
  await userEvent.fill(screen.getByRole('combobox', { name: 'Nach' }), 'Messeplatz 1')
  await screen.getByRole('option', { name: 'Messeplatz 1, 4058 Basel' }).click()

  const stops = screen.getByRole('group', { name: 'Aussteigen bei' })
  await expect.element(stops.getByRole('radio', { name: /Market Square/ })).toBeChecked()
  await stops.getByRole('radio', { name: /Central/ }).click()

  await expect
    .poll(() => source.findJourneys.mock.lastCall?.[0].to)
    .toEqual(expect.objectContaining({ name: 'Central' }))
})

test('says when the position cannot be used', async () => {
  const screen = await renderWithApp(PlanView, {
    path: '/plan',
    location: { kind: 'denied' },
  })

  await screen.getByRole('button', { name: 'Mein Standort' }).click()

  await expect
    .element(screen.getByRole('status').filter({ hasText: 'Kein Zugriff auf den Standort.' }))
    .toBeVisible()
})

test('plans trips from the next five minutes and recommends the first one', async () => {
  const source = timetable()
  const screen = await renderWithApp(PlanView, {
    path: '/plan',
    routes: [commute],
    timetable: source,
  })

  await expect.element(screen.getByLabelText('Uhrzeit')).toHaveValue('07:00')
  const first = screen.getByRole('article', { name: /07:09/ })
  await expect.element(first).toMatchTextContent(/Empfohlen/)
  await expect.element(screen.getByRole('article', { name: /07:24/ })).toBeVisible()
  expect(source.findJourneys).toHaveBeenCalledWith(
    expect.objectContaining({ at: at('07:11') }),
    expect.any(AbortSignal),
  )
})

test('plans by the time of arrival', async () => {
  const source = timetable()
  const screen = await renderWithApp(PlanView, {
    path: '/plan',
    routes: [commute],
    timetable: source,
  })

  await screen.getByText('Ankunft bis').click()
  await userEvent.fill(screen.getByLabelText('Uhrzeit'), '07:50')

  await expect
    .poll(() => {
      const query = source.findJourneys.mock.lastCall?.[0]
      return query && { at: new Date(query.at).toISOString(), arriveBy: query.arriveBy }
    })
    .toEqual({ at: new Date(at('07:45')).toISOString(), arriveBy: true })
  // The commutes arrive at 07:43 and 07:58, so only the first one, leaving at 07:09, is in time.
  await expect
    .element(screen.getByRole('article', { name: /07:09/ }))
    .toMatchTextContent(/Empfohlen/)
  await expect.element(screen.getByRole('article', { name: /07:24/ })).not.toBeInTheDocument()
})

test('pins a trip and shows its details', async () => {
  const screen = await renderWithApp(PlanView, {
    path: '/plan',
    routes: [commute],
    timetable: timetable(),
  })
  const first = screen.getByRole('article', { name: /07:09/ })

  await first.getByRole('button', { name: 'Merken' }).click()

  await expect.element(first).toMatchTextContent(/Gemerkt/)
  expect(screen.services.pins.load()).toMatchObject({ routeId: 'commute', direction: 'outbound' })

  await first.getByRole('button', { name: 'Details' }).click()
  const sheet = screen.getByRole('dialog', { name: 'Losgehen um 07:09' })
  await expect.element(sheet).toMatchTextContent(/Umsteigen in Central, Bus Station/)
  await sheet.getByRole('button', { name: 'Nicht mehr merken' }).click()
  expect(screen.services.pins.load()).toBeNull()
})

# Kairos

Kairos tells you when to leave the house to catch your train, bus or tram. It is a progressive web app for daily commuters in Switzerland: you set up the way between two places once, and from then on the app counts down the minutes until you have to walk out of the door, based on live timetable data, the walk to your stop and a small buffer. It runs at [kairos.ndum.ch](https://kairos.ndum.ch/).

[![CI](https://github.com/ndum/kairos/actions/workflows/ci.yml/badge.svg)](https://github.com/ndum/kairos/actions/workflows/ci.yml)
[![CodeQL](https://github.com/ndum/kairos/actions/workflows/codeql.yml/badge.svg)](https://github.com/ndum/kairos/actions/workflows/codeql.yml)
[![Coverage](https://img.shields.io/endpoint?url=https%3A%2F%2Fkairos.ndum.ch%2Fbadges%2Fcoverage.json)](https://github.com/ndum/kairos/actions/workflows/pages.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

## What it does

The board is the heart of the app. It shows the next connection of your route with a large countdown that turns from green to amber five minutes before you have to leave. Kairos always recommends the fastest connection: a trip that leaves earlier but does not arrive earlier is left out. When an earlier train is still within reach if you skip your buffer, a short hint says so. Late in the evening, a hint tells you when the next trip is the last one of the day, or that nothing runs any more until the morning. A small sign shows the weather when you leave, and a hint warns when rain or snow falls on the walk to the stop or from it. The other direction of the route is right next to it, one tap away.

Everything on the board is live. Delays of two minutes or more move the leave time, changed platforms stand out, and a trip on other lines that arrives earlier shows up as a hint. Every trip opens its details with the stops in between, the platforms, the train number and the operator. From there you can pin the trip, which then gets a countdown of its own, let the route prefer its lines, share the trip as text or add it to your calendar with a reminder at the time to leave. Trips that left within the last hour stay folded away below the next ones, in case you are on one of them. Shortly before you leave, Kairos remembers the trip you are heading for, so when you open the app on the way, a card shows when you arrive, with the current delays. It also shows your next change of vehicle with its platform and the time left to change, turns amber when a delay makes it tight and suggests the next connection from that stop when it no longer works. The planner finds connections for a given departure or arrival time. It also plans a trip once without a route: you enter a destination as a stop, an address or a company, start from your current location or any other place, and Kairos takes the stops nearby without storing anything.

A route connects two places, for example home and work. You find a place by its address, by the name of a company or with your current position, and Kairos suggests the stops nearby with an estimate of the walk to each. A place can have a second stop, for example a bus stop next to the station, and Kairos then takes whichever connection gets you there first. In the last step you decide whether Kairos always takes the fastest connection, which is the default, or sticks to one of the usual variants or to lines of your choice. For school or work with fixed times, a schedule per weekday tells Kairos by when you have to be there and from when you head back. On those days the board counts down to the last connection that still gets you there in time, lists the earlier ones as a fallback and switches to the way back at the end of the day. In the evening, a small card tells you when to leave on the next day of the schedule. Once saved, a new route goes straight to the board, or you add the next one right away. Routes can be shared with a link or a QR code, which never carry the positions of the places. Each route also shows how punctual its lines were on your own rides over the last two weeks, and warns about a line that is often late. Kairos keeps these delays only on your device.

With access to the location, Kairos opens the board in the direction that starts where you are, and the board tells you whether the location or the time of day decided. On a computer, the title of the tab or window counts down the minutes as well, and so does the icon of the installed app, even while other windows are in front. The app installs on the iPhone Home Screen and on the desktop, starts offline with the last data it has, can keep the screen awake and comes in German, English, French and Italian, light and dark, built to WCAG 2.2 AA.

## Screenshots

<p align="center">
  <img src="docs/screenshots/now-phone-light.jpg" alt="The board on an iPhone, counting down seven minutes until leaving for the IR 37, with the weather and a hint about rain on the last walk" width="260" />
  &nbsp;
  <img src="docs/screenshots/now-phone-dark.jpg" alt="The same board at night, in the dark appearance" width="260" />
</p>

![The board on a desktop screen, with the connection step by step, the trips after it and the other direction](docs/screenshots/now-desktop-light.jpg)

![Planning by departure time on a desktop screen at night](docs/screenshots/plan-desktop-dark.jpg)

The screenshots use recorded timetable data and a made-up forecast, and are captured from the production build with `npm run docs:screenshots`.

## How the leave time is computed

For every connection Kairos works backwards from the departure of the first vehicle:

```text
leave time = departure − walk to the stop − buffer
```

The walk to the stop is the walking time between the place and the stop the connection starts at, plus any walk the timetable adds before the first vehicle. For a place with two stops, Kairos asks the timetable for every pair of stops and compares all connections together. The buffer belongs to the route and is three minutes unless you change it. The arrival includes the walk from the last stop to the place.

From the next connections, the board picks its trips like this:

```mermaid
flowchart TD
    journeys[Next connections from the timetable] --> plan[Leave time and arrival at the places]
    plan --> lines{On the preferred lines?<br/>Without a choice, every line counts}
    lines -- no --> faster[Hint when one arrives earlier<br/>or replaces a cancelled trip]
    lines -- yes --> slower[Drop trips that leave earlier<br/>but arrive no earlier]
    slower --> reach{Reachable with the buffer?}
    reach -- yes --> main[Countdown for the first one,<br/>the next two below it]
    reach -- only without it --> tight[Hint above the countdown]
    reach -- no --> missed[Left out]
```

A schedule changes the starting point. With a time to arrive by, Kairos asks the timetable for the connections that arrive by then and counts down to the last one that is still reachable with the buffer, so you leave as late as possible. Once none is left, the board shows the next connections and says that they arrive too late. With a time for the way back, the board starts with the first connection you can reach after it. The schedule also picks the direction of the board: the way there until an hour after the arrival time, then the way back. The location of the device, if allowed, still comes first.

## Architecture

Kairos runs entirely in the browser and has no backend. Timetables, stops, companies and buildings come from [transport.opendata.ch](https://transport.opendata.ch), street addresses from the search service of [swisstopo](https://api3.geo.admin.ch) and the weather from [Open-Meteo](https://open-meteo.com). Routes, settings and the last known connections stay in the local storage of the device.

```mermaid
flowchart LR
    commuter([Commuter on iPhone or desktop])
    subgraph device[Browser or Home Screen web app]
        app[Kairos]
        storage[(Local storage)]
    end
    transport[transport.opendata.ch<br/>timetable, stops and places]
    swisstopo[api3.geo.admin.ch<br/>street addresses]
    weather[api.open-meteo.com<br/>weather at the stops]
    pages[GitHub Pages]

    commuter --> app
    app <--> storage
    app -- HTTPS, JSON --> transport
    app -- HTTPS, JSON --> swisstopo
    app -- HTTPS, JSON --> weather
    pages -- static files --> app
```

The code follows a hexagonal architecture. Dependencies point inwards, and ESLint fails the build when an import crosses a layer in the wrong direction.

```mermaid
flowchart TB
    ui[UI<br/>Vue components, views, stores and UI-only preferences]
    application[Application<br/>use cases, trip monitor, place finder, ports]
    domain[Domain<br/>leave times, urgency, trip selection, variants, walking estimate]
    infrastructure[Infrastructure<br/>Transport API, swisstopo and Open-Meteo adapters, storage, clock, location, calendar files]

    ui --> application
    ui --> domain
    application --> domain
    infrastructure --> application
    infrastructure --> domain
```

Finding a place is the only moment a position leaves the device, and then only rounded:

```mermaid
sequenceDiagram
    actor user as Commuter
    participant app as Kairos
    participant swisstopo as swisstopo
    participant transport as Transport API

    user->>app: types an address or a company
    par street addresses
        app->>swisstopo: search text
    and companies and buildings
        app->>transport: search text
    end
    app-->>user: places found
    user->>app: chooses a place
    app->>transport: stations near the position, rounded to about 100 m
    transport-->>app: stations with their positions
    app-->>user: closest stops with distance and walk from the exact position
    note over app: The exact position is only stored on the device
```

The board keeps itself up to date. It asks the timetable every 30 seconds while the leave time is less than 20 minutes away, every two minutes up to two hours before and every ten minutes otherwise. It pauses while the app is in the background and catches up as soon as it is visible again.

A few decisions shape the code. Kairos is a progressive web app, so one code base serves the iPhone and the desktop. Without a backend, hosting stays static and free, and nothing about the user is stored anywhere but on the device. The timetable and the place search sit behind ports, so another source could replace transport.opendata.ch without touching the domain. Preferences that only affect the interface, such as the theme, stay in the UI layer, while everything with a meaning for the domain goes through a port.

## Tech stack

| Area         | Choice                                                    |
| ------------ | --------------------------------------------------------- |
| Framework    | Vue 3.5, TypeScript 6 (strict)                            |
| Libraries    | Vue Router 5, Pinia 4, Vue I18n 11, VueUse 15, Valibot 1  |
| Build        | Vite 8                                                    |
| Styling      | Tailwind CSS 4, Geist, Tabler Icons                       |
| Offline      | vite-plugin-pwa with Workbox                              |
| QR codes     | lean-qr                                                   |
| Tests        | Vitest 5 (unit and browser mode), Playwright, axe-core    |
| Code quality | ESLint 10, typescript-eslint, eslint-plugin-vue, Prettier |
| Git hooks    | Lefthook, commitlint                                      |
| Hosting      | GitHub Pages with pull request previews                   |

## Getting started

Requirements: Node.js 24.11 or later (26 recommended) and npm 11.

```bash
npm ci
npx playwright install chromium webkit
npm run dev
```

To try the app on an iPhone in the same network, start the development server with a self-signed certificate and open the printed network address in Safari:

```bash
npm run dev:lan
```

## Scripts

| Script                     | Purpose                                                     |
| -------------------------- | ----------------------------------------------------------- |
| `npm run dev`              | Development server                                          |
| `npm run dev:lan`          | Development server over HTTPS in the local network          |
| `npm run build`            | Type check and production build                             |
| `npm run preview`          | Serve the production build                                  |
| `npm run lint`             | ESLint, including the architecture rules                    |
| `npm run format`           | Format all files with Prettier                              |
| `npm run format:check`     | Check the formatting without changing files                 |
| `npm run typecheck`        | Type check with vue-tsc                                     |
| `npm test`                 | Unit and component tests in watch mode                      |
| `npm run test:unit`        | Unit tests                                                  |
| `npm run test:coverage`    | Unit tests with coverage                                    |
| `npm run test:browser`     | Component tests in Chromium and WebKit                      |
| `npm run test:e2e`         | End-to-end tests on an iPhone profile and desktop Chrome    |
| `npm run test:contract`    | Contract tests against the real Transport API and swisstopo |
| `npm run check:size`       | Check the JavaScript budget of the production build         |
| `npm run docs:screenshots` | Capture the screenshots of this README                      |

## Project structure

```text
src/
├── domain/          Models and rules, plain TypeScript
├── application/     Use cases and ports
├── infrastructure/  Adapters for the timetable, the address search, storage, clock and location
├── ui/              Vue components, views and styles
└── main.ts          Composition root
e2e/                 Playwright tests, including the accessibility checks
scripts/             Build plugins, the bundle budget, the coverage badge and the screenshots
docs/screenshots/    Screenshots of this README
```

## Privacy and security

Kairos has no account, no tracking and no cookies. Routes and settings stay on the device. A shared link carries routes, but never the positions of places. To choose the direction of the board, the position of the device is only used on the device itself.

The place search sends what you type to swisstopo and to the Transport API. To find the stops near a place, including one taken from the current position, it sends the position rounded to about a hundred meters. The weather is asked for at the stops of a route, rounded to about a kilometre, never at the places themselves, and it can be switched off in the settings. The page comes with a strict Content Security Policy that allows connections to these three services only.

## Quality gates

Every pull request runs linting, formatting and type checks, unit tests with at least 90 percent coverage of the domain, application and infrastructure layers, component tests in Chromium and WebKit, end-to-end tests with accessibility checks, the JavaScript budget of 100 KB and a Lighthouse audit with a minimum score of 95 in every category. CodeQL scans every pull request and the whole code once a week. A nightly workflow runs the contract tests against the real services, and Dependabot keeps the dependencies current.

## Deployment

Pushes to `main` are published with GitHub Pages to [kairos.ndum.ch](https://kairos.ndum.ch/), together with the coverage figure behind the badge above. Every pull request gets a preview under `kairos.ndum.ch/pr-preview/pr-<number>/`, which is removed when the pull request is closed. The build consists of static files only and can be served from the root of any web server; `public/CNAME` names the domain for GitHub Pages.

## Contributing

Contributions are welcome. Please read the [contributing guide](CONTRIBUTING.md) and the [code of conduct](CODE_OF_CONDUCT.md).

## Data sources and credits

Timetable data: [opentransportdata.swiss](https://opentransportdata.swiss), provided through the [Transport API](https://transport.opendata.ch) of Opendata.ch. Companies and buildings: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, through the same API. Street addresses: © [swisstopo](https://www.swisstopo.admin.ch). Weather data: [Open-Meteo.com](https://open-meteo.com) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), based on the forecasts of national weather services such as MeteoSwiss.

The interface is set in [Geist](https://github.com/vercel/geist-font) under the [SIL Open Font License 1.1](public/licenses/geist-font.txt) and uses [Tabler Icons](https://tabler.io/icons) under the MIT License.

## License

[MIT](LICENSE) © Nicolas Dumermuth

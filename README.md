# svelte-weather-panel

English | [简体中文](./README.zh-CN.md)

[![CI](https://github.com/Darcy-1024/svelte-weather-panel/actions/workflows/ci.yml/badge.svg)](https://github.com/Darcy-1024/svelte-weather-panel/actions/workflows/ci.yml)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-FF6B35)](https://darcy-1024.github.io/svelte-weather-panel/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A standalone Svelte 5 weather panel, TypeScript client, and Vite demo.

👉 **[Try the Live Demo](https://darcy-1024.github.io/svelte-weather-panel/)**

- Query [UAPI weather](https://uapis.cn/docs/api-reference/get-misc-weather) by city or let UAPI estimate the city from the request IP. The demo does not request browser geolocation.
- Display current temperature, humidity, wind, and update time with bundled weather icons and Chinese labels.
- Keep automatic and manual city caches separate in browser storage. The demo reuses fresh data for 30 minutes and retains cached data if a refresh fails. With no cache, it shows an empty state and offers retry.
- Drive loads with a lifecycle controller (v0.2.0) that cancels superseded requests, ignores stale responses, and refreshes stale data when the page becomes visible again.

## Quick start

Requires Node.js 22.12+ on the 22.x line, or Node.js 24+.

```sh
pnpm install
pnpm dev
```

Open the URL printed by Vite. Try a city such as `广州`, then use the automatic-location button to return to the IP-based lookup. To see the empty state, open the demo in a fresh browser session with network access to UAPI disabled; restore access and select retry to run a live query.

`pnpm check` runs Svelte and TypeScript diagnostics. `npm test` runs the Node test suite (`node --test src/lib/*.test.ts`). `pnpm build` produces the static demo in `dist/`.

## Component props

Import `WeatherPanel` and the client helpers from `src/lib/index.ts`. The component renders the supplied state and emits lookup requests; the caller owns fetching and caching. See `src/App.svelte` for the integration.

| Prop | Type | Purpose |
| --- | --- | --- |
| `weather` | `Weather \| null` | Current weather; `null` shows the loading or empty state. |
| `weatherSavedAt` | `number \| undefined` | Cache timestamp in epoch milliseconds, when available. |
| `weatherBusy` | `boolean` | Marks a pending request and disables lookup controls. |
| `weatherError` | `string` | Error shown with a retry action; empty string hides it. |
| `selectedCity` | `string` | Manual city or empty string for automatic lookup. |
| `greetingTime` | `string` | Device-time label; empty string hides it. |
| `onLoadWeather` | `(city: string, force?: boolean) => void` | Handles lookup; retry and automatic location pass `force: true` to bypass the local cache. |

## Lifecycle controller (v0.2.0)

`createWeatherController` owns the load state machine for `WeatherPanel`. Pass an `onChange` callback that receives the latest `WeatherControllerState` (`weather`, `weatherSavedAt`, `weatherBusy`, `weatherError`, `selectedCity`).

```ts
import { createWeatherController, readSelectedCity } from './lib';

const controller = createWeatherController({
  onChange(state) {
    // Sync state into your component or store.
  },
});

void controller.loadWeather(readSelectedCity());

// Later, when unmounting:
controller.dispose();
```

- **Request cancellation** — Starting a new load aborts the previous in-flight request via its `AbortController`. `dispose()` also aborts any pending request.
- **Stale guard** — Only the most recently started request may update state. Late resolutions or rejections from superseded requests are ignored and never overwrite newer state or browser storage.
- **Cache-aware loads** — `loadWeather(city, force?)` trims and persists the selected city, reuses a cache entry younger than `CACHE_TTL` (30 minutes), and keeps showing cached data if a refresh fails. Pass `force: true` to bypass the cache.
- **Visibility refresh** — While the controller is alive, returning the document to `visible` triggers a background refresh when the cached data is missing or older than `CACHE_TTL`, unless a request is already pending.
- **Testability** — Inject a custom `fetcher` (same signature as `fetchWeather`) and `visibilityDocument` through the options; the controller removes its `visibilitychange` listener on `dispose()`.

## Client API

| Export | Purpose |
| --- | --- |
| `fetchWeather(city?, signal?)` | Fetch and validate current weather. Omit the city for automatic lookup; supports cancellation and an 8-second timeout. |
| `createWeatherController({ onChange, fetcher?, visibilityDocument? })` | Create the v0.2.0 lifecycle controller. Returns `{ loadWeather(city, force?), dispose() }`. |
| `WeatherControllerState` / `WeatherControllerOptions` | Public state and option types for the controller. |
| `readWeatherCache(city?)` / `writeWeatherCache(city, data)` | Read or write `{ data, savedAt }` in browser storage. Reads include stale entries so callers can use them after a failed request. |
| `CACHE_TTL` | Recommended freshness window in milliseconds (30 minutes). |
| `readSelectedCity()` / `saveSelectedCity(city)` | Read or save the manual selection; empty string represents automatic lookup. |
| `weatherIcon(description)` | Map a Chinese weather description to a `WeatherIcon` name. |
| `formatWindPower(power)` / `formatUpdatedAt(updatedAt, savedAt?, now?)` | Format the displayed wind force and update time. |
| `Weather`, `WeatherIcon` | Public weather data and icon-name types. |

Storage keys use the `svelte-weather-panel:` prefix (`svelte-weather-panel:cache:auto`, `svelte-weather-panel:cache:manual:<city>`, and `svelte-weather-panel:selected-city`). Requests go directly from the browser to UAPI; the browser's network path determines the IP that UAPI sees.

## Tests

```sh
npm test
```

The test suite uses the Node.js built-in test runner against `src/lib/*.test.ts`. It covers the weather client (`fetchWeather` parameter handling, validation, timeout and abort behavior, caching, formatting) and the lifecycle controller (cancellation, stale-response guards, forced refresh, visibility refresh, and disposal). No test network access is required.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the Issue → Branch → PR → CI workflow, and [CHANGELOG.md](CHANGELOG.md) for release history.

Extracted from [Darcy-1024/dcelysion-home](https://github.com/Darcy-1024/dcelysion-home). Released under the [MIT License](LICENSE).

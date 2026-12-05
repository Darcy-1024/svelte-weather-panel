# svelte-weather-panel

[![CI](https://github.com/Darcy-1024/svelte-weather-panel/actions/workflows/ci.yml/badge.svg)](https://github.com/Darcy-1024/svelte-weather-panel/actions/workflows/ci.yml)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-FF6B35)](https://darcy-1024.github.io/svelte-weather-panel/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A standalone Svelte 5 weather panel, TypeScript client, and Vite demo.

👉 **[Try the Live Demo](https://darcy-1024.github.io/svelte-weather-panel/)**

- Query [UAPI weather](https://uapis.cn/docs/api-reference/get-misc-weather) by city or let UAPI estimate the city from the request IP. The demo does not request browser geolocation.
- Display current temperature, humidity, wind, and update time with bundled weather icons and Chinese labels.
- Keep automatic and manual city caches separate in browser storage. The demo reuses fresh data for 30 minutes and retains cached data if a refresh fails. With no cache, it shows an empty state and offers retry.

## Quick start

Requires Node.js 22.12+ on the 22.x line, or Node.js 24+.

```sh
pnpm install
pnpm dev
```

Open the URL printed by Vite. Try a city such as `广州`, then use the automatic-location button to return to the IP-based lookup. To see the empty state, open the demo in a fresh browser session with network access to UAPI disabled; restore access and select retry to run a live query.

`pnpm check` runs Svelte and TypeScript diagnostics. `pnpm build` produces the static demo in `dist/`.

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

## Client API

| Export | Purpose |
| --- | --- |
| `fetchWeather(city?, signal?)` | Fetch and validate current weather. Omit the city for automatic lookup; supports cancellation and an 8-second timeout. |
| `readWeatherCache(city?)` / `writeWeatherCache(city, data)` | Read or write `{ data, savedAt }` in browser storage. Reads include stale entries so callers can use them after a failed request. |
| `CACHE_TTL` | Recommended freshness window in milliseconds (30 minutes). |
| `readSelectedCity()` / `saveSelectedCity(city)` | Read or save the manual selection; empty string represents automatic lookup. |
| `weatherIcon(description)` | Map a Chinese weather description to a `WeatherIcon` name. |
| `formatWindPower(power)` / `formatUpdatedAt(updatedAt, savedAt?, now?)` | Format the displayed wind force and update time. |
| `Weather`, `WeatherIcon` | Public weather data and icon-name types. |

Storage keys use the `svelte-weather-panel:` prefix. Requests go directly from the browser to UAPI; the browser's network path determines the IP that UAPI sees.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the Issue → Branch → PR → CI workflow.

Extracted from [Darcy-1024/dcelysion-home](https://github.com/Darcy-1024/dcelysion-home). Released under the [MIT License](LICENSE).

# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] - 2026-12-18

### Added

- `createWeatherController` lifecycle controller that manages `WeatherControllerState` updates for the weather panel.
- Request cancellation via `AbortController`: `fetchWeather` accepts an optional `AbortSignal` with an 8-second timeout, and starting a new load or calling `dispose()` aborts any in-flight controller request.
- Stale-response guard so late results from superseded requests are ignored and cannot overwrite newer state or cache.
- Visibility refresh: returning the document to `visible` refreshes missing or expired cache data when no request is pending.
- Unit tests for the weather client (`src/lib/weather.test.ts`) and lifecycle controller (`src/lib/weather-controller.test.ts`), run with `npm test`.
- CI test step executing `npm test` before the production build.
- Simplified Chinese README (`README.zh-CN.md`) with a language switcher.

### Changed

- Bumped package version to `0.2.0` and documented the controller, tests, and cache keys in `README.md`.

## [0.1.0]

### Added

- Initial release of `svelte-weather-panel` extracted from `dcelysion-home`.
- `WeatherPanel` Svelte 5 component, UAPI weather client, cache helpers, weather icons, and formatting utilities.
- Vite demo site, CI check workflow, and GitHub Pages deployment.

[0.2.0]: https://github.com/Darcy-1024/svelte-weather-panel/releases/tag/v0.2.0
[0.1.0]: https://github.com/Darcy-1024/svelte-weather-panel/releases/tag/v0.1.0

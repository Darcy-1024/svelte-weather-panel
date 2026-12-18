# svelte-weather-panel

[English](./README.md) | 简体中文

[![CI](https://github.com/Darcy-1024/svelte-weather-panel/actions/workflows/ci.yml/badge.svg)](https://github.com/Darcy-1024/svelte-weather-panel/actions/workflows/ci.yml)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-FF6B35)](https://darcy-1024.github.io/svelte-weather-panel/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

一个独立的 Svelte 5 天气面板、TypeScript 客户端与 Vite 演示站点。

👉 **[在线演示](https://darcy-1024.github.io/svelte-weather-panel/)**

- 按城市查询 [UAPI 天气](https://uapis.cn/docs/api-reference/get-misc-weather)，或交由 UAPI 根据请求 IP 估算城市。演示站点不会请求浏览器定位权限。
- 展示当前温度、湿度、风力和更新时间，内置天气图标与中文文案。
- 自动定位与手动城市的缓存分别保存于浏览器存储。演示站点会复用 30 分钟内的新鲜数据，刷新失败时保留上次缓存；无缓存时显示空状态并提供重试。
- 使用生命周期控制器（v0.2.0）驱动加载：取消被替代的旧请求、忽略过期响应，并在页面重新可见且缓存过期时自动刷新。

## 快速开始

需要 Node.js 22.x 系列 22.12+，或 Node.js 24+。

```sh
pnpm install
pnpm dev
```

打开 Vite 输出的地址。可尝试输入城市如 `广州`，再点击自动定位按钮恢复按 IP 查询。若要查看空状态，请在没有 UAPI 网络访问的浏览器新会话中打开演示站点；恢复网络后点击重试即可发起实时查询。

`pnpm check` 运行 Svelte 与 TypeScript 诊断。`npm test` 运行 Node 测试套件（`node --test src/lib/*.test.ts`）。`pnpm build` 在 `dist/` 生成静态演示站点。

## 组件属性

从 `src/lib/index.ts` 导入 `WeatherPanel` 与客户端工具函数。组件只负责渲染传入状态并发出查询请求，请求与缓存由调用方负责。集成示例见 `src/App.svelte`。

| 属性 | 类型 | 说明 |
| --- | --- | --- |
| `weather` | `Weather \| null` | 当前天气；为 `null` 时显示加载或空状态。 |
| `weatherSavedAt` | `number \| undefined` | 缓存时间戳（毫秒），可用时提供。 |
| `weatherBusy` | `boolean` | 标记请求进行中，并禁用查询控件。 |
| `weatherError` | `string` | 与重试操作一同显示的错误；空字符串时不显示。 |
| `selectedCity` | `string` | 手动选择的城市；空字符串表示自动定位。 |
| `greetingTime` | `string` | 设备时间文案；空字符串时不显示。 |
| `onLoadWeather` | `(city: string, force?: boolean) => void` | 处理查询；重试与自动定位传入 `force: true` 以绕过本地缓存。 |

## 生命周期控制器（v0.2.0）

`createWeatherController` 负责管理 `WeatherPanel` 的加载状态机。传入 `onChange` 回调，接收最新的 `WeatherControllerState`（`weather`、`weatherSavedAt`、`weatherBusy`、`weatherError`、`selectedCity`）。

```ts
import { createWeatherController, readSelectedCity } from './lib';

const controller = createWeatherController({
  onChange(state) {
    // 将状态同步到组件或 store。
  },
});

void controller.loadWeather(readSelectedCity());

// 卸载时释放：
controller.dispose();
```

- **请求取消** — 发起新加载时，会通过 `AbortController` 中止上一个进行中的请求；`dispose()` 也会中止未完成的请求。
- **过期响应保护** — 只有最近启动的请求才能更新状态。被替代请求的延迟成功或失败结果都会被忽略，不会覆盖较新的状态或浏览器缓存。
- **缓存感知加载** — `loadWeather(city, force?)` 会裁剪并保存所选城市，复用未超过 `CACHE_TTL`（30 分钟）的缓存；刷新失败时继续显示缓存数据。传入 `force: true` 可绕过缓存。
- **可见性刷新** — 控制器存活期间，当文档重新变为 `visible` 且缓存缺失或超过 `CACHE_TTL` 时，会在没有进行中请求的前提下触发后台刷新。
- **便于测试** — 可通过选项注入自定义 `fetcher`（签名与 `fetchWeather` 相同）和 `visibilityDocument`；`dispose()` 会移除 `visibilitychange` 监听器。

## 客户端 API

| 导出 | 说明 |
| --- | --- |
| `fetchWeather(city?, signal?)` | 获取并校验当前天气。省略城市即自动定位；支持取消与 8 秒超时。 |
| `createWeatherController({ onChange, fetcher?, visibilityDocument? })` | 创建 v0.2.0 生命周期控制器，返回 `{ loadWeather(city, force?), dispose() }`。 |
| `WeatherControllerState` / `WeatherControllerOptions` | 控制器的公开状态与选项类型。 |
| `readWeatherCache(city?)` / `writeWeatherCache(city, data)` | 在浏览器存储中读写 `{ data, savedAt }`。读取会返回过期条目，供请求失败后继续展示。 |
| `CACHE_TTL` | 建议的新鲜度窗口（毫秒，30 分钟）。 |
| `readSelectedCity()` / `saveSelectedCity(city)` | 读取或保存手动选择；空字符串表示自动定位。 |
| `weatherIcon(description)` | 将中文天气描述映射为 `WeatherIcon` 名称。 |
| `formatWindPower(power)` / `formatUpdatedAt(updatedAt, savedAt?, now?)` | 格式化显示的风力与更新时间。 |
| `Weather`, `WeatherIcon` | 公开的天气数据与图标名称类型。 |

存储键使用 `svelte-weather-panel:` 前缀（`svelte-weather-panel:cache:auto`、`svelte-weather-panel:cache:manual:<city>` 以及 `svelte-weather-panel:selected-city`）。请求由浏览器直接发往 UAPI，UAPI 看到的 IP 取决于浏览器的网络出口。

## 测试

```sh
npm test
```

测试套件基于 Node.js 内置测试运行器，执行 `src/lib/*.test.ts`。覆盖天气客户端（`fetchWeather` 参数处理、数据校验、超时与取消、缓存、格式化）以及生命周期控制器（请求取消、过期响应保护、强制刷新、可见性刷新与释放）。测试无需真实网络访问。

## 贡献

Issue → 分支 → PR → CI 流程见 [CONTRIBUTING.md](CONTRIBUTING.md)，版本历史见 [CHANGELOG.md](CHANGELOG.md)。

本项目提取自 [Darcy-1024/dcelysion-home](https://github.com/Darcy-1024/dcelysion-home)，基于 [MIT License](LICENSE) 发布。

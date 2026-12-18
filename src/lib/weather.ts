export type Weather = {
  city: string;
  description: string;
  temperature: number;
  humidity: number;
  windDirection: string;
  windPower: string;
  updatedAt: string;
};

export const CACHE_TTL = 30 * 60 * 1000;
const TIMEOUT = 8000;
const SELECTED_CITY_KEY = 'svelte-weather-panel:selected-city';

function cacheKey(city?: string): string {
  const name = city?.trim();
  return `svelte-weather-panel:cache:${name ? `manual:${encodeURIComponent(name)}` : 'auto'}`;
}

function isWeather(value: unknown): value is Weather {
  if (!value || typeof value !== 'object') return false;
  const data = value as Record<string, unknown>;
  return ['city', 'description', 'windDirection', 'windPower', 'updatedAt'].every(
    (key) => typeof data[key] === 'string' && (data[key] as string).trim().length > 0,
  ) && typeof data.temperature === 'number' && Number.isFinite(data.temperature) &&
    typeof data.humidity === 'number' && Number.isFinite(data.humidity) &&
    data.humidity >= 0 && data.humidity <= 100;
}

function parseWeather(raw: unknown): Weather {
  if (!raw || typeof raw !== 'object') throw new Error('天气数据格式异常');
  const value = raw as Record<string, unknown>;
  const data = {
    city: value.city,
    description: value.weather,
    temperature: value.temperature,
    humidity: value.humidity,
    windDirection: value.wind_direction,
    windPower: value.wind_power,
    updatedAt: value.report_time,
  };
  if (!isWeather(data)) throw new Error('天气数据格式异常');
  return data;
}

export async function fetchWeather(city?: string, signal?: AbortSignal): Promise<Weather> {
  const url = new URL('https://uapis.cn/api/v1/misc/weather');
  const name = city?.trim();
  if (name) url.searchParams.set('city', name);

  const timeout = AbortSignal.timeout(TIMEOUT);
  const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
  try {
    const response = await fetch(url, { signal: requestSignal });
    if (!response.ok) throw new Error(`天气服务暂时不可用（${response.status}）`);
    return parseWeather(await response.json());
  } catch (error) {
    if (requestSignal.aborted) {
      throw new Error(timeout.aborted && requestSignal.reason === timeout.reason
        ? '天气请求超时，请稍后重试'
        : '天气请求已取消', { cause: error });
    }
    if (error instanceof SyntaxError) throw new Error('天气数据格式异常', { cause: error });
    if (error instanceof TypeError) throw new Error('天气加载失败，请检查网络后重试', { cause: error });
    throw error;
  }
}

export function readWeatherCache(city?: string): { data: Weather; savedAt: number } | null {
  try {
    const raw = localStorage.getItem(cacheKey(city));
    if (!raw) return null;
    const cached: unknown = JSON.parse(raw);
    if (!cached || typeof cached !== 'object') return null;
    const value = cached as Record<string, unknown>;
    if (!isWeather(value.data) || typeof value.savedAt !== 'number' ||
      !Number.isFinite(value.savedAt) || value.savedAt <= 0 || value.savedAt > Date.now()) return null;
    return { data: value.data, savedAt: value.savedAt };
  } catch {
    // Blocked storage or invalid JSON should not prevent a live request.
    return null;
  }
}

export function writeWeatherCache(city: string | undefined, data: Weather): void {
  try {
    localStorage.setItem(cacheKey(city), JSON.stringify({ data, savedAt: Date.now() }));
  } catch { /* Storage may be disabled or full. */ }
}

export function readSelectedCity(): string {
  try { return localStorage.getItem(SELECTED_CITY_KEY)?.trim() ?? ''; }
  catch { return ''; }
}

export function saveSelectedCity(city: string): void {
  try { localStorage.setItem(SELECTED_CITY_KEY, city.trim()); }
  catch { /* Storage is optional. */ }
}

export type WeatherControllerState = {
  weather: Weather | null;
  weatherSavedAt: number | undefined;
  weatherBusy: boolean;
  weatherError: string;
  selectedCity: string;
};

export type WeatherControllerOptions = {
  onChange: (state: WeatherControllerState) => void;
  fetcher?: typeof fetchWeather;
  visibilityDocument?: Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'>;
};

export function createWeatherController({
  onChange,
  fetcher = fetchWeather,
  visibilityDocument = typeof document === 'undefined' ? undefined : document,
}: WeatherControllerOptions) {
  let state: WeatherControllerState = {
    weather: null,
    weatherSavedAt: undefined,
    weatherBusy: false,
    weatherError: '',
    selectedCity: '',
  };
  let activeRequest: AbortController | undefined;
  let disposed = false;

  function update(next: Partial<WeatherControllerState>): void {
    state = { ...state, ...next };
    onChange(state);
  }

  async function loadWeather(city: string, force = false): Promise<void> {
    if (disposed) return;
    const previousRequest = activeRequest;
    activeRequest = undefined;
    previousRequest?.abort();

    city = city.trim();
    saveSelectedCity(city);
    let cached = readWeatherCache(city);
    // Keep the latest same-city result even when browser storage is unavailable.
    if (city === state.selectedCity && state.weather && state.weatherSavedAt !== undefined &&
      (!cached || cached.savedAt < state.weatherSavedAt)) {
      cached = { data: state.weather, savedAt: state.weatherSavedAt };
    }

    const needsRequest = force || !cached || Date.now() - cached.savedAt >= CACHE_TTL;
    const request = needsRequest ? new AbortController() : undefined;
    activeRequest = request;
    update({
      selectedCity: city,
      weather: cached?.data ?? null,
      weatherSavedAt: cached?.savedAt,
      weatherError: '',
      weatherBusy: needsRequest,
    });
    if (!request || activeRequest !== request) return;

    try {
      const data = await fetcher(city, request.signal);
      if (activeRequest !== request) return;
      const savedAt = Date.now();
      writeWeatherCache(city, data);
      update({ weather: data, weatherSavedAt: savedAt });
    } catch (error) {
      if (activeRequest !== request) return;
      let message = error instanceof Error ? error.message : String(error);
      if (cached) message += '。正在显示上次的天气。';
      update({ weatherError: message });
    } finally {
      if (activeRequest === request) {
        activeRequest = undefined;
        update({ weatherBusy: false });
      }
    }
  }

  function handleVisibilityChange(): void {
    if (visibilityDocument?.visibilityState !== 'visible' || activeRequest) return;
    if (state.weatherSavedAt === undefined || Date.now() - state.weatherSavedAt >= CACHE_TTL) {
      void loadWeather(state.selectedCity);
    }
  }

  visibilityDocument?.addEventListener('visibilitychange', handleVisibilityChange);

  function dispose(): void {
    disposed = true;
    visibilityDocument?.removeEventListener('visibilitychange', handleVisibilityChange);
    const request = activeRequest;
    activeRequest = undefined;
    request?.abort();
  }

  return { loadWeather, dispose };
}

export type WeatherIcon =
  | 'weather-sun'
  | 'weather-partly-cloudy'
  | 'weather-cloudy'
  | 'weather-rain'
  | 'weather-thunder'
  | 'weather-snow'
  | 'weather-fog';

export function weatherIcon(description: string): WeatherIcon {
  if (/雷/.test(description)) return 'weather-thunder';
  if (/雪/.test(description)) return 'weather-snow';
  if (/雨/.test(description)) return 'weather-rain';
  if (/雾|霾|沙|尘/.test(description)) return 'weather-fog';
  if (/多云/.test(description)) return 'weather-partly-cloudy';
  if (/阴|云/.test(description)) return 'weather-cloudy';
  if (/晴/.test(description)) return 'weather-sun';
  return 'weather-cloudy';
}

export function formatWindPower(power: string): string {
  const trimmed = power.trim();
  return /^\d+(?:\s*[-~～]\s*\d+)?$/.test(trimmed) ? `${trimmed.replace(/\s+/g, '')}级` : trimmed;
}

export function formatUpdatedAt(updatedAt: string, savedAt?: number, now = new Date()): string {
  const trimmed = updatedAt.trim();
  const match = trimmed.match(/^(?:(\d{4}-\d{2}-\d{2})[T\s]+)?(\d{1,2}:\d{2})(?::\d{2})?$/);
  const date = match?.[1];
  const saved = savedAt === undefined ? undefined : new Date(savedAt);
  const pad = (value: number) => String(value).padStart(2, '0');
  const day = date
    ? (new Date(`${date}T00:00:00`).toDateString() !== now.toDateString() ? date.slice(5) : '')
    : (saved && saved.toDateString() !== now.toDateString() ? `${pad(saved.getMonth() + 1)}-${pad(saved.getDate())}` : '');
  if (match) return `${day ? `${day} ` : ''}${match[2].padStart(5, '0')} 更新`;
  if (day && saved) return `${day} ${pad(saved.getHours())}:${pad(saved.getMinutes())} 更新`;
  return /更新|发布/.test(trimmed) ? trimmed : `更新于 ${trimmed}`;
}

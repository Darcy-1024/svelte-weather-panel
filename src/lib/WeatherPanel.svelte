<script lang="ts">
  import Icon from './Icon.svelte';
  import { formatUpdatedAt, formatWindPower, weatherIcon, type Weather } from './weather';

  let {
    weather,
    weatherSavedAt,
    weatherBusy,
    weatherError,
    selectedCity,
    greetingTime,
    onLoadWeather,
  }: {
    weather: Weather | null;
    weatherSavedAt: number | undefined;
    weatherBusy: boolean;
    weatherError: string;
    selectedCity: string;
    greetingTime: string;
    onLoadWeather: (city: string, force?: boolean) => void;
  } = $props();

  const cityId = $props.id();
  let cityInput = $state('');
  $effect(() => {
    cityInput = selectedCity;
  });
</script>

<section class="panel" aria-label="当前天气" lang="zh-CN">
  <div class="overview" aria-live="polite">
    {#if weather}
      <div class="location">
        <Icon name="pin" size={16} />
        <strong>{weather.city}</strong>
        {#if greetingTime}
          <span class="meta" title="设备时间">· {greetingTime}</span>
        {/if}
        {#if selectedCity}
          <small class="meta">手动选择</small>
        {/if}
      </div>
      <div class="current">
        <div>
          <span class="temperature">{weather.temperature}<sup>°C</sup></span>
          <p>{weather.description}</p>
        </div>
        <span class="condition"><Icon name={weatherIcon(weather.description)} size={52} /></span>
      </div>
      <dl class="details">
        <div>
          <dt><Icon name="drop" size={17} /> 湿度</dt>
          <dd>{weather.humidity}%</dd>
        </div>
        <div>
          <dt><Icon name="wind" size={17} /> {weather.windDirection}</dt>
          <dd>{formatWindPower(weather.windPower)}</dd>
        </div>
      </dl>
      <p class="meta">{formatUpdatedAt(weather.updatedAt, weatherSavedAt)}</p>
    {:else}
      <div class="empty">
        <span class="condition"><Icon name="weather-sun" size={44} /></span>
        <p>{weatherBusy ? '正在看看窗外的天气…' : '暂时没有天气数据'}</p>
      </div>
    {/if}
  </div>

  {#if weatherError}
    <div class="notice">
      <span role="status">{weatherError}</span>
      <button class="text-button" type="button" onclick={() => onLoadWeather(selectedCity, true)} disabled={weatherBusy}>重试</button>
    </div>
  {/if}

  <form onsubmit={(event) => {
    event.preventDefault();
    const city = cityInput.trim();
    if (city) onLoadWeather(city);
  }}>
    <label for={cityId}>切换城市</label>
    <div class="input-row">
      <input id={cityId} bind:value={cityInput} placeholder="输入城市，如：广州" maxlength="60" autocomplete="off" required disabled={weatherBusy} />
      <button class="submit" type="submit" disabled={weatherBusy} aria-busy={weatherBusy}>查询</button>
    </div>
  </form>

  <div class="footer">
    <button class="text-button" type="button" onclick={() => onLoadWeather('', true)} disabled={weatherBusy} aria-busy={weatherBusy}>
      <Icon name="pin" size={14} /> 恢复自动定位
    </button>
    <a href="https://uapis.cn" target="_blank" rel="noopener noreferrer">天气数据 · UAPI</a>
  </div>
  <p class="meta">按网络出口估算城市，可能与实际位置不同。</p>
</section>

<style>
  .panel {
    --ink: #182521;
    --muted: #53645d;
    --line: #d3ded8;
    --accent: #176351;
    display: grid;
    gap: 0.875rem;
    padding: 1.25rem;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: #fff;
    color: var(--ink);
    font: 1rem/1.5 system-ui, sans-serif;
    overflow-wrap: anywhere;
  }
  p, dl, dd { margin: 0; }
  .overview { display: grid; gap: 0.75rem; }
  .location, .current, .footer, .notice {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
  }
  .current, .footer, .notice { justify-content: space-between; }
  .temperature { font-size: 3rem; font-weight: 650; line-height: 1.1; }
  .temperature sup { font-size: 1.125rem; }
  .condition { display: inline-flex; color: var(--accent); }
  .details { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.75rem; }
  .details > div { border-top: 1px solid var(--line); padding-block-start: 0.5rem; }
  dt, .text-button { display: inline-flex; align-items: center; gap: 0.375rem; }
  dt, .meta { color: var(--muted); font-size: 0.8125rem; }
  dd { font-weight: 600; }
  .empty {
    min-height: 10rem;
    display: grid;
    align-content: center;
    justify-items: center;
    gap: 0.75rem;
    background: #f2f7f4;
    border-radius: 6px;
    color: var(--muted);
  }
  .notice { padding: 0.5rem 0.75rem; background: #fff4e5; border-radius: 6px; color: #703e13; font-size: 0.875rem; }
  form { display: grid; gap: 0.375rem; }
  label { font-size: 0.875rem; font-weight: 600; }
  .input-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0.5rem; }
  input, button { font: inherit; }
  input { min-width: 0; padding: 0.5rem 0.625rem; border: 1px solid var(--line); border-radius: 6px; color: var(--ink); background: #fff; }
  button { cursor: pointer; }
  button:disabled { cursor: wait; opacity: 0.65; }
  .submit { padding: 0.5rem 1rem; border: 1px solid transparent; border-radius: 6px; background: var(--accent); color: #fff; }
  .text-button { padding: 0; border: 0; background: none; color: inherit; }
  .footer { border-top: 1px solid var(--line); padding-block-start: 0.75rem; color: var(--accent); font-size: 0.875rem; }
  a { color: inherit; }
  .text-button:hover:not(:disabled) { text-decoration: underline; }
  :is(input, button, a):focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
</style>

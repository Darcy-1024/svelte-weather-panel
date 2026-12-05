<script lang="ts">
  import { onMount } from 'svelte';
  import {
    CACHE_TTL,
    WeatherPanel,
    fetchWeather,
    readSelectedCity,
    readWeatherCache,
    saveSelectedCity,
    writeWeatherCache,
    type Weather,
  } from './lib';

  let weather = $state<Weather | null>(null);
  let weatherSavedAt = $state<number>();
  let weatherBusy = $state(false);
  let weatherError = $state('');
  let selectedCity = $state('');
  let greetingTime = $state('');

  async function loadWeather(city: string, force = false): Promise<void> {
    if (weatherBusy) return;
    selectedCity = city;
    saveSelectedCity(city);
    weatherError = '';
    const cached = readWeatherCache(city);
    weather = cached?.data ?? null;
    weatherSavedAt = cached?.savedAt;
    if (!force && cached && Date.now() - cached.savedAt < CACHE_TTL) return;

    weatherBusy = true;
    try {
      const data = await fetchWeather(city);
      weather = data;
      weatherSavedAt = Date.now();
      writeWeatherCache(city, data);
    } catch (error) {
      weatherError = error instanceof Error ? error.message : String(error);
      if (cached) weatherError += '。正在显示上次的天气。';
    } finally {
      weatherBusy = false;
    }
  }

  onMount(() => {
    const clock = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    function updateTime() { greetingTime = clock.format(new Date()); }
    updateTime();
    void loadWeather(readSelectedCity());
    const timer = window.setInterval(updateTime, 15_000);
    return () => window.clearInterval(timer);
  });
</script>

<main>
  <h1>当前天气</h1>
  <WeatherPanel {weather} {weatherSavedAt} {weatherBusy} {weatherError} {selectedCity} {greetingTime} onLoadWeather={loadWeather} />
</main>

<style>
  :global(body) {
    margin: 0;
    background: #f2f5f3;
    color: #182521;
    font: 1rem/1.5 system-ui, sans-serif;
  }
  main { max-width: 28rem; margin: 0 auto; padding: 3rem 1rem 2rem; }
  h1 { margin: 0 0 0.75rem; font-size: 1.5rem; line-height: 1.35; font-weight: 650; }
</style>

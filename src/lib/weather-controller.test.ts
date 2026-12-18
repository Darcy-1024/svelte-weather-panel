// @ts-ignore The browser tsconfig does not include Node's test-runner types.
import { afterEach, beforeEach, mock, test } from 'node:test';
// @ts-ignore The browser tsconfig does not include Node's assertion types.
import assert from 'node:assert/strict';
// @ts-ignore Native Node TypeScript execution requires an explicit extension.
import { CACHE_TTL, createWeatherController, readWeatherCache, writeWeatherCache, type Weather, type WeatherControllerState } from './weather.ts';

const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

beforeEach(() => {
  const storage = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    },
  });
});

afterEach(() => {
  mock.restoreAll();
  if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
  else Reflect.deleteProperty(globalThis, 'localStorage');
});

function weather(city: string, temperature = 20): Weather {
  return {
    city,
    temperature,
    description: '晴',
    humidity: 50,
    windDirection: '北风',
    windPower: '2',
    updatedAt: '12:00',
  };
}

class VisibilityDocument extends EventTarget {
  visibilityState: DocumentVisibilityState = 'visible';

  change(visibilityState: DocumentVisibilityState): void {
    this.visibilityState = visibilityState;
    this.dispatchEvent(new Event('visibilitychange'));
  }
}

function pendingRequest(city?: string, signal?: AbortSignal) {
  let resolve!: (data: Weather) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<Weather>((success, failure) => {
    resolve = success;
    reject = failure;
  });
  return { city, signal, promise, resolve, reject };
}

function setup() {
  const requests: ReturnType<typeof pendingRequest>[] = [];
  const states: WeatherControllerState[] = [];
  const visibilityDocument = new VisibilityDocument();
  const controller = createWeatherController({
    visibilityDocument,
    onChange: (state) => states.push(state),
    // Deliberately ignore abort here to also test late responses from a superseded request.
    fetcher(city, signal) {
      const request = pendingRequest(city, signal);
      requests.push(request);
      return request.promise;
    },
  });
  return { controller, requests, states, visibilityDocument, current: () => states[states.length - 1] };
}

test('switching cities aborts the previous request and ignores a late success', async () => {
  const { controller, requests, current } = setup();
  const first = controller.loadWeather('广州');
  const second = controller.loadWeather('北京');
  assert.equal(requests[0].signal?.aborted, true);
  assert.equal(requests[1].signal?.aborted, false);
  assert.equal(current().selectedCity, '北京');

  requests[0].resolve(weather('广州'));
  await first;
  assert.equal(current().weather, null);
  assert.equal(current().weatherBusy, true);
  assert.equal(current().weatherError, '');
  assert.equal(readWeatherCache('广州'), null);

  requests[1].resolve(weather('北京'));
  await second;
  assert.deepEqual(current().weather, weather('北京'));
  assert.equal(current().weatherBusy, false);
  assert.deepEqual(readWeatherCache('北京')?.data, weather('北京'));
  controller.dispose();
});

test('a forced refresh supersedes the same city request and preserves the newer error', async () => {
  const { controller, requests, current } = setup();
  writeWeatherCache('广州', weather('广州'));
  const first = controller.loadWeather('广州', true);
  const second = controller.loadWeather('广州', true);
  assert.equal(requests[0].signal?.aborted, true);
  assert.equal(requests.length, 2);

  requests[1].reject(new Error('new error'));
  await second;
  const latest = current();
  assert.equal(latest.weatherError, 'new error。正在显示上次的天气。');
  assert.deepEqual(latest.weather, weather('广州'));
  assert.equal(latest.weatherBusy, false);

  requests[0].reject(new Error('old error'));
  await first;
  assert.equal(current(), latest);
  controller.dispose();
});

test('switching to a fresh cached city also invalidates the previous request', async () => {
  const { controller, requests, current } = setup();
  writeWeatherCache('北京', weather('北京'));
  const first = controller.loadWeather('广州');
  await controller.loadWeather('北京');
  assert.equal(requests[0].signal?.aborted, true);
  assert.equal(requests.length, 1);
  const latest = current();
  assert.deepEqual(latest.weather, weather('北京'));
  assert.equal(latest.weatherBusy, false);

  requests[0].resolve(weather('广州'));
  await first;
  assert.equal(current(), latest);
  assert.equal(readWeatherCache('广州'), null);
  controller.dispose();
});

test('visibility refreshes at the cache TTL and avoids duplicate pending requests', async () => {
  const { controller, requests, current, visibilityDocument } = setup();
  let now = Date.now();
  mock.method(Date, 'now', () => now);
  writeWeatherCache('广州', weather('广州'));
  await controller.loadWeather('广州');
  now += CACHE_TTL - 1;
  visibilityDocument.change('hidden');
  visibilityDocument.change('visible');
  assert.equal(requests.length, 0);

  now += 1;
  visibilityDocument.change('hidden');
  assert.equal(requests.length, 0);
  visibilityDocument.change('visible');
  assert.equal(requests.length, 1);
  assert.equal(requests[0].city, '广州');
  assert.deepEqual(current().weather, weather('广州'));
  assert.equal(current().weatherBusy, true);
  visibilityDocument.change('hidden');
  visibilityDocument.change('visible');
  assert.equal(requests.length, 1);

  requests[0].resolve(weather('广州', 25));
  await requests[0].promise;
  assert.equal(current().weatherBusy, false);
  assert.equal(current().weatherSavedAt, now);
  assert.deepEqual(current().weather, weather('广州', 25));
  visibilityDocument.change('hidden');
  visibilityDocument.change('visible');
  assert.equal(requests.length, 1);
  controller.dispose();
});

test('dispose aborts, removes the visibility listener and ignores late completion', async () => {
  const { controller, requests, states, visibilityDocument } = setup();
  const removeListener = mock.method(visibilityDocument, 'removeEventListener');
  const pending = controller.loadWeather('广州');
  const updates = states.length;
  controller.dispose();
  assert.equal(requests[0].signal?.aborted, true);
  assert.equal(removeListener.mock.callCount(), 1);
  assert.equal(removeListener.mock.calls[0].arguments[0], 'visibilitychange');

  requests[0].resolve(weather('广州'));
  await pending;
  visibilityDocument.change('hidden');
  visibilityDocument.change('visible');
  await controller.loadWeather('北京', true);
  assert.equal(requests.length, 1);
  assert.equal(states.length, updates);
  assert.equal(readWeatherCache('广州'), null);
});

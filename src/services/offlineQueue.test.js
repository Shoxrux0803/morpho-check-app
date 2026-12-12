import { get, update } from 'idb-keyval';
import { AUTH_SESSION_KEY, syncMeasurementQueue } from './offlineQueue';

jest.mock('idb-keyval', () => ({ get: jest.fn(), update: jest.fn() }));

let storage;
beforeEach(() => {
  storage = new Map();
  get.mockImplementation(async (key) => storage.get(key));
  update.mockImplementation(async (key, callback) =>
    storage.set(key, callback(storage.get(key)))
  );
  global.fetch = jest.fn();
  storage.set(AUTH_SESSION_KEY, { token: 'token-a', ownerId: '1' });
  storage.set('pending_measurements:1', [
    { id: 'one', ownerId: '1', payload: { weight: 20 } },
  ]);
});

test('does not send another account queue', async () => {
  await syncMeasurementQueue('pending_measurements:2');
  expect(fetch).not.toHaveBeenCalled();
});

test('keeps measurements added while a request is pending', async () => {
  fetch.mockImplementation(async () => {
    storage
      .get('pending_measurements:1')
      .push({ id: 'two', ownerId: '1', payload: {} });
    return { ok: true, status: 200 };
  });
  await syncMeasurementQueue('pending_measurements:1');
  expect(storage.get('pending_measurements:1').map((item) => item.id)).toEqual([
    'two',
  ]);
});

test('stops sending after the active account changes', async () => {
  storage
    .get('pending_measurements:1')
    .push({ id: 'two', ownerId: '1', payload: {} });
  fetch.mockImplementation(async () => {
    storage.set(AUTH_SESSION_KEY, { token: 'token-b', ownerId: '2' });
    return { ok: true, status: 200 };
  });
  await syncMeasurementQueue('pending_measurements:1');
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(storage.get('pending_measurements:1')).toHaveLength(1);
});

test('retains failed measurements and stops at a rate limit', async () => {
  storage
    .get('pending_measurements:1')
    .push({ id: 'two', ownerId: '1', payload: {} });
  fetch.mockResolvedValue({
    ok: false,
    status: 429,
    json: async () => ({ message: 'Slow down' }),
  });
  await syncMeasurementQueue('pending_measurements:1');
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(storage.get('pending_measurements:1')[0]).toMatchObject({
    status: 'failed',
    attempts: 1,
  });
});

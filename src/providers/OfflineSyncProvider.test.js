import React from 'react';
import { act, render, waitFor } from '@testing-library/react';
import { OfflineSyncProvider, useOfflineSync } from './OfflineSyncProvider';
import { get, set, update } from 'idb-keyval';
import { syncMeasurementQueue } from '../services/offlineQueue';

jest.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1 } }),
}));
jest.mock('idb-keyval', () => ({
  get: jest.fn(),
  set: jest.fn(),
  update: jest.fn(),
}));
jest.mock('../services/offlineQueue', () => ({
  syncMeasurementQueue: jest.fn(),
}));
jest.mock('react-hot-toast', () => ({ toast: { success: jest.fn() } }));

let storage;
let sync;
const originalOnline = Object.getOwnPropertyDescriptor(
  window.navigator,
  'onLine'
);
const originalLocks = navigator.locks;
function Probe() {
  sync = useOfflineSync();
  return null;
}
beforeEach(() => {
  jest.clearAllMocks();
  storage = new Map([
    ['pending_measurements:1', [{ id: 'one', ownerId: '1', payload: {} }]],
    ['pending_measurements:2', [{ id: 'two', ownerId: '2', payload: {} }]],
  ]);
  get.mockImplementation(async (key) => storage.get(key));
  set.mockImplementation(async (key, value) => storage.set(key, value));
  update.mockImplementation(async (key, callback) =>
    storage.set(key, callback(storage.get(key)))
  );
  Object.defineProperty(navigator, 'onLine', {
    configurable: true,
    value: false,
  });
});
afterEach(() => {
  if (originalOnline)
    Object.defineProperty(navigator, 'onLine', originalOnline);
  else delete navigator.onLine;
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: originalLocks,
  });
});
const mount = async () => {
  render(
    <OfflineSyncProvider>
      <Probe />
    </OfflineSyncProvider>
  );
  await waitFor(() => expect(sync.queue).toHaveLength(1));
};

test('clears only the active account queue and resets the record being edited', async () => {
  await mount();
  act(() => sync.setEditingItem(sync.queue[0]));
  await act(async () => sync.clearQueue());
  expect(sync.queue).toEqual([]);
  expect(sync.editingItem).toBeNull();
  expect(storage.get('pending_measurements:1')).toEqual([]);
  expect(storage.get('pending_measurements:2')).toHaveLength(1);
});

test('uses the same browser lock as background sync when clearing', async () => {
  const request = jest.fn(async (key, callback) => callback());
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: { request },
  });
  await mount();
  await act(async () => sync.clearQueue());
  expect(request.mock.calls[0][0]).toBe('morphocheck:pending_measurements:1');
  expect(sync.queue).toEqual([]);
});

test('refuses to clear while this tab is synchronizing', async () => {
  let finish;
  Object.defineProperty(navigator, 'onLine', {
    configurable: true,
    value: true,
  });
  syncMeasurementQueue.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      })
  );
  await mount();
  await expect(sync.clearQueue()).rejects.toThrow('Sync is in progress');
  expect(storage.get('pending_measurements:1')).toHaveLength(1);
  await act(async () => finish());
});

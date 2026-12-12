import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { AuthProvider, useAuth } from './AuthContext';
import api from '../services/api';
import { del, set } from 'idb-keyval';
import { AUTH_SESSION_KEY } from '../services/offlineQueue';
import { cacheAuthProfile, readAuthProfile } from '../utils/authProfileCache';

jest.mock('../services/api', () => ({
  __esModule: true,
  default: { getUserProfile: jest.fn(), login: jest.fn() },
}));
jest.mock('idb-keyval', () => ({ set: jest.fn(), del: jest.fn() }));

const profile = { id: 1, role: 'admin', name: 'Admin' };
let auth;
function Probe() {
  auth = useAuth();
  return (
    <>
      <output>{`${auth.user?.id ?? 'guest'}|${auth.loading}|${auth.sessionUnavailable}`}</output>
      <button onClick={auth.logout}>logout</button>
    </>
  );
}
const mount = () =>
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>
  );
const httpError = (status) =>
  Object.assign(new Error(`HTTP ${status}`), { status });

beforeEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
  set.mockResolvedValue(undefined);
  del.mockResolvedValue(undefined);
  localStorage.setItem('token', 'token-a');
});

test('restores a previously verified profile after an offline reload', async () => {
  api.getUserProfile.mockResolvedValueOnce(profile);
  const view = mount();
  await screen.findByText('1|false|false');
  expect(readAuthProfile('token-a')).toEqual(profile);
  view.unmount();
  api.getUserProfile.mockRejectedValueOnce(new TypeError('Failed to fetch'));
  mount();
  await screen.findByText('1|false|true');
  expect(localStorage.getItem('token')).toBe('token-a');
  expect(del).not.toHaveBeenCalled();
});

test.each([403, 429, 500, 502, 503])(
  'keeps the session on HTTP %s',
  async (status) => {
    cacheAuthProfile('token-a', profile);
    api.getUserProfile.mockRejectedValueOnce(httpError(status));
    mount();
    await screen.findByText('1|false|true');
    expect(localStorage.getItem('token')).toBe('token-a');
    expect(del).not.toHaveBeenCalled();
  }
);

test('401 clears the session and cached profile, but never deletes measurements', async () => {
  cacheAuthProfile('token-a', profile);
  localStorage.setItem('ADMIN_TOKEN', 'old-admin-token');
  api.getUserProfile.mockRejectedValueOnce(httpError(401));
  mount();
  await screen.findByText('guest|false|false');
  expect(localStorage.getItem('token')).toBeNull();
  expect(localStorage.getItem('ADMIN_TOKEN')).toBeNull();
  expect(readAuthProfile('token-a')).toBeNull();
  expect(del.mock.calls.map(([key]) => key)).toEqual([
    'auth_token',
    AUTH_SESSION_KEY,
    'active_measurement_queue_key',
  ]);
});

test('never restores a different account profile when the connection fails', async () => {
  cacheAuthProfile('token-b', { id: 2, role: 'superadmin' });
  api.getUserProfile.mockRejectedValueOnce(new TypeError('Failed to fetch'));
  mount();
  await screen.findByText('guest|false|true');
  expect(localStorage.getItem('token')).toBe('token-a');
});

test('revalidates the profile automatically when the connection returns', async () => {
  cacheAuthProfile('token-a', profile);
  api.getUserProfile.mockRejectedValueOnce(new TypeError('Failed to fetch'));
  mount();
  await screen.findByText('1|false|true');
  api.getUserProfile.mockResolvedValueOnce({ ...profile, is_restricted: 1 });
  act(() => window.dispatchEvent(new Event('online')));
  await screen.findByText('1|false|false');
  expect(auth.user.is_restricted).toBe(1);
  expect(set).toHaveBeenLastCalledWith(AUTH_SESSION_KEY, {
    token: 'token-a',
    ownerId: '1',
  });
});

test('ignores a previous account failure after another tab logs in', async () => {
  let rejectPrevious;
  api.getUserProfile.mockImplementationOnce(
    () =>
      new Promise((resolve, reject) => {
        rejectPrevious = reject;
      })
  );
  mount();
  localStorage.setItem('token', 'token-b');
  api.getUserProfile.mockResolvedValueOnce({ id: 2, role: 'researcher' });
  act(() =>
    window.dispatchEvent(new StorageEvent('storage', { key: 'token' }))
  );
  await screen.findByText('2|false|false');
  await act(async () => rejectPrevious(httpError(401)));
  expect(localStorage.getItem('token')).toBe('token-b');
  expect(auth.user.id).toBe(2);
});

test('a pending profile request cannot restore a logged out account', async () => {
  let resolveProfile;
  api.getUserProfile.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        resolveProfile = resolve;
      })
  );
  mount();
  fireEvent.click(screen.getByText('logout'));
  await act(async () => resolveProfile(profile));
  expect(screen.getByText('guest|false|false')).toBeTruthy();
  expect(readAuthProfile('token-a')).toBeNull();
  expect(set).not.toHaveBeenCalled();
});

test('keeps a newly issued token if fetching its profile fails and allows retry', async () => {
  localStorage.clear();
  mount();
  api.login.mockResolvedValueOnce({ access_token: 'new-token' });
  api.getUserProfile.mockRejectedValueOnce(httpError(503));
  await act(async () => {
    await expect(auth.login({})).rejects.toThrow('503');
  });
  expect(localStorage.getItem('token')).toBe('new-token');
  expect(auth.sessionUnavailable).toBe(true);
  api.getUserProfile.mockResolvedValueOnce(profile);
  await act(async () => auth.retrySession());
  expect(screen.getByText('1|false|false')).toBeTruthy();
});

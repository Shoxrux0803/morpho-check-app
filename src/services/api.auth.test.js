import { getUserProfile } from './api';

beforeEach(() => {
  global.fetch = jest.fn();
});

test.each([401, 403, 500, 503])(
  'profile errors preserve HTTP %s for authentication decisions',
  async (status) => {
    fetch.mockResolvedValue({
      ok: false,
      status,
      clone: () => ({ json: async () => ({ detail: 'Profile unavailable' }) }),
    });
    await expect(getUserProfile()).rejects.toMatchObject({
      status,
      message: 'Profile unavailable',
    });
  }
);

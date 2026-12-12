import { get, update } from 'idb-keyval';

export const AUTH_SESSION_KEY = 'measurement_auth_session';

// Shared by the page and service worker. Never overwrite a queue snapshot:
// another tab may have added or edited a measurement while fetch was pending.
export async function syncMeasurementQueue(queueKey) {
  const sync = async () => {
    const session = await get(AUTH_SESSION_KEY);
    if (
      !session?.token ||
      queueKey !== `pending_measurements:${session.ownerId}`
    )
      return;
    const items = [...((await get(queueKey)) || [])];
    for (const item of items) {
      const active = await get(AUTH_SESSION_KEY);
      if (
        active?.token !== session.token ||
        active?.ownerId !== session.ownerId
      )
        break;
      if (String(item.ownerId) !== String(session.ownerId)) continue;
      const current = ((await get(queueKey)) || []).find(
        (q) => q.id === item.id
      );
      if (!current) continue;
      let error;
      let status;
      try {
        const response = await fetch(
          `${process.env.REACT_APP_API_URL || ''}${process.env.REACT_APP_API_PREFIX || '/api'}/analyze/full?lang=${encodeURIComponent(current.lang || 'uz')}`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${session.token}`,
              'Idempotency-Key': String(current.id),
            },
            body: JSON.stringify(current.payload),
          }
        );
        status = response.status;
        if (!response.ok) {
          const body = await response.json().catch(() => ({}));
          error = String(body.message || body.detail || `HTTP ${status}`);
        }
      } catch (err) {
        error = err.message || 'Network error';
      }
      await update(queueKey, (queue = []) =>
        queue.flatMap((entry) => {
          if (entry.id !== current.id) return [entry];
          // Keep edits made while this request was pending.
          if (JSON.stringify(entry.payload) !== JSON.stringify(current.payload))
            return [entry];
          return error
            ? [
                {
                  ...entry,
                  status: 'failed',
                  lastError: error,
                  attempts: (entry.attempts || 0) + 1,
                },
              ]
            : [];
        })
      );
      if (!status || status === 401 || status === 403 || status === 429) break;
    }
  };
  if (navigator.locks?.request) {
    await navigator.locks.request(`morphocheck:${queueKey}`, sync);
  } else {
    // Server-side idempotency still prevents duplicate records.
    await sync();
  }
}

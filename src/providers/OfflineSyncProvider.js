// src/providers/OfflineSyncProvider.js
import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from 'react';
import { get, set, update } from 'idb-keyval';
import { syncMeasurementQueue } from '../services/offlineQueue';
import { toast } from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';

const OfflineSyncContext = createContext();

export const useOfflineSync = () => useContext(OfflineSyncContext);

const QUEUE_KEY_PREFIX = 'pending_measurements';

export const OfflineSyncProvider = ({ children }) => {
  const { user } = useAuth();
  const ownerId = user?.id == null ? null : String(user.id);
  const queueKey = ownerId ? `${QUEUE_KEY_PREFIX}:${ownerId}` : null;
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [queue, setQueue] = useState([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const syncingRef = useRef(false);
  const activeQueueRef = useRef(queueKey);
  activeQueueRef.current = queueKey;
  const [editingItem, setEditingItem] = useState(null);

  // Request Persistent Storage
  useEffect(() => {
    if (navigator.storage && navigator.storage.persist) {
      navigator.storage
        .persist()
        .then((persistent) => {
          if (persistent) {
            console.info(
              'Storage will not be cleared except by explicit user action.'
            );
          }
        })
        .catch(console.warn);
    }
  }, []);

  // Load queue on init
  const loadQueue = useCallback(async () => {
    if (!queueKey) {
      setQueue([]);
      return;
    }
    const stored = (await get(queueKey)) || [];
    if (activeQueueRef.current === queueKey) setQueue(stored);
  }, [queueKey]);

  // Update online status
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    const handleMessage = (event) => {
      if (event.data && event.data.type === 'SYNC_UPDATED') {
        loadQueue();
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleMessage);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleMessage);
      }
    };
  }, [loadQueue]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  // Sync logic
  const syncItems = useCallback(async () => {
    if (!navigator.onLine || syncingRef.current || !queueKey) return;
    syncingRef.current = true;
    setIsSyncing(true);
    try {
      await syncMeasurementQueue(queueKey);
      await loadQueue();
    } catch (err) {
      console.error('Offline sync failed:', err);
    } finally {
      syncingRef.current = false;
      setIsSyncing(false);
    }
  }, [queueKey, loadQueue]);

  // Auto-sync when coming online
  useEffect(() => {
    if (isOnline) {
      syncItems();
    }
  }, [isOnline, syncItems]);

  const addToQueue = async (payload, lang) => {
    if (!queueKey) {
      throw new Error('Offline navbat uchun foydalanuvchi aniqlanmadi');
    }
    const newItem = {
      id: `sync_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      payload,
      lang,
      timestamp: new Date().toISOString(),
      status: 'pending',
      attempts: 0,
      lastError: null,
      ownerId,
    };
    await update(queueKey, (items = []) => [...items, newItem]);
    await set('active_measurement_queue_key', queueKey);
    await loadQueue();
    toast.success('Saved offline. Will sync when online.', { icon: '📥' });

    // Try to register background sync if supported
    if ('serviceWorker' in navigator && 'SyncManager' in window) {
      try {
        const registration = await navigator.serviceWorker.ready;
        await registration.sync.register('sync-records');
      } catch (err) {
        console.warn('Background sync registration failed:', err);
      }
    }
  };

  const removeFromQueue = async (id) => {
    if (!queueKey) return;
    await update(queueKey, (items = []) =>
      items.filter((item) => item.id !== id)
    );
    await loadQueue();
  };

  const updateQueueItem = async (id, updatedPayload) => {
    if (!queueKey) return;
    await update(queueKey, (items = []) =>
      items.map((item) =>
        item.id === id
          ? {
              ...item,
              id: `sync_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`,
              payload: { ...item.payload, ...updatedPayload },
              status: 'pending',
              lastError: null,
            }
          : item
      )
    );
    await loadQueue();
  };

  const clearQueue = async () => {
    if (syncingRef.current) throw new Error('Sync is in progress');
    if (!queueKey) return;
    const clear = async () => {
      await update(queueKey, () => []);
      if (activeQueueRef.current === queueKey) {
        setQueue([]);
        setEditingItem(null);
      }
    };
    // Also wait for a service worker / another tab using the shared queue lock.
    if (navigator.locks?.request) {
      await navigator.locks.request(`morphocheck:${queueKey}`, clear);
    } else await clear();
  };

  return (
    <OfflineSyncContext.Provider
      value={{
        isOnline,
        queue,
        pendingCount: queue.length,
        isSyncing,
        editingItem,
        setEditingItem,
        addToQueue,
        removeFromQueue,
        clearQueue,

        updateQueueItem,
        syncManual: syncItems,
      }}
    >
      {children}
    </OfflineSyncContext.Provider>
  );
};

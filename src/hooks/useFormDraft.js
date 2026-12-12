import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DRAFT_POLICY_KEY,
  FORM_DRAFT_PREFIX,
  pruneFormDrafts,
  readDraftPolicy,
  readFormDraft,
  removeFormDraft,
  writeDraftPolicy,
  writeFormDraft,
} from '../utils/formDraftStorage';

export default function useFormDraft(emptyForm, ownerId) {
  const draftKey = `${FORM_DRAFT_PREFIX}:${ownerId ?? 'guest'}`;
  const [policy, setPolicy] = useState(readDraftPolicy);
  const [formData, setFormData] = useState(() => ({
    ...emptyForm,
    ...readFormDraft(draftKey),
  }));
  const [loadedKey, setLoadedKey] = useState(draftKey);
  const [storageError, setStorageError] = useState(false);
  const lastSaved = useRef(JSON.stringify(formData));

  useEffect(() => {
    const data = { ...emptyForm, ...readFormDraft(draftKey) };
    lastSaved.current = JSON.stringify(data);
    setFormData(data);
    setLoadedKey(draftKey);
  }, [draftKey, emptyForm]);

  useEffect(() => {
    if (loadedKey !== draftKey) return;
    const serialized = JSON.stringify(formData);
    if (lastSaved.current === serialized) return;
    try {
      writeFormDraft(draftKey, formData);
      lastSaved.current = serialized;
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [formData, draftKey, loadedKey, policy]);

  useEffect(() => {
    const cleanup = () => {
      try {
        pruneFormDrafts();
      } catch {
        setStorageError(true);
      }
    };
    const onStorage = (event) => {
      if (event.key === DRAFT_POLICY_KEY || event.key === null) {
        setPolicy(readDraftPolicy());
        cleanup();
      }
    };
    cleanup();
    const interval = setInterval(cleanup, 60000);
    window.addEventListener('storage', onStorage);
    return () => {
      clearInterval(interval);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const updatePolicy = (next) => {
    try {
      setPolicy(writeDraftPolicy(next));
      // Keep the current form in memory; only subsequent edits are autosaved.
      setStorageError(false);
    } catch {
      setPolicy(readDraftPolicy());
      setStorageError(true);
    }
  };

  const discardDraft = useCallback(() => {
    removeFormDraft(draftKey);
    lastSaved.current = JSON.stringify(formData);
  }, [draftKey, formData]);

  const resetLocalForm = () => {
    removeFormDraft(draftKey);
    lastSaved.current = JSON.stringify(emptyForm);
    setFormData({ ...emptyForm });
    setStorageError(false);
  };

  return {
    formData,
    setFormData,
    draftKey,
    policy,
    updatePolicy,
    storageError,
    discardDraft,
    resetLocalForm,
  };
}

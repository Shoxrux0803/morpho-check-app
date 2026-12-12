import { act, renderHook } from '@testing-library/react';
import useFormDraft from './useFormDraft';
import {
  FORM_DRAFT_PREFIX,
  readFormDraft,
  writeFormDraft,
  writeDraftPolicy,
} from '../utils/formDraftStorage';

const empty = { firstName: '', height: '' };
const key = `${FORM_DRAFT_PREFIX}:1`;
beforeEach(() => localStorage.clear());

test('restores drafts without extending their expiry on every mount', () => {
  writeFormDraft(key, { firstName: 'Child', height: 120 });
  const raw = localStorage.getItem(key);
  const { result, unmount } = renderHook(() => useFormDraft(empty, 1));
  expect(result.current.formData.firstName).toBe('Child');
  expect(localStorage.getItem(key)).toBe(raw);
  unmount();
});

test('autosaves edits, and clearing does not recreate the removed draft', () => {
  const { result } = renderHook(() => useFormDraft(empty, 1));
  act(() => result.current.setFormData({ firstName: 'Child', height: 120 }));
  expect(readFormDraft(key).firstName).toBe('Child');
  act(() => result.current.resetLocalForm());
  expect(localStorage.getItem(key)).toBeNull();
  expect(result.current.formData).toEqual(empty);
});

test('account changes never copy a previous account draft', () => {
  writeFormDraft(`${FORM_DRAFT_PREFIX}:2`, {
    firstName: 'Second',
    height: 100,
  });
  const { result, rerender } = renderHook(({ id }) => useFormDraft(empty, id), {
    initialProps: { id: 1 },
  });
  act(() => result.current.setFormData({ firstName: 'First', height: 120 }));
  rerender({ id: 2 });
  expect(result.current.formData.firstName).toBe('Second');
  expect(readFormDraft(key).firstName).toBe('First');
  expect(readFormDraft(`${FORM_DRAFT_PREFIX}:2`).firstName).toBe('Second');
});

test('shared device policy changes in another tab stop autosaving', () => {
  const { result } = renderHook(() => useFormDraft(empty, 1));
  act(() => result.current.setFormData({ firstName: 'Child' }));
  act(() => {
    writeDraftPolicy({ shared: true, hours: 24 });
    window.dispatchEvent(
      new StorageEvent('storage', { key: 'morphocheck.formDraftPolicy.v1' })
    );
  });
  act(() => result.current.setFormData({ firstName: 'Changed' }));
  expect(result.current.policy.shared).toBe(true);
  expect(localStorage.getItem(key)).toBeNull();
  expect(result.current.formData.firstName).toBe('Changed');
});

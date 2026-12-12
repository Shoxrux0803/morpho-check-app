import {
  FORM_DRAFT_PREFIX,
  readFormDraft,
  readDraftPolicy,
  writeFormDraft,
  writeDraftPolicy,
  pruneFormDrafts,
  removeFormDraft,
} from './formDraftStorage';

const key = `${FORM_DRAFT_PREFIX}:1`;
const otherKey = `${FORM_DRAFT_PREFIX}:2`;
beforeEach(() => localStorage.clear());

test('drafts expire after the selected period', () => {
  writeDraftPolicy({ shared: false, hours: 1 });
  writeFormDraft(key, { firstName: 'Child' }, 1000);
  expect(readFormDraft(key, 1001)).toEqual({ firstName: 'Child' });
  expect(readFormDraft(key, 1000 + 3600000)).toBeNull();
  expect(localStorage.getItem(key)).toBeNull();
});

test('shared computer mode removes all old drafts and prevents new saves', () => {
  writeFormDraft(key, { firstName: 'Child' });
  writeFormDraft(otherKey, { firstName: 'Another child' });
  localStorage.setItem('token', 'keep');
  writeDraftPolicy({ shared: true, hours: 24 });
  writeFormDraft(key, { firstName: 'Private' });
  expect(localStorage.getItem(key)).toBeNull();
  expect(localStorage.getItem(otherKey)).toBeNull();
  expect(localStorage.getItem('token')).toBe('keep');
  expect(readDraftPolicy().shared).toBe(true);
});

test('shortening retention expires old drafts without extending other expiry dates', () => {
  writeDraftPolicy({ shared: false, hours: 168 });
  writeFormDraft(key, { firstName: 'Old' }, Date.now() - 2 * 3600000);
  writeFormDraft(otherKey, { firstName: 'Recent' });
  writeDraftPolicy({ shared: false, hours: 1 });
  expect(readFormDraft(key)).toBeNull();
  const shortened = JSON.parse(localStorage.getItem(otherKey));
  expect(shortened.expiresAt - shortened.updatedAt).toBe(3600000);
  writeDraftPolicy({ shared: false, hours: 168 });
  expect(JSON.parse(localStorage.getItem(otherKey)).expiresAt).toBe(
    shortened.expiresAt
  );
});

test('legacy drafts receive a bounded expiry once, and corrupt drafts are removed', () => {
  localStorage.setItem(key, JSON.stringify({ firstName: 'Legacy' }));
  expect(readFormDraft(key, 1000)).toEqual({ firstName: 'Legacy' });
  const migrated = localStorage.getItem(key);
  expect(JSON.parse(migrated).expiresAt).toBe(1000 + 24 * 3600000);
  readFormDraft(key, 2000);
  expect(localStorage.getItem(key)).toBe(migrated);
  localStorage.setItem(key, '{bad');
  expect(readFormDraft(key)).toBeNull();
  localStorage.setItem(FORM_DRAFT_PREFIX, '{bad');
  pruneFormDrafts();
  expect(localStorage.getItem(FORM_DRAFT_PREFIX)).toBeNull();
});

test('clearing an account draft leaves other accounts and unrelated storage intact', () => {
  writeFormDraft(key, { firstName: 'Child' });
  writeFormDraft(otherKey, { firstName: 'Another child' });
  removeFormDraft(key);
  expect(readFormDraft(key)).toBeNull();
  expect(readFormDraft(otherKey)).toEqual({ firstName: 'Another child' });
});

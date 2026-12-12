export const FORM_DRAFT_PREFIX = 'morphocheck.analysisFormDraft.v1';
export const DRAFT_POLICY_KEY = 'morphocheck.formDraftPolicy.v1';
export const DRAFT_RETENTION_HOURS = [1, 24, 168];
const HOUR_MS = 60 * 60 * 1000;

export function readDraftPolicy() {
  try {
    const policy = JSON.parse(localStorage.getItem(DRAFT_POLICY_KEY));
    return {
      shared: policy?.shared === true,
      hours: DRAFT_RETENTION_HOURS.includes(policy?.hours) ? policy.hours : 24,
    };
  } catch {
    return { shared: false, hours: 24 };
  }
}

function draftKeys() {
  return Object.keys(localStorage).filter(
    (key) =>
      key === FORM_DRAFT_PREFIX || key.startsWith(`${FORM_DRAFT_PREFIX}:`)
  );
}

export function readFormDraft(key, now = Date.now()) {
  try {
    let saved = JSON.parse(localStorage.getItem(key));
    const policy = readDraftPolicy();
    // Start a bounded retention period once for drafts created before expiry
    // metadata existed, preserving unfinished forms during the upgrade.
    if (
      !policy.shared &&
      saved &&
      saved.version == null &&
      typeof saved.firstName === 'string'
    ) {
      writeFormDraft(key, saved, now);
      saved = JSON.parse(localStorage.getItem(key));
    }
    if (
      policy.shared ||
      saved?.version !== 2 ||
      !Number.isFinite(saved.updatedAt) ||
      !Number.isFinite(saved.expiresAt) ||
      Math.min(saved.expiresAt, saved.updatedAt + policy.hours * HOUR_MS) <=
        now ||
      !saved.data ||
      typeof saved.data !== 'object' ||
      Array.isArray(saved.data)
    ) {
      localStorage.removeItem(key);
      return null;
    }
    return saved.data;
  } catch {
    // A corrupt draft must never prevent opening a new form.
    try {
      localStorage.removeItem(key);
    } catch {}
    return null;
  }
}

export function pruneFormDrafts() {
  draftKeys().forEach((key) => readFormDraft(key));
}

export function writeDraftPolicy(policy) {
  const normalized = {
    shared: policy.shared === true,
    hours: DRAFT_RETENTION_HOURS.includes(policy.hours) ? policy.hours : 24,
  };
  localStorage.setItem(DRAFT_POLICY_KEY, JSON.stringify(normalized));
  // Remove existing drafts immediately when switching to a shared device.
  draftKeys().forEach((key) => {
    if (normalized.shared) localStorage.removeItem(key);
    else {
      readFormDraft(key);
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const saved = JSON.parse(raw);
      saved.expiresAt = Math.min(
        saved.expiresAt,
        saved.updatedAt + normalized.hours * HOUR_MS
      );
      localStorage.setItem(key, JSON.stringify(saved));
    }
  });
  return normalized;
}

export function writeFormDraft(key, data, now = Date.now()) {
  const policy = readDraftPolicy();
  if (policy.shared) {
    localStorage.removeItem(key);
    return;
  }
  localStorage.setItem(
    key,
    JSON.stringify({
      version: 2,
      updatedAt: now,
      expiresAt: now + policy.hours * HOUR_MS,
      data,
    })
  );
}

export function removeFormDraft(key) {
  localStorage.removeItem(key);
  // This legacy draft was not associated with an account.
  localStorage.removeItem(FORM_DRAFT_PREFIX);
}

const PROFILE_KEY = 'morphocheck.authProfile.v1';

// Only a profile previously returned by /auth/me for this exact token may be
// restored. It is a UI cache; all protected operations still require the API.
export function readAuthProfile(token) {
  try {
    const cached = JSON.parse(localStorage.getItem(PROFILE_KEY));
    if (!token || cached?.token !== token || cached?.profile?.id == null)
      return null;
    return cached.profile;
  } catch {
    return null;
  }
}

export function cacheAuthProfile(token, profile) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify({ token, profile }));
  } catch {
    // A storage quota or disabled storage must not invalidate a valid login.
  }
}

export function clearAuthProfile() {
  localStorage.removeItem(PROFILE_KEY);
}

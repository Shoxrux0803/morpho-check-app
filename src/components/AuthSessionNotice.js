import React from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';

export default function AuthSessionNotice() {
  const { user, sessionUnavailable, retrySession, loading } = useAuth();
  const { t } = useLanguage();
  if (!sessionUnavailable) return null;
  return (
    <div className="container mt-3" role="status">
      <div className="alert alert-warning d-flex align-items-center gap-3 flex-wrap">
        <span className="flex-grow-1">
          {t(user ? 'authUnavailable' : 'authUnverified')}
        </span>
        <button
          type="button"
          className="btn btn-outline-secondary btn-sm"
          onClick={retrySession}
          disabled={loading}
        >
          {t('recoveryRetry')}
        </button>
      </div>
    </div>
  );
}

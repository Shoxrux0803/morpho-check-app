import React, { Component } from 'react';
import { useLanguage } from '../contexts/LanguageContext';

const CHUNK_RELOAD_KEY = 'morphocheck_chunk_reload_attempted';
export const isChunkLoadError = (error) => {
  const message = String(error?.message || error || '');
  return (
    error?.name === 'ChunkLoadError' ||
    message.includes('Loading chunk') ||
    message.includes('ChunkLoadError') ||
    message.includes('Failed to fetch dynamically imported module')
  );
};

const clearBrowserBuildCache = async () => {
  if ('serviceWorker' in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(
      registrations.map((registration) => registration.unregister())
    );
  }
  if ('caches' in window) {
    const keys = await caches.keys();
    await Promise.all(keys.map((key) => caches.delete(key)));
  }
};

export class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    if (!isChunkLoadError(error)) {
      console.error('A section could not be rendered.', error);
      return;
    }
    try {
      if (sessionStorage.getItem(CHUNK_RELOAD_KEY) === '1') return;
      sessionStorage.setItem(CHUNK_RELOAD_KEY, '1');
    } catch {
      // Without a persistent loop guard, leave reload under user control.
      return;
    }
    clearBrowserBuildCache()
      .catch(console.error)
      .finally(() => window.location.reload());
  }

  componentDidUpdate(previousProps) {
    if (this.state.error && previousProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    const chunkError = isChunkLoadError(this.state.error);
    const { t } = this.props;
    return (
      <div className="container py-5 text-center" role="alert">
        <h2>{t(chunkError ? 'recoveryUpdated' : 'recoveryTitle')}</h2>
        <p>{t(chunkError ? 'recoveryUpdateMessage' : 'recoveryMessage')}</p>
        <div className="d-flex gap-2 justify-content-center flex-wrap">
          {!chunkError && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => this.setState({ error: null })}
            >
              {t('recoveryRetry')}
            </button>
          )}
          <button
            type="button"
            className="btn btn-outline-secondary"
            onClick={() => window.location.reload()}
          >
            {t('recoveryReload')}
          </button>
        </div>
      </div>
    );
  }
}

export default function LocalizedErrorBoundary(props) {
  const { t } = useLanguage();
  return <ErrorBoundary {...props} t={t} />;
}

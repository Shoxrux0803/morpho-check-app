import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import LocalizedErrorBoundary, { ErrorBoundary } from './ErrorBoundary';
import { LanguageProvider } from '../contexts/LanguageContext';
import { featureTranslations } from '../utils/featureTranslations';

let fail;
function BrokenSection() {
  if (fail) throw new Error('Render failed');
  return <p>Working section</p>;
}
const t = (key) => featureTranslations.en[key];

beforeEach(() => {
  fail = true;
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

test('a render failure shows recovery and retry remounts only the failed section', () => {
  render(
    <>
      <p>Other section</p>
      <ErrorBoundary t={t}>
        <BrokenSection />
      </ErrorBoundary>
    </>
  );
  expect(screen.getByRole('alert').textContent).toContain(
    'Something went wrong'
  );
  expect(screen.getByText('Other section')).toBeTruthy();
  fail = false;
  fireEvent.click(screen.getByText('Try again'));
  expect(screen.getByText('Working section')).toBeTruthy();
  expect(screen.queryByRole('alert')).toBeNull();
});

test('a failed retry stays on the recovery screen without automatic reload loops', () => {
  render(
    <ErrorBoundary t={t}>
      <BrokenSection />
    </ErrorBoundary>
  );
  fireEvent.click(screen.getByText('Try again'));
  expect(screen.getByRole('alert').textContent).toContain(
    'Something went wrong'
  );
});

test('navigation to another route resets the page error', () => {
  const view = render(
    <ErrorBoundary t={t} resetKey="first">
      <BrokenSection />
    </ErrorBoundary>
  );
  fail = false;
  view.rerender(
    <ErrorBoundary t={t} resetKey="second">
      <BrokenSection />
    </ErrorBoundary>
  );
  expect(screen.getByText('Working section')).toBeTruthy();
});

test('the recovery screen uses the selected language', () => {
  localStorage.setItem('appLang', 'ru');
  render(
    <LanguageProvider>
      <LocalizedErrorBoundary>
        <BrokenSection />
      </LocalizedErrorBoundary>
    </LanguageProvider>
  );
  expect(screen.getByText('Произошла ошибка')).toBeTruthy();
  expect(screen.getByText('Повторить')).toBeTruthy();
});

test('chunk load failures keep the reload guard across remounts', () => {
  const key = 'morphocheck_chunk_reload_attempted';
  sessionStorage.setItem(key, '1');
  function ChunkFailure() {
    throw Object.assign(new Error('Loading chunk 3 failed'), {
      name: 'ChunkLoadError',
    });
  }
  const view = render(
    <ErrorBoundary t={t}>
      <ChunkFailure />
    </ErrorBoundary>
  );
  expect(screen.getByText('The app has been updated')).toBeTruthy();
  expect(screen.queryByText('Try again')).toBeNull();
  view.unmount();
  render(
    <ErrorBoundary t={t}>
      <ChunkFailure />
    </ErrorBoundary>
  );
  expect(sessionStorage.getItem(key)).toBe('1');
  sessionStorage.removeItem(key);
});

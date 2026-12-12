import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { LanguageProvider } from '../contexts/LanguageContext';
import LocalFormDataControls from './LocalFormDataControls';

beforeEach(() => localStorage.setItem('appLang', 'en'));

test('local deletion requires confirmation and cancel leaves data intact', async () => {
  const onClear = jest.fn().mockResolvedValue(undefined);
  render(
    <LanguageProvider>
      <LocalFormDataControls
        policy={{ shared: false, hours: 24 }}
        onPolicyChange={jest.fn()}
        onClear={onClear}
        pendingCount={3}
      />
    </LanguageProvider>
  );
  fireEvent.click(screen.getByRole('button', { name: 'Form settings' }));
  fireEvent.click(await screen.findByText('Clear my local data'));
  expect(screen.getByRole('dialog').textContent).toContain(
    '3 unsynced measurements'
  );
  expect(onClear).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Cancel'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(onClear).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Form settings' }));
  fireEvent.click(await screen.findByText('Clear my local data'));
  fireEvent.click(screen.getByText('Clear data'));
  await waitFor(() => expect(onClear).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

test('a failed clear keeps the dialog open with an error', async () => {
  render(
    <LanguageProvider>
      <LocalFormDataControls
        policy={{ shared: false, hours: 24 }}
        onPolicyChange={jest.fn()}
        onClear={() => Promise.reject(new Error('Storage unavailable'))}
        pendingCount={1}
      />
    </LanguageProvider>
  );
  fireEvent.click(screen.getByRole('button', { name: 'Form settings' }));
  fireEvent.click(await screen.findByText('Clear my local data'));
  fireEvent.click(screen.getByText('Clear data'));
  await waitFor(() =>
    expect(screen.getByRole('alert').textContent).toContain(
      'Local data could not be updated'
    )
  );
  expect(screen.getByRole('dialog')).toBeTruthy();
});

test('settings are hidden by default and open from the compact button', async () => {
  render(
    <LanguageProvider>
      <LocalFormDataControls
        policy={{ shared: false, hours: 24 }}
        onPolicyChange={jest.fn()}
        onClear={jest.fn()}
        pendingCount={0}
      />
    </LanguageProvider>
  );
  expect(screen.queryByText('Clear my local data')).toBeNull();
  expect(screen.queryByRole('switch')).toBeNull();
  const trigger = screen.getByRole('button', { name: 'Form settings' });
  expect(trigger.getAttribute('aria-expanded')).toBe('false');
  fireEvent.click(trigger);
  expect(await screen.findByRole('switch')).toBeTruthy();
  expect(trigger.getAttribute('aria-expanded')).toBe('true');
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(trigger.getAttribute('aria-expanded')).toBe('false');
});

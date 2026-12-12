import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { createPortal } from 'react-dom';
import { useTheme } from '@mui/material/styles';
import ThemeProviderMUI, { useThemeMode } from './ThemeProviderMUI';
import ThemeSync from '../components/ThemeSync';
import { getVariantColors, THEME_VARIANTS } from '../theme/muiTheme';

function Controls() {
  const { setVariant, toggle } = useThemeMode();
  const theme = useTheme();
  return (
    <>
      <ThemeSync />
      {THEME_VARIANTS.map((variant) => (
        <button key={variant} onClick={() => setVariant(variant)}>
          {variant}
        </button>
      ))}
      <button onClick={toggle}>mode</button>
      {createPortal(
        <output data-testid="portal">
          {theme.palette.primary.main}|{theme.palette.background.paper}|
          {theme.palette.text.primary}
        </output>,
        document.body
      )}
    </>
  );
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('theme', 'light');
  window.matchMedia = jest.fn(() => ({ matches: false }));
});

test('all variants synchronize MUI portals, CSS, Bootstrap mode and persistence', () => {
  const view = render(
    <ThemeProviderMUI>
      <Controls />
    </ThemeProviderMUI>
  );
  for (const mode of ['light', 'dark']) {
    if (mode === 'dark') fireEvent.click(screen.getByText('mode'));
    for (const variant of THEME_VARIANTS) {
      fireEvent.click(screen.getByText(variant));
      const colors = getVariantColors(mode === 'dark', variant);
      const root = document.documentElement;
      expect(root.getAttribute('data-theme-variant')).toBe(variant);
      expect(root.getAttribute('data-bs-theme')).toBe(mode);
      expect(root.style.getPropertyValue('--theme-primary')).toBe(
        colors.primary
      );
      expect(root.style.getPropertyValue('--theme-bg-paper')).toBe(
        colors.bgPaper
      );
      expect(root.style.getPropertyValue('--theme-text-primary')).toBe(
        colors.textPrimary
      );
      expect(root.style.getPropertyValue('--theme-bg-paper-rgb')).toMatch(
        /^\d+, \d+, \d+$/
      );
      expect(root.style.getPropertyValue('--mc-liquid-bg-strong')).toContain(
        'linear-gradient'
      );
      expect(screen.getByTestId('portal').textContent).toBe(
        `${colors.primary}|${colors.bgPaper}|${colors.textPrimary}`
      );
      expect(localStorage.getItem('theme_variant')).toBe(variant);
      expect(localStorage.getItem('theme')).toBe(mode);
    }
  }
  view.unmount();
  render(
    <ThemeProviderMUI>
      <Controls />
    </ThemeProviderMUI>
  );
  expect(document.documentElement.getAttribute('data-theme-variant')).toBe(
    'minimal'
  );
  expect(document.documentElement.getAttribute('data-bs-theme')).toBe('dark');
});

test('invalid saved variant falls back to Neo', () => {
  localStorage.setItem('theme_variant', 'unknown');
  render(
    <ThemeProviderMUI>
      <Controls />
    </ThemeProviderMUI>
  );
  expect(document.documentElement.getAttribute('data-theme-variant')).toBe(
    'neo'
  );
  expect(localStorage.getItem('theme_variant')).toBe('neo');
});

import { useLayoutEffect } from 'react';
import { alpha, decomposeColor } from '@mui/material/styles';
import { useThemeMode } from '../providers/ThemeProviderMUI';
import { getVariantColors } from '../theme/muiTheme';

export default function ThemeSync() {
  const { mode, variant } = useThemeMode();

  useLayoutEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const root = document.getElementById('root');
    const dark = mode === 'dark';
    const colors = getVariantColors(dark, variant);
    [html, body, root].filter(Boolean).forEach((element) => {
      element.classList.toggle('dark', dark);
    });
    body.classList.toggle('bg-dark', dark);
    body.classList.toggle('bg-light', !dark);
    html.setAttribute('data-theme', mode);
    html.setAttribute('data-bs-theme', mode);
    html.setAttribute('data-theme-variant', variant);
    body.setAttribute('data-theme-variant', variant);
    html.style.colorScheme = mode;

    // All CSS pages, Bootstrap components and portals inherit these tokens.
    const tokens = {
      primary: colors.primary,
      secondary: colors.secondary,
      success: colors.success,
      warning: colors.warning,
      error: colors.error,
      info: colors.info,
      'bg-default': colors.bgDefault,
      'bg-paper': colors.bgPaper,
      'bg-field': colors.field,
      'text-primary': colors.textPrimary,
      'text-secondary': colors.textSecondary,
      'border-color': colors.border,
      'primary-hover': colors.primaryHover,
      'on-primary': colors.onPrimary,
      'hero-accent': colors.heroAccent,
    };
    Object.entries(tokens).forEach(([name, value]) => {
      html.style.setProperty(`--theme-${name}`, value);
      html.style.setProperty(
        `--theme-${name}-rgb`,
        decomposeColor(value).values.slice(0, 3).join(', ')
      );
    });
    ['primary', 'secondary', 'success', 'warning', 'error', 'info'].forEach(
      (name) => {
        html.style.setProperty(
          `--theme-${name}-soft`,
          alpha(colors[name], dark ? 0.15 : 0.08)
        );
      }
    );
    html.style.setProperty(
      '--theme-gradient',
      `linear-gradient(135deg, ${colors.primary}, ${colors.secondary})`
    );
    html.style.setProperty('--theme-hero', colors.hero);
    html.style.setProperty(
      '--mc-liquid-bg',
      `linear-gradient(135deg, ${alpha(colors.bgPaper, dark ? 0.58 : 0.48)}, ${alpha(colors.bgDefault, dark ? 0.34 : 0.2)})`
    );
    html.style.setProperty(
      '--mc-liquid-bg-strong',
      `linear-gradient(135deg, ${alpha(colors.bgPaper, 0.96)}, ${alpha(colors.bgDefault, 0.92)})`
    );
    html.style.setProperty('--mc-liquid-border', colors.border);
    html.style.setProperty(
      '--mc-liquid-border-soft',
      alpha(colors.primary, dark ? 0.14 : 0.1)
    );
    html.style.setProperty('--mc-liquid-text', colors.textPrimary);
    html.style.setProperty('--mc-liquid-muted', colors.textSecondary);
    body.style.backgroundColor = colors.bgDefault;
    body.style.backgroundImage = dark ? colors.auraDark : colors.auraLight;
    body.style.backgroundAttachment = 'fixed';
    body.style.backgroundRepeat = 'no-repeat';
    body.style.backgroundSize = 'cover';
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', colors.bgDefault);
  }, [mode, variant]);

  return null;
}

import React from 'react';
import { Alert, Box, Grid, Paper, Stack, Typography } from '@mui/material';
import { useLanguage } from '../contexts/LanguageContext';
import {
  formatMorphologyValue as fmt,
  morphologyInfo,
  morphologyReason,
  morphologyText,
} from '../utils/morphologyIndices';

function ReferenceScale({ metric }) {
  if (![metric.p10, metric.p50, metric.p90].every(Number.isFinite)) return null;
  const points = [metric.p10, metric.p50, metric.p90, 0];
  if (Number.isFinite(metric.value)) points.push(metric.value);
  const padding = Math.max(
    0.5,
    (Math.max(...points) - Math.min(...points)) * 0.15
  );
  const min = Math.min(...points) - padding;
  const max = Math.max(...points) + padding;
  const x = (value) => 25 + ((value - min) / (max - min)) * 350;
  return (
    <svg
      viewBox="0 0 400 95"
      width="100%"
      role="img"
      aria-label={`0, P10 ${metric.p10}, P50 ${metric.p50}, P90 ${metric.p90}`}
    >
      <line x1="25" x2="375" y1="36" y2="36" stroke="#94a3b8" strokeWidth="4" />
      <line
        x1={x(metric.p10)}
        x2={x(metric.p90)}
        y1="36"
        y2="36"
        stroke="#0d9488"
        strokeWidth="7"
      />
      <line
        x1={x(0)}
        x2={x(0)}
        y1="12"
        y2="44"
        stroke="currentColor"
        strokeDasharray="3 3"
      />
      <text
        x={x(0)}
        y="10"
        textAnchor="middle"
        fill="currentColor"
        fontSize="11"
      >
        0
      </text>
      {[10, 50, 90].map((p) => (
        <g key={p}>
          <line
            x1={x(metric[`p${p}`])}
            x2={x(metric[`p${p}`])}
            y1="30"
            y2="45"
            stroke="#0f766e"
          />
          <text
            x={x(metric[`p${p}`])}
            y="62"
            textAnchor="middle"
            fill="currentColor"
            fontSize="11"
          >
            P{p}
          </text>
          <text
            x={x(metric[`p${p}`])}
            y="80"
            textAnchor="middle"
            fill="currentColor"
            fontSize="11"
          >
            {fmt(metric[`p${p}`])}
          </text>
        </g>
      ))}
      {Number.isFinite(metric.value) && (
        <circle
          cx={x(metric.value)}
          cy="36"
          r="6"
          fill="#4338ca"
          stroke="white"
          strokeWidth="2"
        />
      )}
    </svg>
  );
}

export default function MorphologyIndicesPanel({ data }) {
  const { lang } = useLanguage();
  const text = morphologyText(lang);
  const morphology = data || {};
  return (
    <Box sx={{ my: 3 }} data-testid="morphology-indices">
      <Alert severity="info" sx={{ mb: 2 }}>
        {text.note}
      </Alert>
      <Grid container spacing={2}>
        {['suyomi', 'smmi'].map((key) => {
          const metric = morphology[key] || { reason: 'legacy_record' };
          return (
            <Grid size={{ xs: 12, md: 6 }} key={key}>
              <Paper
                variant="outlined"
                sx={{ p: 2.5, borderRadius: 2, height: '100%' }}
              >
                <Typography variant="subtitle1" fontWeight={700}>
                  {text[key]}
                </Typography>
                <Typography variant="h4" sx={{ my: 1 }}>
                  {fmt(metric.value)}
                </Typography>
                <Typography>
                  {text[metric.classification] || text.unavailable}
                </Typography>
                {metric.reason && (
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ mt: 1 }}
                  >
                    {morphologyReason(metric.reason, lang)}
                  </Typography>
                )}
                <ReferenceScale metric={metric} />
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ mb: 1 }}
                >
                  {morphologyInfo(key, lang).meaning}
                </Typography>
                <Typography variant="caption" sx={{ overflowWrap: 'anywhere' }}>
                  {morphologyInfo(key, lang).formula}
                </Typography>
              </Paper>
            </Grid>
          );
        })}
      </Grid>
      <Stack
        direction="row"
        useFlexGap
        flexWrap="wrap"
        spacing={2}
        sx={{ mt: 2 }}
      >
        {['lu', 'll', 'q', 'ffmi', 'rl', 'rm'].map((key) => (
          <Typography variant="body2" key={key}>
            {key.toUpperCase()}: {fmt(morphology.raw?.[key])}
            {['lu', 'll'].includes(key)
              ? ' cm'
              : key === 'ffmi'
                ? ' kg/m²'
                : ''}
          </Typography>
        ))}
      </Stack>
      <Typography
        variant="caption"
        component="p"
        sx={{ mt: 1, overflowWrap: 'anywhere' }}
      >
        {morphology.model_version} · {morphology.reference_version} ·{' '}
        {morphology.reference_status}
      </Typography>
      <Typography variant="caption" component="p">
        {morphology.sex} ·{' '}
        {morphology.age_band
          ? `${morphology.age_band.from_month}–${morphology.age_band.to_completed_month} months`
          : '—'}{' '}
        · {morphology.bia_source || '—'}
      </Typography>
      <Typography variant="caption" component="p">
        {Object.entries(morphology.provenance || {})
          .filter(([, value]) => value)
          .map(([key, value]) => `${key}: ${value}`)
          .join(' · ')}
      </Typography>
    </Box>
  );
}

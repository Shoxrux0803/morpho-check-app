import React from 'react';
import { Alert, Chip, Paper, Stack, Typography } from '@mui/material';
import { useLanguage } from '../../contexts/LanguageContext';
import { reviewMeasurements } from '../../utils/measurementQuality';

export default function DatasetQualityPanel({ rows }) {
  const { t } = useLanguage();
  const quality = rows.map(reviewMeasurements);
  const missing = quality.filter((q) => q.missing.length).length;
  const flagged = quality.filter((q) => q.issues.length).length;
  const seen = new Set();
  let repeats = 0;
  rows.forEach((row) => {
    if (!row.subject_code || !row.examination_date) return;
    const key = JSON.stringify([
      row.created_by_id,
      row.subject_code,
      row.examination_date,
    ]);
    if (seen.has(key)) repeats += 1;
    seen.add(key);
  });
  return (
    <Paper variant="outlined" sx={{ p: 2, mb: 2, borderRadius: 3 }}>
      <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
        <Typography variant="body2" fontWeight={650} sx={{ mr: 1 }}>
          {t('qualityTitle')}
        </Typography>
        <Chip
          size="small"
          variant="outlined"
          label={`${t('qualityMissing')}: ${missing}`}
        />
        <Chip
          size="small"
          variant="outlined"
          color={flagged ? 'warning' : 'default'}
          label={`${t('qualityReview')}: ${flagged}`}
        />
        <Chip
          size="small"
          variant="outlined"
          color={repeats ? 'warning' : 'default'}
          label={`${t('qualityDuplicates')}: ${repeats}`}
        />
      </Stack>
      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ display: 'block', mt: 1 }}
      >
        {t('qualityScope', { count: rows.length })}
      </Typography>
      {repeats > 0 && (
        <Alert severity="warning" sx={{ mt: 1 }}>
          {t('qualityWarning')}
        </Alert>
      )}
    </Paper>
  );
}

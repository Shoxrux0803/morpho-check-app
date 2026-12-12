import React from 'react';
import {
  Paper,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { useLanguage } from '../contexts/LanguageContext';
import {
  formatMorphologyValue,
  morphologyText,
} from '../utils/morphologyIndices';

export function summarizeMorphology(records) {
  const groups = new Map();
  records.forEach((record) => {
    const snapshot = record.morphology_indices;
    if (!snapshot?.reference_version) return;
    ['suyomi', 'smmi'].forEach((index) => {
      const metric = snapshot[index];
      if (metric?.status !== 'available' || !Number.isFinite(metric.value))
        return;
      const region = record.region || record.settlement || '—';
      const key = JSON.stringify([region, snapshot.reference_version, index]);
      const group = groups.get(key) || {
        region,
        reference_version: snapshot.reference_version,
        index,
        values: [],
      };
      group.values.push(metric.value);
      groups.set(key, group);
    });
  });
  return [...groups.values()].map(({ values, ...group }) => ({
    ...group,
    n: values.length,
    mean: values.reduce((a, b) => a + b, 0) / values.length,
  }));
}

export default function MorphologyRegionalSummary({ rows = [], records }) {
  const { lang } = useLanguage();
  const text = morphologyText(lang);
  const data = records ? summarizeMorphology(records) : rows;
  return (
    <Paper variant="outlined" sx={{ p: 2, my: 3, overflowX: 'auto' }}>
      <Typography fontWeight={700}>
        SUYOMI / SMMI ·{' '}
        {lang === 'uz'
          ? 'Hududlar bo‘yicha tavsifiy statistika'
          : 'Descriptive statistics by region'}
      </Typography>
      <Typography variant="caption">{text.note}</Typography>
      <Table size="small">
        <TableHead>
          <TableRow>
            {['Region', 'Index', 'N', 'Mean', 'Reference'].map((value) => (
              <TableCell key={value}>{value}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {data.map((row) => (
            <TableRow
              key={`${row.region}-${row.reference_version}-${row.index}`}
            >
              <TableCell>{row.region}</TableCell>
              <TableCell>{text[row.index]}</TableCell>
              <TableCell>{row.n}</TableCell>
              <TableCell>{formatMorphologyValue(row.mean)}</TableCell>
              <TableCell>{row.reference_version}</TableCell>
            </TableRow>
          ))}
          {!data.length && (
            <TableRow>
              <TableCell colSpan={5}>{text.unavailable}</TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </Paper>
  );
}

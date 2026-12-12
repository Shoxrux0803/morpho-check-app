import React, { useEffect, useState } from 'react';
import {
  formatMorphologyValue,
  morphologyText,
} from '../../utils/morphologyIndices';
import {
  Alert,
  Box,
  CircularProgress,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useLanguage } from '../../contexts/LanguageContext';
import { ResearchApi } from '../../services/api';

export default function ChildTimeline({ record }) {
  const { t, lang } = useLanguage();
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    let active = true;
    setState({ loading: true });
    ResearchApi.timeline(record.id)
      .then((data) => {
        if (active) setState({ data });
      })
      .catch((error) => {
        if (active) setState({ error: error.message });
      });
    return () => {
      active = false;
    };
  }, [record.id]);
  const visits = state.data?.visits || [];
  const chartData = visits
    .filter((v) => v.date && Number(v.height) > 0)
    .map((v) => ({
      ...v,
      height: Number(v.height),
      date: v.date.slice(0, 10),
    }));
  return (
    <Paper variant="outlined" sx={{ p: 2.5, mb: 3, borderRadius: 3 }}>
      <Typography fontWeight={650} sx={{ mb: 1 }}>
        {t('timelineTitle')}
      </Typography>
      {state.loading && <CircularProgress size={22} />}
      {state.error && <Alert severity="error">{state.error}</Alert>}
      {state.data && (
        <>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {state.data.subject_code
              ? `${state.data.subject_code} · ${t('timelineVisits', { count: state.data.total })}`
              : t('timelineNoCode')}
          </Typography>
          {state.data.truncated && (
            <Alert severity="info">{t('timelineTruncated')}</Alert>
          )}
          {chartData.length > 1 && (
            <Box sx={{ height: 220, mb: 2 }}>
              <ResponsiveContainer>
                <LineChart
                  data={chartData}
                  margin={{ left: 0, right: 20, top: 15, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                  <YAxis
                    domain={['auto', 'auto']}
                    unit=" cm"
                    tick={{ fontSize: 10 }}
                  />
                  <Tooltip />
                  <Line
                    type="linear"
                    dataKey="height"
                    name={t('timelineHeight')}
                    stroke="#148578"
                    strokeWidth={2}
                    connectNulls={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </Box>
          )}
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  {[
                    t('timelineDate'),
                    t('timelineHeight'),
                    t('timelineWeight'),
                    'BMI (kg/m²)',
                    morphologyText(lang).suyomi,
                    morphologyText(lang).smmi,
                  ].map((v) => (
                    <TableCell key={v}>{v}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {visits.map((v) => (
                  <TableRow key={v.id}>
                    <TableCell>{v.date || '—'}</TableCell>
                    <TableCell>{v.height ?? '—'}</TableCell>
                    <TableCell>{v.weight ?? '—'}</TableCell>
                    <TableCell>
                      {v.height > 0 && v.weight > 0
                        ? (v.weight / (v.height / 100) ** 2).toFixed(1)
                        : '—'}
                    </TableCell>
                    {['suyomi', 'smmi'].map((key) => (
                      <TableCell
                        key={key}
                        title={v.morphology_indices?.reference_version || ''}
                      >
                        {formatMorphologyValue(
                          v.morphology_indices?.[key]?.value
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}
    </Paper>
  );
}

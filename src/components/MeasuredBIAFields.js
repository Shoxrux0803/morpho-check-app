import React from 'react';
import { Box, Stack, TextField, Typography } from '@mui/material';
import { SEGMENT_FIELDS } from '../utils/morphologyIndices';

/** Raw device inputs only. No synthetic defaults or derived segment masses. */
export default function MeasuredBIAFields({ value = {}, onChange }) {
  const update = (key, next) =>
    onChange({ ...value, source: 'device_measured', [key]: next });
  return (
    <Box sx={{ my: 2 }}>
      <Typography fontWeight={700} sx={{ mb: 2 }}>
        BIA · FFM / Segmental lean mass (kg)
      </Typography>
      <Stack direction="row" useFlexGap flexWrap="wrap" spacing={2}>
        <TextField
          label="FFM (kg)"
          type="number"
          value={value.ffm_measured_kg ?? ''}
          onChange={(e) =>
            update(
              'ffm_measured_kg',
              e.target.value === '' ? null : Number(e.target.value)
            )
          }
          inputProps={{ min: 0, step: 'any' }}
        />
        {SEGMENT_FIELDS.map(([key, , label]) => (
          <TextField
            key={key}
            label={label}
            type="number"
            value={value.segmental_lean_mass?.[key] ?? ''}
            inputProps={{ min: 0, step: 'any' }}
            onChange={(e) =>
              update('segmental_lean_mass', {
                ...value.segmental_lean_mass,
                [key]: e.target.value === '' ? null : Number(e.target.value),
              })
            }
          />
        ))}
        {[
          ['device_model', 'Device model / Qurilma modeli', 'text'],
          ['measurement_date', 'Measurement date / O‘lchov sanasi', 'date'],
          ['measurement_method', 'Measurement method / O‘lchov usuli', 'text'],
        ].map(([key, label, type]) => (
          <TextField
            key={key}
            label={label}
            type={type}
            value={value[key] || ''}
            onChange={(e) => update(key, e.target.value)}
            InputLabelProps={{ shrink: true }}
          />
        ))}
      </Stack>
    </Box>
  );
}

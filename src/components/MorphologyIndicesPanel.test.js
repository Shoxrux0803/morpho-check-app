import React from 'react';
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import MorphologyIndicesPanel from './MorphologyIndicesPanel';
import { LanguageProvider } from '../contexts/LanguageContext';
import { summarizeMorphology } from './MorphologyRegionalSummary';
import { hydrateBiaFormFields } from '../utils/morphologyIndices';

const snapshot = {
  reference_version: 'candidate-v1',
  reference_status: 'research_candidate_pending_author_release',
  raw: { lu: 30, ll: 60, q: 0.9, ffmi: 13.123456, rl: 2, rm: 3.2 },
  suyomi: {
    value: -0.1234567,
    p10: -1.31,
    p50: 0.02,
    p90: 1.25,
    status: 'available',
    classification: 'within',
  },
  smmi: {
    value: 0,
    p10: -1.28,
    p50: 0.0039,
    p90: 1.28,
    status: 'available',
    classification: 'within',
  },
};

test('renders both signed indices, zero and reference cutoffs at display precision', () => {
  localStorage.setItem('appLang', 'en');
  render(
    <LanguageProvider>
      <MorphologyIndicesPanel data={snapshot} />
    </LanguageProvider>
  );
  expect(
    screen.getByText(
      'Segmental length–fat-free mass concordance index (SUYOMI)'
    )
  ).toBeInTheDocument();
  expect(
    screen.getByText('Segmental morphology–mass proportionality index (SMMI)')
  ).toBeInTheDocument();
  expect(screen.getByText('-0.123')).toBeInTheDocument();
  expect(screen.getByText('0.000')).toBeInTheDocument();
  expect(screen.getAllByText('P10')).toHaveLength(2);
  expect(screen.getAllByText('P90')).toHaveLength(2);
  expect(screen.getByText(/candidate-v1/)).toBeInTheDocument();
  expect(snapshot.suyomi.value).toBe(-0.1234567);
});

test('shows independent missing input reason without converting it to zero', () => {
  localStorage.setItem('appLang', 'en');
  render(
    <LanguageProvider>
      <MorphologyIndicesPanel
        data={{
          ...snapshot,
          suyomi: {
            value: null,
            status: 'unavailable',
            reason: 'missing_or_invalid_ffm_kg',
          },
        }}
      />
    </LanguageProvider>
  );
  expect(screen.getByText('Unavailable')).toBeInTheDocument();
  expect(
    screen.getByText(/Device-measured total fat-free mass/)
  ).toBeInTheDocument();
  expect(screen.getByText('0.000')).toBeInTheDocument();
});

test('regional summaries exclude unavailable values and separate reference versions', () => {
  const rows = summarizeMorphology([
    { region: 'Jizzax', morphology_indices: snapshot },
    {
      region: 'Jizzax',
      morphology_indices: { ...snapshot, reference_version: 'candidate-v2' },
    },
    {
      region: 'Jizzax',
      morphology_indices: {
        ...snapshot,
        suyomi: { value: null, status: 'unavailable' },
        smmi: { value: null, status: 'unavailable' },
      },
    },
    { region: 'Other' },
  ]);
  expect(rows).toHaveLength(4);
  expect(rows.every((row) => row.n === 1)).toBe(true);
});

test('offline corrections hydrate exact device masses and preserve their source', () => {
  const data = hydrateBiaFormFields({
    bodyComposition: {
      ffmMeasuredKg: 14.1234567,
      segmentalLeanMass: {
        right_arm: 0.8,
        left_arm: 0.9,
        right_leg: 2.7,
        left_leg: 2.8,
      },
      source: 'device_measured',
      deviceModel: 'QA',
      measurementDate: '2026-12-12',
      measurementMethod: 'QA protocol',
    },
  });
  expect(data.ffmMeasuredKg).toBe(14.1234567);
  expect(data.armRightLeanKg).toBe(0.8);
  expect(data.legLeftLeanKg).toBe(2.8);
  expect(data.biaSource).toBe('device_measured');
  expect(data.biaProtocol).toBe('QA protocol');
});

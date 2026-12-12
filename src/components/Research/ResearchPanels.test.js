import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import {
  LanguageProvider,
  LANGUAGES,
  useLanguage,
} from '../../contexts/LanguageContext';
import { featureTranslations } from '../../utils/featureTranslations';
import { ResearchApi } from '../../services/api';
import ChildTimeline from './ChildTimeline';
import DatasetQualityPanel from './DatasetQualityPanel';

jest.mock('../../services/api', () => ({
  ResearchApi: { timeline: jest.fn() },
}));
function LanguageControls() {
  const { setLang } = useLanguage();
  return LANGUAGES.map(({ code }) => (
    <button key={code} onClick={() => setLang(code)}>
      {code}
    </button>
  ));
}

beforeEach(() => {
  localStorage.clear();
  ResearchApi.timeline.mockResolvedValue({
    subject_code: 'CHILD-1',
    total: 1,
    truncated: true,
    visits: [{ id: 1, date: '2026-11-10', height: 120, weight: 25 }],
  });
});

test('all eight languages have complete translations and preserve interpolation fields', () => {
  for (const { code } of LANGUAGES) {
    expect(Object.keys(featureTranslations[code]).sort()).toEqual(
      Object.keys(featureTranslations.en).sort()
    );
    for (const label of [
      'analysisFormTitle',
      'analysisResultTitle',
      'localDataSettings',
    ]) {
      expect(featureTranslations[code][label]).not.toContain('?');
    }
    for (const key of Object.keys(featureTranslations.en)) {
      expect(featureTranslations[code][key].trim()).not.toBe('');
      expect(featureTranslations[code][key].match(/\{\w+\}/g)).toEqual(
        featureTranslations.en[key].match(/\{\w+\}/g)
      );
    }
  }
});

test('research panels switch languages live without refetching or losing counts', async () => {
  const rows = [
    { created_by_id: 1, subject_code: 'A', examination_date: '2026-11-10' },
    { created_by_id: 1, subject_code: 'A', examination_date: '2026-11-10' },
  ];
  render(
    <LanguageProvider>
      <LanguageControls />
      <ChildTimeline record={{ id: 1 }} />
      <DatasetQualityPanel rows={rows} />
    </LanguageProvider>
  );
  await screen.findByText(/CHILD-1/);
  for (const { code } of LANGUAGES) {
    fireEvent.click(screen.getByText(code));
    const dict = featureTranslations[code];
    expect(screen.getByText(dict.timelineTitle)).toBeTruthy();
    expect(screen.getByText(dict.qualityTitle)).toBeTruthy();
    expect(screen.getByText(`${dict.qualityDuplicates}: 1`)).toBeTruthy();
    expect(
      screen.getByText(dict.qualityScope.replace('{count}', '2'))
    ).toBeTruthy();
    expect(screen.getByText(dict.timelineTruncated)).toBeTruthy();
    expect(screen.getByText(dict.timelineHeight)).toBeTruthy();
  }
  expect(ResearchApi.timeline).toHaveBeenCalledTimes(1);
});

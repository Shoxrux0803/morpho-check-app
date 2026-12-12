import React from 'react';
import { useLanguage } from '../contexts/LanguageContext';

export default function AnalysisPageHeader({ showingResults }) {
  const { t } = useLanguage();
  return (
    <header className="analysis-intro">
      <h1>{t(showingResults ? 'analysisResultTitle' : 'analysisFormTitle')}</h1>
    </header>
  );
}

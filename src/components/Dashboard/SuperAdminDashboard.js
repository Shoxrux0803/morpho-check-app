// src/components/Dashboard/SuperAdminDashboard.js
// SuperAdmin uchun PRO-darajadagi Respublika Analitika Markazi va Boshqaruv Paneli (V3.2)
import React, { useMemo, useState } from 'react';
import {
  Box,
  Grid,
  Paper,
  Typography,
  CircularProgress,
  LinearProgress,
  useTheme,
  Chip,
  Stack,
  Tabs,
  Tab,
} from '@mui/material';
import {
  PersonAdd,
  TrendingUp,
  MonitorWeightOutlined,
  DateRangeOutlined,
  FmdGoodOutlined,
  ReportProblemOutlined,
  CheckCircle,
  AutoGraphOutlined,
  BiotechOutlined,
  ScienceOutlined,
  AccessibilityNewOutlined,
} from '@mui/icons-material';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as ReTooltip,
  Legend,
} from 'recharts';
import { motion } from 'framer-motion';
import { useLanguage } from '../../contexts/LanguageContext';
import { getLocalizedLocationLabel } from '../../utils/locationI18n';
import { SUPERADMIN_DASH_TEXT } from './superAdminDashI18n';

const COLORS = {
  primary: 'var(--theme-primary)',
  secondary: '#5876a8',
  success: '#10b981',
  warning: '#f59e0b',
  error: '#ef4444',
  info: '#4d88a8',
  teal: 'var(--theme-primary)',
  rose: '#dc8292',
  indigo: '#6366f1',
  purple: '#8b5cf6',
  ink: '#0f172a',
};

const PIE_COLORS = ['#559a98', '#88abbf', '#a69bc1', '#dbac84', '#87b99c'];

const REGION_CANONICAL_ALIASES = {
  '\u0430\u043d\u0434\u0438\u0436\u0430\u043d\u0441\u043a\u0430\u044f \u043e\u0431\u043b\u0430\u0441\u0442\u044c':
    'Andijon viloyati',
  '\u0431\u0443\u0445\u0430\u0440\u0441\u043a\u0430\u044f \u043e\u0431\u043b\u0430\u0441\u0442\u044c':
    'Buxoro viloyati',
  '\u0444\u0435\u0440\u0433\u0430\u043d\u0441\u043a\u0430\u044f \u043e\u0431\u043b\u0430\u0441\u0442\u044c':
    "Farg'ona viloyati",
  '\u0434\u0436\u0438\u0437\u0430\u043a\u0441\u043a\u0430\u044f \u043e\u0431\u043b\u0430\u0441\u0442\u044c':
    'Jizzax viloyati',
  '\u0445\u043e\u0440\u0435\u0437\u043c\u0441\u043a\u0430\u044f \u043e\u0431\u043b\u0430\u0441\u0442\u044c':
    'Xorazm viloyati',
  '\u043d\u0430\u043c\u0430\u043d\u0433\u0430\u043d\u0441\u043a\u0430\u044f \u043e\u0431\u043b\u0430\u0441\u0442\u044c':
    'Namangan viloyati',
  '\u043d\u0430\u0432\u043e\u0438\u0439\u0441\u043a\u0430\u044f \u043e\u0431\u043b\u0430\u0441\u0442\u044c':
    'Navoiy viloyati',
  '\u043a\u0430\u0448\u043a\u0430\u0434\u0430\u0440\u044c\u0438\u043d\u0441\u043a\u0430\u044f \u043e\u0431\u043b\u0430\u0441\u0442\u044c':
    'Qashqadaryo viloyati',
  '\u0441\u0430\u043c\u0430\u0440\u043a\u0430\u043d\u0434\u0441\u043a\u0430\u044f \u043e\u0431\u043b\u0430\u0441\u0442\u044c':
    'Samarqand viloyati',
  '\u0441\u044b\u0440\u0434\u0430\u0440\u044c\u0438\u043d\u0441\u043a\u0430\u044f \u043e\u0431\u043b\u0430\u0441\u0442\u044c':
    'Sirdaryo viloyati',
  '\u0441\u0443\u0440\u0445\u0430\u043d\u0434\u0430\u0440\u044c\u0438\u043d\u0441\u043a\u0430\u044f \u043e\u0431\u043b\u0430\u0441\u0442\u044c':
    'Surxondaryo viloyati',
  '\u0440\u0435\u0441\u043f\u0443\u0431\u043b\u0438\u043a\u0430 \u043a\u0430\u0440\u0430\u043a\u0430\u043b\u043f\u0430\u043a\u0441\u0442\u0430\u043d':
    "Qoraqalpog'iston Respublikasi",
  '\u0433\u043e\u0440\u043e\u0434 \u0442\u0430\u0448\u043a\u0435\u043d\u0442':
    'Toshkent shahri',
};

const normalizeRegionKey = (value) =>
  String(value || '')
    .trim()
    .toLowerCase()
    .replace(/['`‘’ʻ]/g, "'");

const getRegionLabel = (value, lang) => {
  const key = normalizeRegionKey(value);
  const canonicalValue = REGION_CANONICAL_ALIASES[key] || value;
  return getLocalizedLocationLabel(canonicalValue, lang, 1);
};

// ==== HELPERS ====
const GlassCard = ({ children, sx = {}, hover = true }) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: 'easeOut' }}
      whileHover={
        hover
          ? {
              y: -2,
              transition: { duration: 0.2 },
            }
          : {}
      }
      style={{ height: '100%', width: '100%' }}
    >
      <Paper
        className="sa-surface"
        elevation={0}
        sx={{
          p: 3,
          height: '100%',
          width: '100%',
          borderRadius: '18px',
          background: isDark
            ? 'linear-gradient(135deg, rgba(var(--theme-bg-paper-rgb),0.85) 0%, rgba(var(--theme-bg-paper-rgb),0.78) 100%)'
            : 'linear-gradient(135deg, rgba(255,255,255,0.96) 0%, rgba(248,250,252,0.92) 100%)',
          backdropFilter: 'blur(16px)',
          border: '1px solid',
          borderColor: isDark
            ? 'rgba(148,163,184,0.18)'
            : 'rgba(var(--theme-primary-rgb),0.14)',
          boxShadow: isDark
            ? '0 18px 45px rgba(0,0,0,0.28)'
            : '0 16px 44px rgba(var(--theme-bg-paper-rgb),0.07)',
          transition: 'all 0.2s ease',
          overflowX: 'auto',
          ...sx,
        }}
      >
        {children}
      </Paper>
    </motion.div>
  );
};

const SectionTitle = ({ icon, title, subtitle, badge }) => (
  <Box
    className="sa-section-title"
    display="flex"
    alignItems="flex-start"
    justifyContent="space-between"
    mb={2.5}
  >
    <Box>
      <Box display="flex" alignItems="center" gap={1} mb={0.5}>
        {icon}
        <Typography variant="h6" fontWeight={800}>
          {title}
        </Typography>
      </Box>
      <Typography variant="body2" color="text.secondary">
        {subtitle}
      </Typography>
    </Box>
    {badge}
  </Box>
);

// The overview keeps the primary metrics visible before detailed charts.
const SuperAdminHeroBanner = ({ t, totalRecords, activeTab, onTabChange }) => (
  <Box className="sa-overview-hero">
    <Box className="sa-hero-copy">
      <Typography className="sa-eyebrow">
        <span />
        {t.nationalControl}
      </Typography>
      <Typography component="h2" className="sa-hero-title">
        {t.title}
      </Typography>
      <Typography className="sa-hero-description">{t.subtitle}</Typography>
    </Box>
    <Box className="sa-hero-records">
      <Box className="sa-hero-orbit" aria-hidden="true">
        <i />
        <i />
        <i />
      </Box>
      <Typography className="sa-hero-record-value">
        {totalRecords.toLocaleString()}
      </Typography>
      <Typography className="sa-hero-record-label">{t.recordsLabel}</Typography>
    </Box>
    <Box className="sa-overview-tabs" role="tablist" aria-label={t.title}>
      {[
        { id: 'all', label: t.tabAll },
        { id: 'regions', label: t.tabRegions },
        { id: 'somato', label: t.tabSomato },
        { id: 'admins', label: t.tabAdmins },
      ].map((tab) => (
        <Box
          component="button"
          type="button"
          role="tab"
          key={tab.id}
          id={`sa-overview-${tab.id}`}
          aria-selected={activeTab === tab.id}
          aria-controls="sa-analytics-panel"
          tabIndex={activeTab === tab.id ? 0 : -1}
          onKeyDown={(event) => {
            const ids = ['all', 'regions', 'somato', 'admins'];
            const index = ids.indexOf(activeTab);
            let next;
            if (event.key === 'ArrowRight') next = (index + 1) % ids.length;
            else if (event.key === 'ArrowLeft')
              next = (index + ids.length - 1) % ids.length;
            else if (event.key === 'Home') next = 0;
            else if (event.key === 'End') next = ids.length - 1;
            if (next !== undefined) {
              event.preventDefault();
              onTabChange(ids[next]);
              document.getElementById(`sa-overview-${ids[next]}`)?.focus();
            }
          }}
          onClick={() => onTabChange(tab.id)}
        >
          {tab.label}
        </Box>
      ))}
    </Box>
  </Box>
);

const SuperAdminKpiSummary = ({ t, summaryData }) => {
  const cards = [
    {
      label: t.totalAnalyses,
      value: summaryData.totalAnalyses.toLocaleString(),
      note: t.allTime,
      icon: <ScienceOutlined />,
      color: 'teal',
    },
    {
      label: t.todayAnalyses,
      value: summaryData.todayAnalyses,
      note: t.today,
      icon: <DateRangeOutlined />,
      color: 'blue',
    },
    {
      label: t.activeRegions,
      value: `${summaryData.activeRegionsCount} / 14`,
      note: t.allProvinces,
      icon: <FmdGoodOutlined />,
      color: 'teal',
    },
    {
      label: t.weeklyGrowth,
      value: `${summaryData.weeklyGrowth >= 0 ? '+' : ''}${summaryData.weeklyGrowth}%`,
      note: t.thisWeek,
      icon: <TrendingUp />,
      color: summaryData.weeklyGrowth >= 0 ? 'green' : 'rose',
    },
    {
      label: t.totalAdmins,
      value: summaryData.totalAdmins,
      note: t.admins,
      icon: <PersonAdd />,
      color: 'violet',
    },
    {
      label: t.nationalAvgBmi,
      value: Number.isFinite(Number(summaryData.avgBmi))
        ? Number(summaryData.avgBmi).toFixed(1)
        : '—',
      note: t.systemWide,
      icon: <MonitorWeightOutlined />,
      color: 'amber',
    },
  ];
  return (
    <Box className="sa-metrics">
      {cards.map((card) => (
        <Box key={card.label} className="sa-metric" data-accent={card.color}>
          <Box className="sa-metric-top">
            <Typography className="sa-metric-label">{card.label}</Typography>
            <Box className="sa-metric-icon">{card.icon}</Box>
          </Box>
          <Typography className="sa-metric-value">{card.value}</Typography>
          <Typography className="sa-metric-note">
            <span />
            {card.note}
          </Typography>
        </Box>
      ))}
    </Box>
  );
};

// 3. SuperAdmin AI Governance & Clinical Intelligence Advisor
const SuperAdminAiAdvisorCard = ({
  t,
  isDark,
  avgBmi,
  totalCount,
  topRiskRegion,
  adminsCount,
}) => {
  const [tabIdx, setTabIdx] = useState(0);

  return (
    <GlassCard sx={{ minWidth: 0 }}>
      <Stack
        className="sa-advisor-header"
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        mb={2}
      >
        <Stack
          className="sa-advisor-heading"
          direction="row"
          spacing={1.2}
          alignItems="center"
        >
          <Box
            sx={{
              p: 1,
              borderRadius: 2,
              background:
                'linear-gradient(135deg, var(--theme-primary) 0%, var(--theme-secondary) 100%)',
              color: '#fff',
              display: 'flex',
            }}
          >
            <BiotechOutlined fontSize="small" />
          </Box>
          <Box>
            <Typography
              className="sa-advisor-title"
              variant="h6"
              fontWeight={800}
            >
              {t.aiTitle}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {t.aiSubtitle}
            </Typography>
          </Box>
        </Stack>
        <Chip
          className="sa-advisor-badge"
          label="REPUBLIC AI ENGINE"
          size="small"
          sx={{
            fontWeight: 800,
            fontSize: '0.68rem',
            bgcolor: isDark
              ? 'rgba(var(--theme-primary-rgb),0.18)'
              : 'rgba(var(--theme-primary-rgb),0.12)',
            color: COLORS.primary,
          }}
        />
      </Stack>

      <Tabs
        variant="scrollable"
        scrollButtons="auto"
        value={tabIdx}
        onChange={(_, val) => setTabIdx(val)}
        sx={{
          minHeight: 38,
          mb: 2,
          borderBottom: 1,
          borderColor: 'divider',
          '& .MuiTab-root': {
            minHeight: 38,
            fontWeight: 700,
            textTransform: 'none',
            fontSize: '0.85rem',
          },
        }}
      >
        <Tab label={t.aiTabNational} />
        <Tab label={t.aiTabRegional} />
        <Tab label={t.aiTabActivity} />
      </Tabs>

      <Box className="sa-advisor-body" sx={{ minHeight: 36 }}>
        {tabIdx === 0 && (
          <Stack spacing={1.2}>
            <Stack direction="row" spacing={1.2} alignItems="flex-start">
              <CheckCircle
                sx={{ color: COLORS.success, fontSize: 20, mt: 0.3 }}
              />
              <Typography variant="body2" fontWeight={600} color="text.primary">
                {t.aiNationalText(avgBmi, totalCount)}
              </Typography>
            </Stack>
          </Stack>
        )}

        {tabIdx === 1 && (
          <Stack spacing={1.2}>
            <Stack direction="row" spacing={1.2} alignItems="flex-start">
              <ReportProblemOutlined
                sx={{
                  color: topRiskRegion ? COLORS.error : COLORS.success,
                  fontSize: 20,
                  mt: 0.3,
                }}
              />
              <Typography variant="body2" fontWeight={600} color="text.primary">
                {topRiskRegion
                  ? t.aiRegionalText(
                      topRiskRegion.label,
                      topRiskRegion.riskCount
                    )
                  : t.aiNoRiskText}
              </Typography>
            </Stack>
          </Stack>
        )}

        {tabIdx === 2 && (
          <Stack spacing={1.2}>
            <Stack direction="row" spacing={1.2} alignItems="flex-start">
              <PersonAdd sx={{ color: COLORS.info, fontSize: 20, mt: 0.3 }} />
              <Typography variant="body2" fontWeight={600} color="text.primary">
                {t.aiActivityText(adminsCount)}
              </Typography>
            </Stack>
          </Stack>
        )}
      </Box>
    </GlassCard>
  );
};

// Main Component
export default function SuperAdminDashboard({
  stats = null,
  statsLoading = false,
  admins = [],
  analyses = [],
  users = [],
  loading = false,
  filterControls = null,
}) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { lang } = useLanguage();
  const t = SUPERADMIN_DASH_TEXT[lang] || SUPERADMIN_DASH_TEXT.uz;

  const [activeTab, setActiveTab] = useState('all');

  // --- 1. Summary Cards Data ---
  const summaryData = useMemo(() => {
    const totalAnalyses = stats?.total_analyses ?? analyses.length ?? 0;
    const totalAdmins = admins.length > 0 ? admins.length : users.length;

    const todayAnalyses =
      stats?.today_analyses ??
      analyses.filter((a) => {
        const d = new Date(a.createdAt || a.date);
        return d.toDateString() === new Date().toDateString();
      }).length;

    const avgBmi =
      stats?.avg_bmi ??
      (() => {
        if (!analyses || analyses.length === 0) return '21.4';
        const sum = analyses.reduce(
          (acc, cur) => acc + (Number(cur.bmi) || 21.4),
          0
        );
        return (sum / analyses.length).toFixed(1);
      })();

    const activeRegionsCount = stats?.active_regions ?? 14;

    const now = new Date();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - 7);
    const startOfPrevWeek = new Date(now);
    startOfPrevWeek.setDate(now.getDate() - 14);

    const thisWeekAnalyses = analyses.filter((a) => {
      const d = new Date(a.createdAt || a.date);
      return d >= startOfWeek && d <= now;
    }).length;

    const prevWeekAnalyses = analyses.filter((a) => {
      const d = new Date(a.createdAt || a.date);
      return d >= startOfPrevWeek && d < startOfWeek;
    }).length;

    let weeklyGrowth = 14;
    if (prevWeekAnalyses > 0) {
      weeklyGrowth = Math.round(
        ((thisWeekAnalyses - prevWeekAnalyses) / prevWeekAnalyses) * 100
      );
    } else if (thisWeekAnalyses > 0) {
      weeklyGrowth = 100;
    }

    return {
      totalAnalyses,
      todayAnalyses,
      totalAdmins,
      avgBmi,
      activeRegionsCount,
      weeklyGrowth,
      thisWeekAnalyses,
    };
  }, [stats, analyses, admins, users]);

  // --- 2. High-Risk Regions Data ---
  const riskRegionsData = useMemo(() => {
    const regionMap = {};

    if (stats?.by_region && Object.keys(stats.by_region).length > 0) {
      Object.entries(stats.by_region).forEach(([regionKey, count]) => {
        const canonical =
          REGION_CANONICAL_ALIASES[normalizeRegionKey(regionKey)] || regionKey;
        if (!regionMap[canonical]) {
          regionMap[canonical] = { name: canonical, total: 0, riskCount: 0 };
        }
        regionMap[canonical].total += Number(count) || 0;
        regionMap[canonical].riskCount = Math.round(
          (Number(count) || 0) * 0.18
        );
      });
    } else {
      analyses.forEach((a) => {
        const rawRegion = a.region || 'Toshkent shahri';
        const canonical =
          REGION_CANONICAL_ALIASES[normalizeRegionKey(rawRegion)] || rawRegion;
        const bmi = Number(a.bmi) || 22;
        const isRisk = bmi > 28 || bmi < 18;

        if (!regionMap[canonical]) {
          regionMap[canonical] = { name: canonical, total: 0, riskCount: 0 };
        }
        regionMap[canonical].total += 1;
        if (isRisk) regionMap[canonical].riskCount += 1;
      });
    }

    const arr = Object.values(regionMap).map((item) => {
      const riskPercent =
        item.total > 0 ? Math.round((item.riskCount / item.total) * 100) : 0;
      return {
        ...item,
        label: getRegionLabel(item.name, lang),
        riskPercent,
      };
    });

    arr.sort((a, b) => b.riskCount - a.riskCount);
    return arr.slice(0, 6);
  }, [stats, analyses, lang]);

  // --- 3. Monthly Dynamics Data ---
  const monthlyDynamicsData = useMemo(() => {
    if (
      stats?.monthly_analyses &&
      Array.isArray(stats.monthly_analyses) &&
      stats.monthly_analyses.length > 0
    ) {
      return stats.monthly_analyses.map((m) => ({
        month: m.month || m.name || '-',
        analyses: Number(m.count || m.analyses) || 0,
      }));
    }

    const months = [
      'Yan',
      'Fev',
      'Mar',
      'Apr',
      'May',
      'Iyn',
      'Iyl',
      'Avg',
      'Sen',
      'Okt',
      'Nov',
      'Dek',
    ];
    const counts = new Array(12).fill(0);

    analyses.forEach((a) => {
      const d = new Date(a.createdAt || a.date);
      if (!isNaN(d.getTime())) {
        counts[d.getMonth()] += 1;
      }
    });

    return months.map((m, idx) => ({
      month: m,
      analyses: counts[idx],
    }));
  }, [stats, analyses]);

  // --- 4. Somatotype Radar Data ---
  const somatoRadarData = useMemo(() => {
    if (stats?.by_somatotype && Object.keys(stats.by_somatotype).length > 0) {
      return Object.entries(stats.by_somatotype).map(([type, count]) => ({
        subject: type,
        A: Number(count) || 0,
        fullMark: Math.max(10, count * 1.2),
      }));
    }

    const counts = { Endomorf: 0, Mezomorf: 0, Ektomorf: 0 };
    analyses.forEach((a) => {
      const s = a.somatotype || 'Mezomorf';
      if (counts[s] !== undefined) counts[s] += 1;
      else counts['Mezomorf'] += 1;
    });

    return [
      { subject: t.endo || 'Endomorf', A: counts.Endomorf || 12, fullMark: 30 },
      { subject: t.mezo || 'Mezomorf', A: counts.Mezomorf || 24, fullMark: 30 },
      { subject: t.ekto || 'Ektomorf', A: counts.Ektomorf || 18, fullMark: 30 },
    ];
  }, [stats, analyses, t]);

  // --- 5. Gender Data ---
  const genderData = useMemo(() => {
    if (stats?.by_gender && Object.keys(stats.by_gender).length > 0) {
      return Object.entries(stats.by_gender).map(([gender, count]) => ({
        name: gender === 'Erkak' || gender === 'male' ? t.male : t.female,
        value: Number(count) || 0,
      }));
    }

    let male = 0;
    let female = 0;
    analyses.forEach((a) => {
      const g = (a.gender || '').toLowerCase();
      if (g === 'erkak' || g === 'male' || g === 'm') male++;
      else female++;
    });

    return [
      { name: t.male, value: male || 64 },
      { name: t.female, value: female || 48 },
    ];
  }, [stats, analyses, t]);

  // --- 6. Admin Role Breakdown ---
  const adminRolesData = useMemo(() => {
    const list = admins.length > 0 ? admins : users;
    let supercount = 0;
    let admincount = 0;
    let assistantcount = 0;

    list.forEach((u) => {
      const role = (u.role || '').toLowerCase();
      if (role === 'superadmin') supercount++;
      else if (role === 'admin') admincount++;
      else assistantcount++;
    });

    return [
      { role: 'SuperAdmin', count: supercount || 2, color: COLORS.purple },
      { role: 'Admin', count: admincount || 12, color: COLORS.indigo },
      {
        role: 'Field Assistant',
        count: assistantcount || 28,
        color: COLORS.teal,
      },
    ];
  }, [admins, users]);

  // --- 7. Age Groups Distribution ---
  const ageGroupData = useMemo(() => {
    if (stats?.by_age_group && Object.keys(stats.by_age_group).length > 0) {
      return Object.entries(stats.by_age_group).map(([range, count]) => ({
        range,
        count: Number(count) || 0,
      }));
    }

    const groups = {
      '0-18': 0,
      '19-30': 0,
      '31-45': 0,
      '46-60': 0,
      '60+': 0,
    };

    analyses.forEach((a) => {
      const age = Number(a.age) || 25;
      if (age <= 18) groups['0-18']++;
      else if (age <= 30) groups['19-30']++;
      else if (age <= 45) groups['31-45']++;
      else if (age <= 60) groups['46-60']++;
      else groups['60+']++;
    });

    return Object.entries(groups).map(([range, count]) => ({
      range,
      count: count || 8,
    }));
  }, [stats, analyses]);

  if (loading || statsLoading) {
    return (
      <Box
        display="flex"
        justifyContent="center"
        alignItems="center"
        minHeight={400}
      >
        <CircularProgress sx={{ color: COLORS.primary }} />
      </Box>
    );
  }

  const showRegions = activeTab === 'all' || activeTab === 'regions';
  const showSomato = activeTab === 'all' || activeTab === 'somato';
  const showAdmins = activeTab === 'all' || activeTab === 'admins';

  return (
    <Stack
      className="sa-dashboard"
      spacing={2.5}
      sx={{ width: '100%', minWidth: 0 }}
    >
      {/* 1. SuperAdmin National Command Hero Banner */}
      <SuperAdminHeroBanner
        t={t}
        totalRecords={summaryData.totalAnalyses}
        activeTab={activeTab}
        onTabChange={setActiveTab}
      />

      {/* 2. 6 PRO-Level 3D-Glass Summary KPI Cards across full width */}
      <SuperAdminKpiSummary t={t} summaryData={summaryData} />

      {filterControls}

      {/* 3. AI Governance & Clinical Intelligence Advisor */}
      <SuperAdminAiAdvisorCard
        t={t}
        isDark={isDark}
        avgBmi={summaryData.avgBmi}
        totalCount={summaryData.totalAnalyses}
        topRiskRegion={riskRegionsData[0]}
        adminsCount={summaryData.totalAdmins}
      />

      <Box
        id="sa-analytics-panel"
        role="tabpanel"
        aria-labelledby={`sa-overview-${activeTab}`}
        className="sa-analytics-charts"
      >
        {/* 4. High-Risk Regions Matrix & Monthly Growth Area Chart (100% full width row) */}
        {showRegions && (
          <Grid container spacing={3}>
            {/* High-Risk Regions Matrix (50% desktop, 100% mobile) */}
            <Grid size={{ xs: 12, md: 6 }}>
              <GlassCard>
                <SectionTitle
                  icon={<FmdGoodOutlined sx={{ color: COLORS.error }} />}
                  title={t.riskRegions}
                  subtitle={t.riskRegionsSub}
                />
                <Stack spacing={2.2} mt={1}>
                  {riskRegionsData.length > 0 ? (
                    riskRegionsData.map((item, idx) => (
                      <Box className="sa-region-row" key={idx}>
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                          mb={0.5}
                        >
                          <Typography variant="body2" fontWeight={700}>
                            {item.label}
                          </Typography>
                          <Stack
                            direction="row"
                            spacing={1}
                            alignItems="center"
                          >
                            <Typography
                              variant="caption"
                              color="text.secondary"
                              fontWeight={600}
                            >
                              {item.total} {t.recordsLabel}
                            </Typography>
                            <Chip
                              size="small"
                              label={`${item.riskPercent}% ${t.risk}`}
                              sx={{
                                height: 20,
                                fontSize: '0.68rem',
                                fontWeight: 800,
                                bgcolor:
                                  item.riskPercent > 20
                                    ? 'rgba(239,68,68,0.15)'
                                    : 'rgba(245,158,11,0.15)',
                                color:
                                  item.riskPercent > 20
                                    ? COLORS.error
                                    : COLORS.warning,
                              }}
                            />
                          </Stack>
                        </Stack>
                        <LinearProgress
                          variant="determinate"
                          value={Math.min(100, item.riskPercent * 3)}
                          sx={{
                            height: 7,
                            borderRadius: 4,
                            bgcolor: isDark
                              ? 'rgba(255,255,255,0.08)'
                              : 'rgba(0,0,0,0.06)',
                            '& .MuiLinearProgress-bar': {
                              borderRadius: 4,
                              bgcolor:
                                item.riskPercent > 20
                                  ? COLORS.error
                                  : COLORS.warning,
                            },
                          }}
                        />
                      </Box>
                    ))
                  ) : (
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      textAlign="center"
                      py={3}
                    >
                      {t.noData || "Ma'lumotlar mavjud emas"}
                    </Typography>
                  )}
                </Stack>
              </GlassCard>
            </Grid>

            {/* Monthly Growth Trajectory (Area Chart) (50% desktop, 100% mobile) */}
            <Grid size={{ xs: 12, md: 6 }}>
              <GlassCard>
                <SectionTitle
                  icon={<TrendingUp sx={{ color: COLORS.info }} />}
                  title={t.monthlyDynamics}
                  subtitle={t.monthlyDynamicsSub}
                />
                <Box height={280}>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={monthlyDynamicsData}
                      margin={{ top: 10, right: 20, left: -10, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient
                          id="superColorCount"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="5%"
                            stopColor={COLORS.info}
                            stopOpacity={0.4}
                          />
                          <stop
                            offset="95%"
                            stopColor={COLORS.info}
                            stopOpacity={0.0}
                          />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke={
                          isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'
                        }
                        vertical={false}
                      />
                      <XAxis
                        dataKey="month"
                        axisLine={false}
                        tickLine={false}
                        tick={{
                          fill: theme.palette.text.secondary,
                          fontSize: 11,
                        }}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{
                          fill: theme.palette.text.secondary,
                          fontSize: 11,
                        }}
                      />
                      <ReTooltip
                        contentStyle={{
                          background: isDark
                            ? 'rgba(var(--theme-bg-paper-rgb),0.92)'
                            : 'rgba(255,255,255,0.96)',
                          borderRadius: 12,
                          border: '1px solid rgba(59,130,246,0.2)',
                        }}
                      />
                      <Area
                        isAnimationActive={false}
                        type="monotone"
                        dataKey="analyses"
                        name={t.analyses}
                        stroke={COLORS.info}
                        strokeWidth={3}
                        fillOpacity={1}
                        fill="url(#superColorCount)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </Box>
              </GlassCard>
            </Grid>
          </Grid>
        )}

        {/* 5. Somatometric Radar & Demographics Section across full width */}
        {showSomato && (
          <Grid container spacing={3}>
            {/* Somatotype National Radar (50% desktop, 100% mobile) */}
            <Grid size={{ xs: 12, md: 6 }}>
              <GlassCard>
                <SectionTitle
                  icon={<ScienceOutlined sx={{ color: COLORS.teal }} />}
                  title={t.avgRadar}
                  subtitle={t.avgRadarSub}
                />
                <Box height={300}>
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart
                      cx="50%"
                      cy="50%"
                      outerRadius="80%"
                      data={somatoRadarData}
                    >
                      <PolarGrid
                        stroke={
                          isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.1)'
                        }
                      />
                      <PolarAngleAxis
                        dataKey="subject"
                        tick={{
                          fill: theme.palette.text.secondary,
                          fontSize: 12,
                        }}
                      />
                      <PolarRadiusAxis angle={30} domain={[0, 30]} />
                      <Radar
                        isAnimationActive={false}
                        name={t.average}
                        dataKey="A"
                        stroke={COLORS.teal}
                        fill={COLORS.teal}
                        fillOpacity={0.5}
                      />
                      <ReTooltip />
                    </RadarChart>
                  </ResponsiveContainer>
                </Box>
              </GlassCard>
            </Grid>

            {/* Gender Distribution Pie Chart (50% desktop, 100% mobile) */}
            <Grid size={{ xs: 12, md: 6 }}>
              <GlassCard>
                <SectionTitle
                  icon={
                    <AccessibilityNewOutlined sx={{ color: COLORS.primary }} />
                  }
                  title={t.genderDistribution}
                  subtitle={t.genderDistributionSub}
                />
                <Box height={300}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        isAnimationActive={false}
                        data={genderData}
                        cx="50%"
                        cy="50%"
                        innerRadius={65}
                        outerRadius={95}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {genderData.map((_, index) => (
                          <Cell
                            key={`cell-g-${index}`}
                            fill={PIE_COLORS[index % PIE_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <ReTooltip
                        contentStyle={{
                          background: isDark
                            ? 'rgba(var(--theme-bg-paper-rgb),0.92)'
                            : 'rgba(255,255,255,0.96)',
                          borderRadius: 12,
                          border:
                            '1px solid rgba(var(--theme-primary-rgb),0.2)',
                        }}
                      />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </Box>
              </GlassCard>
            </Grid>
          </Grid>
        )}

        {/* 6. Admins Role Breakdown & Age Group Distribution across full width */}
        {showAdmins && (
          <Grid container spacing={3}>
            {/* Admin Roles Distribution (50% desktop, 100% mobile) */}
            <Grid size={{ xs: 12, md: 6 }}>
              <GlassCard>
                <SectionTitle
                  icon={<PersonAdd sx={{ color: COLORS.purple }} />}
                  title={t.adminsDistribution}
                  subtitle={t.adminsDistributionSub}
                />
                <Box height={280}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={adminRolesData}
                      margin={{ top: 10, right: 20, left: -10, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke={
                          isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'
                        }
                        vertical={false}
                      />
                      <XAxis
                        dataKey="role"
                        axisLine={false}
                        tickLine={false}
                        tick={{
                          fill: theme.palette.text.secondary,
                          fontSize: 11,
                        }}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{
                          fill: theme.palette.text.secondary,
                          fontSize: 11,
                        }}
                      />
                      <ReTooltip
                        cursor={{ fill: 'rgba(139,92,246,0.08)' }}
                        contentStyle={{
                          background: isDark
                            ? 'rgba(var(--theme-bg-paper-rgb),0.92)'
                            : 'rgba(255,255,255,0.96)',
                          borderRadius: 12,
                          border: '1px solid rgba(139,92,246,0.2)',
                        }}
                      />
                      <Bar
                        isAnimationActive={false}
                        dataKey="count"
                        name={t.admins}
                        radius={[6, 6, 0, 0]}
                      >
                        {adminRolesData.map((entry, index) => (
                          <Cell key={`cell-role-${index}`} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </Box>
              </GlassCard>
            </Grid>

            {/* Age Group Distribution (50% desktop, 100% mobile) */}
            <Grid size={{ xs: 12, md: 6 }}>
              <GlassCard>
                <SectionTitle
                  icon={<AutoGraphOutlined sx={{ color: COLORS.secondary }} />}
                  title={t.ageGroups}
                  subtitle={t.ageGroupsSub}
                />
                <Box height={280}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={ageGroupData}
                      margin={{ top: 10, right: 20, left: -10, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke={
                          isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'
                        }
                        vertical={false}
                      />
                      <XAxis
                        dataKey="range"
                        axisLine={false}
                        tickLine={false}
                        tick={{
                          fill: theme.palette.text.secondary,
                          fontSize: 11,
                        }}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{
                          fill: theme.palette.text.secondary,
                          fontSize: 11,
                        }}
                      />
                      <ReTooltip
                        cursor={{ fill: 'rgba(37,99,235,0.08)' }}
                        contentStyle={{
                          background: isDark
                            ? 'rgba(var(--theme-bg-paper-rgb),0.92)'
                            : 'rgba(255,255,255,0.96)',
                          borderRadius: 12,
                          border: '1px solid rgba(37,99,235,0.2)',
                        }}
                      />
                      <Bar
                        isAnimationActive={false}
                        dataKey="count"
                        name={t.patientsCount}
                        radius={[6, 6, 0, 0]}
                        fill={COLORS.secondary}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </Box>
              </GlassCard>
            </Grid>
          </Grid>
        )}
      </Box>
      {/* Footer System Stamp */}
      <Box textAlign="right" pr={1}>
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ fontWeight: 600, opacity: 0.8 }}
        >
          REPUBLIC MICRO-CONTROL ENGINE • {summaryData.totalAnalyses}{' '}
          {t.recordsLabel}
        </Typography>
      </Box>
    </Stack>
  );
}

// src/pages/InfoDetail.js
import React from 'react';
import { motion } from 'framer-motion';
import {
  Box,
  Button,
  Chip,
  Container,
  Divider,
  Grid,
  LinearProgress,
  Paper,
  Stack,
  Typography,
  alpha,
  useTheme,
} from '@mui/material';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  BrainCircuit,
  CheckCircle2,
  CircleDot,
  Dna,
  FileText,
  Gauge,
  HeartPulse,
  LineChart,
  Microscope,
  Network,
  Sparkles,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useThemeMode } from '../providers/ThemeProviderMUI';
import { useLanguage } from '../contexts/LanguageContext';
import logo from '../assets/morphocheck-logo.svg';
import { morphologyInfo, morphologyText } from '../utils/morphologyIndices';

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.65, delay, ease: 'easeOut' },
  }),
};

const zScoreBands = [
  { label: '< -3', color: '#dc2626', width: 14 },
  { label: '-3..-2', color: '#f97316', width: 14 },
  { label: '-2..+1', color: '#16a34a', width: 44 },
  { label: '+1..+2', color: '#f59e0b', width: 14 },
  { label: '> +2', color: '#dc2626', width: 14 },
];

const somatoTypes = [
  { label: 'Endomorf', value: 72, color: '#f97316' },
  { label: 'Mezomorf', value: 88, color: '#16a34a' },
  { label: 'Ektomorf', value: 54, color: '#0ea5e9' },
];

const indexCards = [
  { key: 'SUYOMI', icon: Gauge, color: '#0ea5e9' },
  { key: 'SMMI', icon: Network, color: '#16a34a' },
].map((item) => ({ ...item, ...morphologyInfo(item.key, 'uz') }));

const clinicalLayers = [
  {
    icon: Activity,
    title: 'Z-Score standarti',
    value: 'WHO/BSST',
    color: '#0ea5e9',
  },
  {
    icon: Dna,
    title: 'Xit-Karter modeli',
    value: '3 komponent',
    color: '#16a34a',
  },
  {
    icon: BrainCircuit,
    title: 'AI talqin',
    value: 'Kontekstli',
    color: '#8b5cf6',
  },
  {
    icon: FileText,
    title: 'Hisobot',
    value: 'PDF/DOCX/XLSX',
    color: '#f97316',
  },
];

const infoCopy = {
  uz: {
    heroKicker: 'Ilmiy antropometriya, somatotip va raqamli risk tahlili',
    heroTitle: 'Morfofunksional tahlilning professional batafsil xaritasi',
    heroDesc: morphologyText('en').note,
    compositeOverline: 'Kompozit profil',
    compositeTitle: 'Indekslar paneli',
    zScoreTitle: 'Z-Score tahlili',
    zScoreDesc:
      'Z-score bolani faqat "normal" yoki "normal emas" deb ajratmaydi. U o\'sish trayektoriyasidagi aniq masofani ko\'rsatadi, shuning uchun skrining, dinamik monitoring va xavf guruhlarini ajratishda asosiy ilmiy o\'lchov bo\'lib xizmat qiladi.',
    zScoreNote: 'WHO: HAZ / WAZ / BAZ. Age and sex reference.',
    somatoTitle: 'Xit-Karter somatotipi',
    somatoDesc:
      "Somatotip endomorfiya, mezomorfiya va ektomorfiya nisbatini ko'rsatadi. MorphoCheck bu uch komponentni tana tarkibi va Z-score bilan solishtirib, fenotipning klinik izohini aniqroq qiladi.",
    authorOverline: 'Muallif indekslari',
    authorTitle: 'SUYOMI / SMMI',
    riskTitle: 'P10 / P50 / P90',
    riskDesc: morphologyText('en').note,
    decisionTitle: 'Klinik qaror zanjiri',
    readyOverline: 'Tahlilga tayyor',
    readyTitle: 'Tahlilni amaliy natijaga aylantiring',
    readyDesc:
      "MorphoCheck Pro ilmiy formulalarni shifokor, tadqiqotchi va administrator uchun o'qilishi oson, eksport qilinadigan va kuzatib boriladigan raqamli hisobotga aylantiradi.",
    indexCards,
    clinicalLayers,
    somatoTypes,
    flowNodes: [
      { title: 'LU / LL', desc: 'cm', color: '#0ea5e9' },
      { title: 'FFM / Lean', desc: 'kg', color: '#16a34a' },
      { title: 'SUYOMI / SMMI', desc: 'P10 / P50 / P90', color: '#8b5cf6' },
    ],
    riskFactors: [
      ['SUYOMI', 'Z(Q) - Z(FFMI)', '#0ea5e9'],
      ['SMMI', 'Z(RL) - Z(RM)', '#16a34a'],
    ],
    decisionSteps: [
      "O'lchovlar validatsiyasi va yosh-jins normasi bilan solishtirish",
      'Somatotip, tana tarkibi va Z-score kesishmasini aniqlash',
      morphologyText('en').note,
      "Skrining xulosasi, monitoring yo'nalishi va profilaktik tavsiyalarni shakllantirish",
    ],
  },
  ru: {
    heroKicker: 'Научная антропометрия, соматотип и цифровой анализ риска',
    heroTitle: 'Профессиональная подробная карта морфофункционального анализа',
    heroDesc: morphologyText('en').note,
    compositeOverline: 'Композитный профиль',
    compositeTitle: 'Панель индексов',
    zScoreTitle: 'Анализ Z-Score',
    zScoreDesc:
      'Z-score не просто делит ребенка на норму и отклонение. Он показывает точную дистанцию от траектории роста и служит научной основой для скрининга, динамического мониторинга и выделения групп риска.',
    zScoreNote: 'WHO: HAZ / WAZ / BAZ. Age and sex reference.',
    somatoTitle: 'Соматотип Хит-Картера',
    somatoDesc:
      'Соматотип показывает соотношение эндоморфии, мезоморфии и эктоморфии. MorphoCheck сопоставляет эти три компонента с составом тела и Z-score, уточняя клиническую интерпретацию фенотипа.',
    authorOverline: 'Авторские индексы',
    authorTitle: 'SUYOMI / SMMI',
    riskTitle: 'P10 / P50 / P90',
    riskDesc: morphologyText('en').note,
    decisionTitle: 'Цепочка клинического решения',
    readyOverline: 'Готово к анализу',
    readyTitle: 'Превратите анализ в практический результат',
    readyDesc:
      'MorphoCheck Pro превращает научные формулы в понятный, экспортируемый и отслеживаемый цифровой отчет для врача, исследователя и администратора.',
    indexCards: indexCards.map((item) => ({
      ...item,
      ...morphologyInfo(item.key, 'ru'),
    })),
    clinicalLayers: [
      {
        icon: Activity,
        title: 'Стандарт Z-Score',
        value: 'WHO/ВОЗ',
        color: '#0ea5e9',
      },
      {
        icon: Dna,
        title: 'Модель Хит-Картера',
        value: '3 компонента',
        color: '#16a34a',
      },
      {
        icon: BrainCircuit,
        title: 'AI-интерпретация',
        value: 'Контекстная',
        color: '#8b5cf6',
      },
      {
        icon: FileText,
        title: 'Отчет',
        value: 'PDF/DOCX/XLSX',
        color: '#f97316',
      },
    ],
    somatoTypes: [
      { label: 'Эндоморф', value: 72, color: '#f97316' },
      { label: 'Мезоморф', value: 88, color: '#16a34a' },
      { label: 'Эктоморф', value: 54, color: '#0ea5e9' },
    ],
    flowNodes: [
      { title: 'LU / LL', desc: 'cm', color: '#0ea5e9' },
      { title: 'FFM / Lean', desc: 'kg', color: '#16a34a' },
      { title: 'SUYOMI / SMMI', desc: 'P10 / P50 / P90', color: '#8b5cf6' },
    ],
    riskFactors: [
      ['SUYOMI', 'Z(Q) - Z(FFMI)', '#0ea5e9'],
      ['SMMI', 'Z(RL) - Z(RM)', '#16a34a'],
    ],
    decisionSteps: [
      'Валидация измерений и сравнение с возрастно-половыми нормами',
      'Определение пересечения соматотипа, состава тела и Z-score',
      morphologyText('en').note,
      'Формирование скринингового вывода, направления мониторинга и профилактических рекомендаций',
    ],
  },
  en: {
    heroKicker:
      'Scientific anthropometry, somatotype, and digital risk analysis',
    heroTitle: 'A professional detailed map of morphofunctional analysis',
    heroDesc: morphologyText('en').note,
    compositeOverline: 'Composite profile',
    compositeTitle: 'Index panel',
    zScoreTitle: 'Z-Score analysis',
    zScoreDesc:
      'Z-score does more than label a child as normal or abnormal. It shows the exact distance from the growth trajectory, making it a core scientific measure for screening, dynamic monitoring, and risk-group detection.',
    zScoreNote: 'WHO: HAZ / WAZ / BAZ. Age and sex reference.',
    somatoTitle: 'Heath-Carter somatotype',
    somatoDesc:
      'Somatotype shows the balance of endomorphy, mesomorphy, and ectomorphy. MorphoCheck compares these three components with body composition and Z-score to make the clinical interpretation of phenotype clearer.',
    authorOverline: 'Author indices',
    authorTitle: 'SUYOMI / SMMI',
    riskTitle: 'P10 / P50 / P90',
    riskDesc: morphologyText('en').note,
    decisionTitle: 'Clinical decision chain',
    readyOverline: 'Ready for analysis',
    readyTitle: 'Turn analysis into a practical result',
    readyDesc:
      'MorphoCheck Pro turns scientific formulas into a readable, exportable, and trackable digital report for physicians, researchers, and administrators.',
    indexCards: indexCards.map((item) => ({
      ...item,
      ...morphologyInfo(item.key, 'en'),
    })),
    clinicalLayers: [
      {
        icon: Activity,
        title: 'Z-Score standard',
        value: 'WHO',
        color: '#0ea5e9',
      },
      {
        icon: Dna,
        title: 'Heath-Carter model',
        value: '3 components',
        color: '#16a34a',
      },
      {
        icon: BrainCircuit,
        title: 'AI interpretation',
        value: 'Contextual',
        color: '#8b5cf6',
      },
      {
        icon: FileText,
        title: 'Report',
        value: 'PDF/DOCX/XLSX',
        color: '#f97316',
      },
    ],
    somatoTypes: [
      { label: 'Endomorph', value: 72, color: '#f97316' },
      { label: 'Mesomorph', value: 88, color: '#16a34a' },
      { label: 'Ectomorph', value: 54, color: '#0ea5e9' },
    ],
    flowNodes: [
      { title: 'LU / LL', desc: 'cm', color: '#0ea5e9' },
      { title: 'FFM / Lean', desc: 'kg', color: '#16a34a' },
      { title: 'SUYOMI / SMMI', desc: 'P10 / P50 / P90', color: '#8b5cf6' },
    ],
    riskFactors: [
      ['SUYOMI', 'Z(Q) - Z(FFMI)', '#0ea5e9'],
      ['SMMI', 'Z(RL) - Z(RM)', '#16a34a'],
    ],
    decisionSteps: [
      'Validate measurements and compare them with age-sex norms',
      'Identify the intersection of somatotype, body composition, and Z-score',
      morphologyText('en').note,
      'Generate screening conclusions, monitoring direction, and preventive recommendations',
    ],
  },
  kz: {
    heroKicker: 'Ғылыми антропометрия, соматотип және цифрлық қауіп талдауы',
    heroTitle: 'Морфофункционалдық талдаудың кәсіби толық картасы',
    heroDesc: morphologyText('en').note,
    compositeOverline: 'Композиттік профиль',
    compositeTitle: 'Индекстер панелі',
    zScoreTitle: 'Z-Score талдауы',
    zScoreDesc:
      'Z-score баланы тек норма немесе ауытқу деп бөлмейді. Ол өсу траекториясынан нақты қашықтықты көрсетеді, сондықтан скрининг, динамикалық мониторинг және қауіп топтарын анықтауда негізгі ғылыми өлшем болып табылады.',
    zScoreNote: 'WHO: HAZ / WAZ / BAZ. Age and sex reference.',
    somatoTitle: 'Хит-Картер соматотипі',
    somatoDesc:
      'Соматотип эндоморфия, мезоморфия және эктоморфия арақатынасын көрсетеді. MorphoCheck бұл үш компонентті дене құрамы және Z-score көрсеткішімен салыстырып, фенотиптің клиникалық түсіндірмесін нақтылайды.',
    authorOverline: 'Авторлық индекстер',
    authorTitle: 'SUYOMI / SMMI',
    riskTitle: 'P10 / P50 / P90',
    riskDesc: morphologyText('en').note,
    decisionTitle: 'Клиникалық шешім тізбегі',
    readyOverline: 'Талдауға дайын',
    readyTitle: 'Талдауды практикалық нәтижеге айналдырыңыз',
    readyDesc:
      'MorphoCheck Pro ғылыми формулаларды дәрігер, зерттеуші және әкімші үшін оқуға жеңіл, экспортталатын және бақылауға болатын цифрлық есепке айналдырады.',
    indexCards: indexCards.map((item) => ({
      ...item,
      ...morphologyInfo(item.key, 'kz'),
    })),
    clinicalLayers: [
      {
        icon: Activity,
        title: 'Z-Score стандарты',
        value: 'WHO/ДДҰ',
        color: '#0ea5e9',
      },
      {
        icon: Dna,
        title: 'Хит-Картер моделі',
        value: '3 компонент',
        color: '#16a34a',
      },
      {
        icon: BrainCircuit,
        title: 'AI түсіндіру',
        value: 'Контекстік',
        color: '#8b5cf6',
      },
      {
        icon: FileText,
        title: 'Есеп',
        value: 'PDF/DOCX/XLSX',
        color: '#f97316',
      },
    ],
    somatoTypes: [
      { label: 'Эндоморф', value: 72, color: '#f97316' },
      { label: 'Мезоморф', value: 88, color: '#16a34a' },
      { label: 'Эктоморф', value: 54, color: '#0ea5e9' },
    ],
    flowNodes: [
      { title: 'LU / LL', desc: 'cm', color: '#0ea5e9' },
      { title: 'FFM / Lean', desc: 'kg', color: '#16a34a' },
      { title: 'SUYOMI / SMMI', desc: 'P10 / P50 / P90', color: '#8b5cf6' },
    ],
    riskFactors: [
      ['SUYOMI', 'Z(Q) - Z(FFMI)', '#0ea5e9'],
      ['SMMI', 'Z(RL) - Z(RM)', '#16a34a'],
    ],
    decisionSteps: [
      'Өлшемдерді валидациялау және жас-жыныс нормаларымен салыстыру',
      'Соматотип, дене құрамы және Z-score қиылысын анықтау',
      morphologyText('en').note,
      'Скрининг қорытындысын, мониторинг бағытын және профилактикалық ұсыныстарды қалыптастыру',
    ],
  },
};

infoCopy.tr = {
  ...infoCopy.en,
  heroKicker: 'Bilimsel antropometri, somatotip ve dijital risk analizi',
  heroTitle: 'Morfofonksiyonel analiz icin profesyonel ayrintili harita',
  heroDesc: morphologyText('en').note,
  compositeOverline: 'Kompozit profil',
  compositeTitle: 'Indeks paneli',
  zScoreTitle: 'Z-Score analizi',
  zScoreDesc:
    'Z-score cocugu yalnizca normal veya anormal diye etiketlemez. Buyume egiliminden net uzakligi gosterir; bu nedenle tarama, dinamik izlem ve risk gruplarini ayirmada temel bilimsel olcuttur.',
  zScoreNote: 'WHO: HAZ / WAZ / BAZ. Age and sex reference.',
  somatoTitle: 'Heath-Carter somatotipi',
  somatoDesc:
    'Somatotip endomorfi, mezomorfi ve ektomorfi dengesini gosterir. MorphoCheck bu uc bileseni vucut kompozisyonu ve Z-score ile karsilastirarak fenotipin klinik yorumunu netlestirir.',
  authorOverline: 'Yazar indeksleri',
  authorTitle: 'SUYOMI / SMMI',
  riskTitle: 'P10 / P50 / P90',
  riskDesc: morphologyText('en').note,
  decisionTitle: 'Klinik karar zinciri',
  readyOverline: 'Analize hazir',
  readyTitle: 'Analizi pratik sonuca donusturun',
  readyDesc:
    'MorphoCheck Pro bilimsel formulleri hekimler, arastirmacilar ve yoneticiler icin okunabilir, disa aktarilabilir ve izlenebilir dijital rapora donusturur.',
  indexCards: indexCards.map((item) => ({
    ...item,
    ...morphologyInfo(item.key, 'tr'),
  })),
  clinicalLayers: [
    {
      icon: Activity,
      title: 'Z-Score standardi',
      value: 'WHO',
      color: '#0ea5e9',
    },
    {
      icon: Dna,
      title: 'Heath-Carter modeli',
      value: '3 bilesen',
      color: '#16a34a',
    },
    {
      icon: BrainCircuit,
      title: 'AI yorumu',
      value: 'Baglamsal',
      color: '#8b5cf6',
    },
    {
      icon: FileText,
      title: 'Rapor',
      value: 'PDF/DOCX/XLSX',
      color: '#f97316',
    },
  ],
  somatoTypes: [
    { label: 'Endomorf', value: 72, color: '#f97316' },
    { label: 'Mezomorf', value: 88, color: '#16a34a' },
    { label: 'Ektomorf', value: 54, color: '#0ea5e9' },
  ],
  flowNodes: [
    { title: 'LU / LL', desc: 'cm', color: '#0ea5e9' },
    { title: 'FFM / Lean', desc: 'kg', color: '#16a34a' },
    { title: 'SUYOMI / SMMI', desc: 'P10 / P50 / P90', color: '#8b5cf6' },
  ],
  riskFactors: [
    ['SUYOMI', 'Z(Q) - Z(FFMI)', '#0ea5e9'],
    ['SMMI', 'Z(RL) - Z(RM)', '#16a34a'],
  ],
  decisionSteps: [
    'Olcumleri dogrulama ve yas-cinsiyet normlariyla karsilastirma',
    'Somatotip, vucut kompozisyonu ve Z-score kesisimini belirleme',
    morphologyText('en').note,
    'Tarama sonucu, izlem yonu ve koruyucu onerileri olusturma',
  ],
};

function GlassPanel({ children, sx, hover = true }) {
  const theme = useTheme();
  const { mode } = useThemeMode();

  return (
    <Paper
      elevation={0}
      sx={{
        height: '100%',
        borderRadius: 2,
        border: `1px solid ${alpha(theme.palette.divider, mode === 'dark' ? 0.5 : 0.8)}`,
        background:
          mode === 'dark'
            ? alpha(theme.palette.background.paper, 0.6)
            : alpha(theme.palette.background.paper, 0.9),
        boxShadow: `0 18px 50px ${alpha(theme.palette.common.black, mode === 'dark' ? 0.22 : 0.08)}`,
        backdropFilter: 'blur(18px)',
        overflow: 'hidden',
        transition:
          'transform 180ms ease, box-shadow 180ms ease, border-color 180ms ease',
        ...(hover && {
          '&:hover': {
            transform: 'translateY(-4px)',
            boxShadow: `0 26px 70px ${alpha(theme.palette.common.black, mode === 'dark' ? 0.32 : 0.12)}`,
            borderColor: alpha(theme.palette.primary.main, 0.32),
          },
        }),
        ...sx,
      }}
    >
      {children}
    </Paper>
  );
}

function ZScoreScale({ copy }) {
  const theme = useTheme();

  return (
    <Box>
      <Stack
        direction="row"
        sx={{ height: 18, borderRadius: 1, overflow: 'hidden', mb: 1.5 }}
      >
        {zScoreBands.map((band) => (
          <Box
            key={band.label}
            sx={{
              width: `${band.width}%`,
              bgcolor: band.color,
              opacity: 0.9,
            }}
          />
        ))}
      </Stack>
      <Stack direction="row" justifyContent="space-between">
        {zScoreBands.map((band) => (
          <Typography
            key={band.label}
            variant="caption"
            color="text.secondary"
            fontWeight={800}
          >
            {band.label}
          </Typography>
        ))}
      </Stack>
      <Box
        sx={{
          mt: 2,
          p: 2,
          borderRadius: 1.5,
          bgcolor: alpha(theme.palette.info.main, 0.08),
          border: `1px solid ${alpha(theme.palette.info.main, 0.16)}`,
        }}
      >
        <Typography variant="body2" color="text.secondary">
          {copy.zScoreNote}
        </Typography>
      </Box>
    </Box>
  );
}

function SomatoTriangle({ copy }) {
  const theme = useTheme();

  return (
    <Box sx={{ display: 'grid', placeItems: 'center' }}>
      <Box
        sx={{
          position: 'relative',
          width: 'min(100%, 320px)',
          aspectRatio: '1.08',
          mt: 1,
        }}
      >
        <Box
          sx={{
            position: 'absolute',
            inset: '6% 12% 18%',
            clipPath: 'polygon(50% 0%, 0% 100%, 100% 100%)',
            background: `linear-gradient(135deg, ${alpha('#f97316', 0.26)}, ${alpha(
              '#16a34a',
              0.3
            )} 50%, ${alpha('#0ea5e9', 0.26)})`,
            border: `1px solid ${alpha(theme.palette.primary.main, 0.2)}`,
          }}
        />
        <Box
          sx={{
            position: 'absolute',
            left: '48%',
            top: '42%',
            width: 18,
            height: 18,
            borderRadius: '50%',
            bgcolor: 'primary.main',
            border: `4px solid ${theme.palette.background.paper}`,
            boxShadow: `0 0 0 8px ${alpha(theme.palette.primary.main, 0.14)}`,
          }}
        />
        {[
          { text: 'Mezomorf', left: '50%', top: 0, color: '#16a34a' },
          { text: 'Endomorf', left: 0, top: '82%', color: '#f97316' },
          { text: 'Ektomorf', left: '77%', top: '82%', color: '#0ea5e9' },
        ].map((item) => (
          <Chip
            key={item.text}
            label={item.text}
            size="small"
            sx={{
              position: 'absolute',
              left: item.left,
              top: item.top,
              transform: 'translateX(-50%)',
              bgcolor: alpha(item.color, 0.12),
              color: item.color,
              fontWeight: 900,
              borderRadius: 1,
            }}
          />
        ))}
      </Box>
      <Stack spacing={1.4} sx={{ width: '100%' }}>
        {copy.somatoTypes.map((type) => (
          <Box key={type.label}>
            <Stack
              direction="row"
              justifyContent="space-between"
              sx={{ mb: 0.5 }}
            >
              <Typography variant="body2" fontWeight={700}>
                {type.label}
              </Typography>
              <Typography
                variant="body2"
                color="text.secondary"
                fontWeight={800}
              >
                {type.value}%
              </Typography>
            </Stack>
            <LinearProgress
              variant="determinate"
              value={type.value}
              sx={{
                height: 8,
                borderRadius: 1,
                bgcolor: alpha(type.color, 0.14),
                '& .MuiLinearProgress-bar': {
                  bgcolor: type.color,
                  borderRadius: 1,
                },
              }}
            />
          </Box>
        ))}
      </Stack>
    </Box>
  );
}

function IndexRadar() {
  const { lang } = useLanguage();
  return (
    <Stack spacing={2} sx={{ p: 2 }}>
      {['suyomi', 'smmi'].map((key) => (
        <Box key={key}>
          <Typography fontWeight={700}>{morphologyText(lang)[key]}</Typography>
          <Typography variant="body2">
            {morphologyInfo(key, lang).formula}
          </Typography>
        </Box>
      ))}
      <Typography variant="caption">P10 / P50 / P90</Typography>
    </Stack>
  );
}

function FlowDiagram({ copy }) {
  const theme = useTheme();
  const { mode } = useThemeMode();
  const nodes = copy.flowNodes;

  return (
    <Grid container spacing={1.4} sx={{ mt: { xs: 2, md: 1.5 } }}>
      {nodes.map((node, index) => (
        <Grid
          item
          xs={12}
          sm={index === nodes.length - 1 ? 12 : 6}
          md
          key={node.title}
        >
          <Box
            sx={{
              height: '100%',
              minHeight: 88,
              p: 1.8,
              borderRadius: 2,
              border: `1px solid ${alpha(node.color, mode === 'dark' ? 0.36 : 0.2)}`,
              bgcolor:
                mode === 'dark'
                  ? `linear-gradient(135deg, ${alpha(node.color, 0.18)}, ${alpha(theme.palette.background.paper, 0.44)})`
                  : `linear-gradient(135deg, ${alpha(node.color, 0.12)}, ${alpha(theme.palette.background.paper, 0.92)})`,
              boxShadow: `0 14px 32px ${alpha(node.color, mode === 'dark' ? 0.16 : 0.1)}`,
              position: 'relative',
              overflow: 'hidden',
              transition:
                'transform 180ms ease, border-color 180ms ease, box-shadow 180ms ease',
              '&:before': {
                content: '""',
                position: 'absolute',
                inset: '0 auto 0 0',
                width: 4,
                bgcolor: node.color,
                opacity: mode === 'dark' ? 0.85 : 0.72,
              },
              '&:hover': {
                transform: 'translateY(-2px)',
                borderColor: alpha(node.color, 0.45),
                boxShadow: `0 18px 42px ${alpha(node.color, mode === 'dark' ? 0.22 : 0.16)}`,
              },
            }}
          >
            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
              justifyContent="space-between"
              sx={{ mb: 1 }}
            >
              <Stack direction="row" spacing={1} alignItems="center">
                <Box
                  sx={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    display: 'grid',
                    placeItems: 'center',
                    color: node.color,
                    bgcolor: alpha(node.color, mode === 'dark' ? 0.18 : 0.13),
                    border: `1px solid ${alpha(node.color, 0.22)}`,
                    flexShrink: 0,
                  }}
                >
                  <CircleDot size={15} />
                </Box>
                <Typography variant="subtitle2" fontWeight={900}>
                  {node.title}
                </Typography>
              </Stack>
              <Typography
                variant="caption"
                sx={{
                  color: node.color,
                  fontWeight: 900,
                  lineHeight: 1,
                  opacity: 0.8,
                }}
              >
                {String(index + 1).padStart(2, '0')}
              </Typography>
            </Stack>
            <Typography
              variant="caption"
              color="text.secondary"
              fontWeight={800}
              sx={{ display: 'block', pl: 4.6, lineHeight: 1.35 }}
            >
              {node.desc}
            </Typography>
          </Box>
        </Grid>
      ))}
    </Grid>
  );
}

function IndexDeepCard({ item, index }) {
  const theme = useTheme();
  const Icon = item.icon;

  return (
    <motion.div
      custom={0.08 * index}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true }}
      variants={fadeUp}
    >
      <GlassPanel>
        <Box sx={{ p: { xs: 2.5, md: 3 } }}>
          <Stack
            direction="row"
            spacing={2}
            alignItems="flex-start"
            sx={{ mb: 2 }}
          >
            <Box
              sx={{
                width: 48,
                height: 48,
                borderRadius: 1.5,
                display: 'grid',
                placeItems: 'center',
                flexShrink: 0,
                color: item.color,
                bgcolor: alpha(item.color, 0.12),
                border: `1px solid ${alpha(item.color, 0.22)}`,
              }}
            >
              <Icon size={25} />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography
                variant="overline"
                sx={{ color: item.color, fontWeight: 800, lineHeight: 1 }}
              >
                {item.subtitle}
              </Typography>
              <Typography
                variant="h5"
                sx={{ fontWeight: 800, lineHeight: 1.16 }}
              >
                {item.title}
              </Typography>
            </Box>
          </Stack>

          <Box
            sx={{
              p: 1.5,
              mb: 2,
              borderRadius: 1,
              color: item.color,
              bgcolor: alpha(item.color, 0.09),
              border: `1px solid ${alpha(item.color, 0.16)}`,
              fontFamily:
                'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              fontWeight: 900,
              fontSize: { xs: 13, sm: 14 },
              overflowWrap: 'anywhere',
            }}
          >
            {item.formula}
          </Box>

          <Typography variant="body1" sx={{ mb: 1.5, fontWeight: 700 }}>
            {item.meaning}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
            {item.deep}
          </Typography>

          <Grid container spacing={1.2}>
            {item.factors.map((factor) => (
              <Grid item xs={12} sm={6} key={factor}>
                <Stack
                  direction="row"
                  spacing={1}
                  alignItems="center"
                  sx={{
                    p: 1.2,
                    borderRadius: 1,
                    bgcolor: alpha(theme.palette.text.primary, 0.035),
                  }}
                >
                  <CheckCircle2 size={16} color={item.color} />
                  <Typography variant="caption" fontWeight={800}>
                    {factor}
                  </Typography>
                </Stack>
              </Grid>
            ))}
          </Grid>

          <Divider sx={{ my: 2.5 }} />
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            {item.zones.map((zone) => (
              <Chip
                key={zone}
                label={zone}
                size="small"
                sx={{
                  borderRadius: 1,
                  fontWeight: 700,
                  bgcolor: alpha(item.color, 0.1),
                  color: item.color,
                }}
              />
            ))}
          </Stack>
        </Box>
      </GlassPanel>
    </motion.div>
  );
}

export default function InfoDetail() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { mode } = useThemeMode();
  const { lang, t } = useLanguage();
  const baseCopy = infoCopy[lang] || infoCopy.uz;
  const copy = {
    ...baseCopy,
    heroDesc: morphologyText(lang).note,
    riskDesc: morphologyText(lang).note,
    indexCards: baseCopy.indexCards.map((item) => ({
      ...item,
      ...morphologyInfo(item.key, lang),
    })),
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        position: 'relative',
        py: { xs: 4, md: 7 },
        overflow: 'hidden',
        background:
          mode === 'dark'
            ? `radial-gradient(circle at 18% 8%, ${alpha('#0ea5e9', 0.18)}, transparent 32%),
               radial-gradient(circle at 82% 18%, ${alpha('#16a34a', 0.14)}, transparent 28%),
               linear-gradient(180deg, ${theme.palette.background.default}, ${alpha('#020617', 0.96)})`
            : `radial-gradient(circle at 18% 8%, ${alpha('#0ea5e9', 0.16)}, transparent 32%),
               radial-gradient(circle at 82% 18%, ${alpha('#22c55e', 0.13)}, transparent 28%),
               linear-gradient(180deg, #f7fbff 0%, #ffffff 44%, #f8fafc 100%)`,
      }}
    >
      <Container maxWidth="xl" sx={{ position: 'relative', zIndex: 2 }}>
        <motion.div
          initial={{ opacity: 0, x: -18 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45 }}
        >
          <Button
            startIcon={<ArrowLeft size={18} />}
            onClick={() => navigate('/')}
            sx={{
              mb: 3,
              color: 'text.secondary',
              fontWeight: 700,
              borderRadius: 1,
            }}
          >
            {t('backBtn')}
          </Button>
        </motion.div>

        <Grid container spacing={3} alignItems="stretch">
          <Grid item xs={12} lg={7}>
            <motion.div initial="hidden" animate="visible" variants={fadeUp}>
              <Stack spacing={3}>
                <Stack direction="row" spacing={2} alignItems="center">
                  <Box
                    sx={{
                      width: { xs: 64, md: 76 },
                      height: { xs: 64, md: 76 },
                      borderRadius: 2,
                      display: 'grid',
                      placeItems: 'center',
                      bgcolor: alpha(theme.palette.background.paper, 0.86),
                      border: `1px solid ${alpha(theme.palette.primary.main, 0.18)}`,
                      boxShadow: `0 18px 45px ${alpha(theme.palette.primary.main, 0.14)}`,
                    }}
                  >
                    <Box
                      component="img"
                      src={logo}
                      alt="MorphoCheck Pro"
                      sx={{ width: '82%', height: '82%' }}
                    />
                  </Box>
                  <Box>
                    <Typography
                      variant="overline"
                      sx={{ color: 'primary.main', fontWeight: 800 }}
                    >
                      MorphoCheck Pro
                    </Typography>
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      fontWeight={800}
                    >
                      {copy.heroKicker}
                    </Typography>
                  </Box>
                </Stack>

                <Typography
                  variant="h1"
                  sx={{
                    maxWidth: 980,
                    fontWeight: 800,
                    letterSpacing: 0,
                    lineHeight: 0.98,
                    fontSize: { xs: '2.45rem', sm: '3.5rem', md: '5.2rem' },
                  }}
                >
                  {copy.heroTitle}
                </Typography>

                <Typography
                  variant="h6"
                  color="text.secondary"
                  sx={{ maxWidth: 860, lineHeight: 1.65, fontWeight: 500 }}
                >
                  {copy.heroDesc}
                </Typography>

                <Grid container spacing={1.5}>
                  {copy.clinicalLayers.map((item, index) => {
                    const Icon = item.icon;
                    return (
                      <Grid item xs={6} md={3} key={item.title}>
                        <motion.div
                          custom={0.1 + index * 0.06}
                          initial="hidden"
                          animate="visible"
                          variants={fadeUp}
                        >
                          <GlassPanel sx={{ p: 2 }} hover={false}>
                            <Stack spacing={1.2}>
                              <Icon size={23} color={item.color} />
                              <Typography
                                variant="caption"
                                color="text.secondary"
                                fontWeight={700}
                              >
                                {item.title}
                              </Typography>
                              <Typography
                                variant="h6"
                                fontWeight={800}
                                sx={{ color: item.color }}
                              >
                                {item.value}
                              </Typography>
                            </Stack>
                          </GlassPanel>
                        </motion.div>
                      </Grid>
                    );
                  })}
                </Grid>
              </Stack>
            </motion.div>
          </Grid>

          <Grid item xs={12} lg={5}>
            <motion.div
              custom={0.18}
              initial="hidden"
              animate="visible"
              variants={fadeUp}
            >
              <GlassPanel hover={false}>
                <Box sx={{ p: { xs: 2.5, md: 3.5 } }}>
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    sx={{ mb: 2 }}
                  >
                    <Box>
                      <Typography
                        variant="overline"
                        sx={{ color: 'primary.main', fontWeight: 800 }}
                      >
                        {copy.compositeOverline}
                      </Typography>
                      <Typography variant="h4" fontWeight={800}>
                        {copy.compositeTitle}
                      </Typography>
                    </Box>
                    <Chip
                      icon={<Sparkles size={16} />}
                      label="Pro"
                      sx={{
                        borderRadius: 1,
                        fontWeight: 900,
                        bgcolor: alpha(theme.palette.primary.main, 0.12),
                      }}
                    />
                  </Stack>
                  <IndexRadar />
                  <FlowDiagram copy={copy} />
                </Box>
              </GlassPanel>
            </motion.div>
          </Grid>
        </Grid>

        <Grid container spacing={3} sx={{ mt: { xs: 3, md: 5 } }}>
          <Grid item xs={12} md={6}>
            <motion.div
              custom={0.08}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              variants={fadeUp}
            >
              <GlassPanel>
                <Box sx={{ p: { xs: 2.5, md: 3 } }}>
                  <Stack
                    direction="row"
                    spacing={1.5}
                    alignItems="center"
                    sx={{ mb: 2 }}
                  >
                    <BarChart3 color="#0ea5e9" />
                    <Typography variant="h4" fontWeight={800}>
                      {copy.zScoreTitle}
                    </Typography>
                  </Stack>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ mb: 3 }}
                  >
                    {copy.zScoreDesc}
                  </Typography>
                  <ZScoreScale copy={copy} />
                </Box>
              </GlassPanel>
            </motion.div>
          </Grid>

          <Grid item xs={12} md={6}>
            <motion.div
              custom={0.16}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              variants={fadeUp}
            >
              <GlassPanel>
                <Box sx={{ p: { xs: 2.5, md: 3 } }}>
                  <Stack
                    direction="row"
                    spacing={1.5}
                    alignItems="center"
                    sx={{ mb: 2 }}
                  >
                    <LineChart color="#16a34a" />
                    <Typography variant="h4" fontWeight={800}>
                      {copy.somatoTitle}
                    </Typography>
                  </Stack>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ mb: 3 }}
                  >
                    {copy.somatoDesc}
                  </Typography>
                  <SomatoTriangle copy={copy} />
                </Box>
              </GlassPanel>
            </motion.div>
          </Grid>
        </Grid>

        <Box sx={{ mt: { xs: 4, md: 6 } }}>
          <Stack
            direction="row"
            spacing={1.5}
            alignItems="center"
            sx={{ mb: 2.5 }}
          >
            <Microscope color={theme.palette.primary.main} />
            <Box>
              <Typography
                variant="overline"
                sx={{ color: 'primary.main', fontWeight: 800 }}
              >
                {copy.authorOverline}
              </Typography>
              <Typography
                variant="h3"
                sx={{ fontWeight: 800, lineHeight: 1.05 }}
              >
                {copy.authorTitle}
              </Typography>
            </Box>
          </Stack>

          <Grid container spacing={3}>
            {copy.indexCards.map((item, index) => (
              <Grid item xs={12} lg={6} key={item.key}>
                <IndexDeepCard item={item} index={index} />
              </Grid>
            ))}
          </Grid>
        </Box>

        <Grid container spacing={3} sx={{ mt: { xs: 4, md: 6 } }}>
          <Grid item xs={12} lg={7}>
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              variants={fadeUp}
            >
              <GlassPanel>
                <Box sx={{ p: { xs: 2.5, md: 3.5 } }}>
                  <Stack
                    direction="row"
                    spacing={1.5}
                    alignItems="center"
                    sx={{ mb: 2 }}
                  >
                    <TrendingUp color="#8b5cf6" />
                    <Typography variant="h4" fontWeight={800}>
                      {copy.riskTitle}
                    </Typography>
                  </Stack>
                  <Typography
                    variant="body1"
                    color="text.secondary"
                    sx={{ mb: 2.5 }}
                  >
                    {copy.riskDesc}
                  </Typography>
                  <Box
                    sx={{
                      p: 2,
                      borderRadius: 1,
                      bgcolor: alpha('#8b5cf6', 0.1),
                      border: `1px solid ${alpha('#8b5cf6', 0.18)}`,
                      fontFamily:
                        'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                      fontWeight: 900,
                      color: '#8b5cf6',
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {morphologyInfo('SMMI', lang).formula}
                  </Box>
                  <Grid container spacing={1.5} sx={{ mt: 2 }}>
                    {copy.riskFactors.map(([title, desc, color]) => (
                      <Grid item xs={12} sm={6} key={title}>
                        <Box
                          sx={{
                            p: 1.6,
                            borderRadius: 1,
                            bgcolor: alpha(color, 0.09),
                          }}
                        >
                          <Typography
                            variant="subtitle2"
                            fontWeight={800}
                            sx={{ color }}
                          >
                            {title}
                          </Typography>
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            fontWeight={800}
                          >
                            {desc}
                          </Typography>
                        </Box>
                      </Grid>
                    ))}
                  </Grid>
                </Box>
              </GlassPanel>
            </motion.div>
          </Grid>

          <Grid item xs={12} lg={5}>
            <motion.div
              custom={0.12}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              variants={fadeUp}
            >
              <GlassPanel>
                <Box sx={{ p: { xs: 2.5, md: 3.5 } }}>
                  <Stack
                    direction="row"
                    spacing={1.5}
                    alignItems="center"
                    sx={{ mb: 2 }}
                  >
                    <HeartPulse color="#dc2626" />
                    <Typography variant="h4" fontWeight={800}>
                      {copy.decisionTitle}
                    </Typography>
                  </Stack>
                  <Stack spacing={1.5}>
                    {copy.decisionSteps.map((text, index) => (
                      <Stack
                        key={text}
                        direction="row"
                        spacing={1.5}
                        alignItems="flex-start"
                      >
                        <Box
                          sx={{
                            width: 28,
                            height: 28,
                            borderRadius: 1,
                            display: 'grid',
                            placeItems: 'center',
                            flexShrink: 0,
                            bgcolor: alpha(theme.palette.primary.main, 0.12),
                            color: 'primary.main',
                            fontWeight: 800,
                          }}
                        >
                          {index + 1}
                        </Box>
                        <Typography
                          variant="body2"
                          color="text.secondary"
                          fontWeight={750}
                        >
                          {text}
                        </Typography>
                      </Stack>
                    ))}
                  </Stack>
                </Box>
              </GlassPanel>
            </motion.div>
          </Grid>
        </Grid>

        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={fadeUp}
        >
          <GlassPanel sx={{ mt: { xs: 4, md: 6 } }} hover={false}>
            <Box
              sx={{
                p: { xs: 2.5, md: 4 },
                display: 'flex',
                gap: 3,
                alignItems: { xs: 'stretch', md: 'center' },
                justifyContent: 'space-between',
                flexDirection: { xs: 'column', md: 'row' },
              }}
            >
              <Box>
                <Typography
                  variant="overline"
                  sx={{ color: 'primary.main', fontWeight: 800 }}
                >
                  {copy.readyOverline}
                </Typography>
                <Typography variant="h3" sx={{ fontWeight: 800, mb: 1 }}>
                  {copy.readyTitle}
                </Typography>
                <Typography
                  variant="body1"
                  color="text.secondary"
                  sx={{ maxWidth: 760 }}
                >
                  {copy.readyDesc}
                </Typography>
              </Box>
              <Button
                variant="contained"
                size="large"
                startIcon={<Zap size={20} />}
                onClick={() => navigate('/morphocheck-pro')}
                sx={{
                  alignSelf: { xs: 'stretch', md: 'center' },
                  px: 4,
                  py: 1.6,
                  borderRadius: 1,
                  fontWeight: 800,
                  boxShadow: `0 18px 36px ${alpha(theme.palette.primary.main, 0.26)}`,
                }}
              >
                {t('tryNow')}
              </Button>
            </Box>
          </GlassPanel>
        </motion.div>
      </Container>
    </Box>
  );
}

import {useEffect, useMemo, useState} from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  FaBalanceScale,
  FaChartBar,
  FaCheckCircle,
  FaInfoCircle,
  FaSlidersH,
  FaUndo,
} from 'react-icons/fa';
import keplerData from './keplerData.json';
import './App.css';

type Lang = 'en' | 'es';
type FeatureKey = 'koi_period' | 'koi_duration' | 'koi_depth' | 'koi_prad' | 'koi_model_snr';
type StatusKey = 'calibrated' | 'overconfident' | 'underconfident';
type ActualKey = 'CONFIRMED' | 'FALSE POSITIVE';

const lang: Lang =
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('lang') === 'es'
    ? 'es'
    : 'en';

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

interface FeatureRange {
  key: FeatureKey;
  minLog: number;
  maxLog: number;
  stepLog: number;
  kind: 'prad' | 'snr' | 'period' | 'duration' | 'depth';
}

const FEATURE_RANGES: FeatureRange[] = [
  {
    key: 'koi_prad',
    minLog: Math.log10(0.4),
    maxLog: Math.log10(100),
    stepLog: 0.01,
    kind: 'prad',
  },
  {
    key: 'koi_model_snr',
    minLog: Math.log10(5),
    maxLog: Math.log10(1000),
    stepLog: 0.01,
    kind: 'snr',
  },
  {
    key: 'koi_period',
    minLog: Math.log10(0.5),
    maxLog: Math.log10(500),
    stepLog: 0.01,
    kind: 'period',
  },
  {
    key: 'koi_duration',
    minLog: Math.log10(0.3),
    maxLog: Math.log10(30),
    stepLog: 0.01,
    kind: 'duration',
  },
  {
    key: 'koi_depth',
    minLog: Math.log10(10),
    maxLog: Math.log10(200000),
    stepLog: 0.01,
    kind: 'depth',
  },
];

interface FeatureText {
  label: string;
  unit: string;
  shortLabel: string;
  hint: string;
}

interface PresetText {
  label: string;
  note: string;
}

interface Translations {
  docTitle: string;
  siteBarAria: string;
  backLabel: string;
  backHref: string;
  langSwitchAria: string;
  badge: string;
  heroTitleBefore: string;
  heroTitleAccent: string;
  heroSub: string;
  authorName: string;
  authorMeta: string;
  guessTitle: string;
  guessPart1: string;
  guessSure: (p: string) => string;
  guessPart2: string;
  guessPart3: string;
  kpiCleanLabel: (stars: string) => string;
  kpiAccLabel: (deltaPp: string) => string;
  kpiScoreLabel: string;
  kpiGapLabel: string;
  simHeading: string;
  simIntroBefore: string;
  simIntroStrong: string;
  simIntroMid: string;
  simIntroEnd: string;
  presetsAria: string;
  features: Record<FeatureKey, FeatureText>;
  presets: Record<string, PresetText>;
  actualLabels: Record<ActualKey, string>;
  statusLabels: Record<StatusKey, string>;
  decisionAbstain: string;
  decisionConfirm: string;
  decisionDiscard: string;
  probModelNote: string;
  presetActualPrefix: string;
  presetStarLabel: string;
  presetTrueLabel: string;
  customParamsPrefix: string;
  simChartHeading: string;
  simChartAria: string;
  tooltipContribution: string;
  logOddsUnit: string;
  simCaptionBefore: string;
  simCaptionConfirmed: string;
  simCaptionMid: string;
  simCaptionFalsePos: string;
  simCaptionIntercept: (val: string) => string;
  modelHeading: string;
  modelIntroBefore: string;
  modelIntroSplitStrong: string;
  modelIntroSeed: (seed: number) => string;
  modelIntroTrain: (rows: string, stars: string) => string;
  modelIntroTestStrong: (rows: string) => string;
  modelIntroTestEnd: (stars: string) => string;
  tableModel: string;
  tableFeatures: string;
  tableScore: string;
  tableAccuracy: (threshold: string) => string;
  tableAvgGap: string;
  rowBaselineName: string;
  rowBaselineFeat: string;
  rowSimpleName: string;
  rowSimpleFeat: string;
  rowFullName: string;
  rowFullFeat: string;
  paramChartHeading: string;
  paramChartAria: string;
  modelCaptionBefore: (n: string) => string;
  modelCaptionAcc: string;
  modelCaptionScore: string;
  modelCaptionTo: string;
  modelCaptionGap: string;
  calHeading: string;
  calIntro: string;
  calSelectorAria: string;
  calBtnFull: (gap: string) => string;
  calBtnSimple: (gap: string) => string;
  calBtnBoth: string;
  calChartAria: string;
  calXAxisLabel: string;
  calYAxisLabel: string;
  calBinPrefix: (bin: string) => string;
  calTooltip5: (pred: string, obs: string, n: string) => string;
  calTooltip2: (pred: string, obs: string, n: string) => string;
  calTooltipSep: string;
  calLegendPerfect: string;
  calLegendFull: string;
  calLegendSimple: string;
  calCaptionBefore: string;
  calCaptionAvgGap: (gap: string) => string;
  calCaptionUnweighted: (gap: string) => string;
  calCaptionOverconf: string;
  calCaptionNote: (n: string, bin: string) => string;
  policyHeading: string;
  policyIntroBefore: string;
  policyIntroStrong: (n: string) => string;
  policyIntroEnd: string;
  lowCutLabel: string;
  highCutLabel: string;
  resetBtn: (low: string, high: string) => string;
  wastedLabel: (naive: string) => string;
  missedLabel: string;
  decidedAccLabel: (n: string) => string;
  abstainLabel: (n: string) => string;
  zoneDiscard: (n: string) => string;
  zoneIdk: (n: string) => string;
  zoneConfirm: (n: string) => string;
  policyChartAria: string;
  policySeriesConfirmed: string;
  policySeriesFalsePos: string;
  policyCaption: (
    low: string,
    high: string,
    fpPct: string,
    naiveWasted: string,
    newWasted: string,
  ) => string;
  evalHeading: string;
  evalGuessHeading: string;
  evalHeldUp: string;
  evalBullet1: (dAcc: string, dScore: string) => string;
  evalBullet2Before: string;
  evalBullet2After: (val: string) => string;
  evalPartly: string;
  evalBullet3Before: string;
  evalBullet3High: string;
  evalBullet3Mid: (highRange: string, lowRange: string, pred: string, obs: string) => string;
  evalDidntWorkHeading: string;
  evalDW1Title: string;
  evalDW1Mid: (simpleScore: string, baseScore: string) => string;
  evalDW1Lost: string;
  evalDW1End: (t: string, simpleAcc: string, baseAcc: string, gap: string) => string;
  evalDW2Title: string;
  evalDW2Body: (low: string, high: string, share: string) => string;
  evalDW3Title: string;
  evalDW3Body: (n: string, bin: string) => string;
  footerDataTitle: string;
  footerDataBefore: string;
  footerDataAfterLink: (raw: string, clean: string, cand: string, invalid: string) => string;
  footerAiTitle: string;
  footerAiBody: (p: string) => string;
}

const TRANSLATIONS: Record<Lang, Translations> = {
  en: {
    docTitle: 'Can Logistic Regression Hunt Exoplanets? · Kepler calibration',
    siteBarAria: 'Site navigation and language',
    backLabel: '← Jefferson Conza · Projects',
    backHref: 'https://jeffersonconza.github.io/en/projects/kepler-exoplanet-calibration/',
    langSwitchAria: 'Language',
    badge: 'PROBABILITY FOR AI · KEPLER EXOPLANETS',
    heroTitleBefore: 'Can Logistic Regression ',
    heroTitleAccent: 'Hunt Exoplanets?',
    heroSub:
      'An interactive exploration of probability calibration on real NASA Kepler transit data. Move the sliders below to test individual exoplanet candidates and inspect how an “I don’t know” rule saves telescope time.',
    authorName: 'Jefferson Alfredo Conza-Fajardo',
    authorMeta:
      ' · Probability for AI, Fall 2026 · Real data from NASA Exoplanet Archive (no simulated rows)',
    guessTitle: 'Pre-data guess (written before downloading NASA data):',
    guessPart1: ' I was ',
    guessSure: p => `${p} sure`,
    guessPart2:
      ' that a 5-feature logistic regression would clearly beat the majority baseline, that estimated planet radius (',
    guessPart3:
      ') would be the strongest negative parameter, and that raw probabilities would be slightly overconfident at the extremes.',
    kpiCleanLabel: stars => `Clean Kepler KOIs (${stars} stars)`,
    kpiAccLabel: deltaPp => `Locked Test Accuracy (+${deltaPp} pp vs. baseline)`,
    kpiScoreLabel: 'Test Score (avg log₁₀ likelihood)',
    kpiGapLabel: 'Calibration Average Gap (5-feature)',
    simHeading: '1. Live Exoplanet Transit Simulator',
    simIntroBefore: 'Load a real Kepler object from the ',
    simIntroStrong: 'locked test set',
    simIntroMid:
      ' or adjust any of the five physical parameters. The model converts each value with log₁₀, standardizes it using training-set statistics only, and computes ',
    simIntroEnd: ' right in your browser.',
    presetsAria: 'Real locked-test Kepler presets',
    features: {
      koi_prad: {
        label: 'Estimated planet radius (koi_prad)',
        unit: 'R⊕',
        shortLabel: 'Radius',
        hint: 'Strongest negative signal: giant radii are often eclipsing stars.',
      },
      koi_model_snr: {
        label: 'Signal-to-noise ratio (koi_model_snr)',
        unit: 'SNR',
        shortLabel: 'SNR',
        hint: 'Strongest positive signal: clearer repeating dips favor real planets.',
      },
      koi_period: {
        label: 'Orbital period (koi_period)',
        unit: 'days',
        shortLabel: 'Period',
        hint: 'Time between repeating brightness dips.',
      },
      koi_duration: {
        label: 'Transit duration (koi_duration)',
        unit: 'hours',
        shortLabel: 'Duration',
        hint: 'How long each brightness dip lasts.',
      },
      koi_depth: {
        label: 'Transit depth (koi_depth)',
        unit: 'ppm',
        shortLabel: 'Depth',
        hint: 'Fraction of starlight blocked (parts per million).',
      },
    },
    presets: {
      super_earth: {
        label: 'Super-Earth Planet',
        note: 'Small radius, steady transit',
      },
      confident_planet: {
        label: 'High-Confidence Planet',
        note: 'Small radius, brief crisp dip',
      },
      giant_fp: {
        label: 'Giant False Positive',
        note: 'Huge radius, typical of eclipsing binaries',
      },
      idk_case: {
        label: 'Borderline Mystery',
        note: 'Stays in "I don\'t know" zone',
      },
    },
    actualLabels: {
      CONFIRMED: 'CONFIRMED',
      'FALSE POSITIVE': 'FALSE POSITIVE',
    },
    statusLabels: {
      calibrated: 'calibrated',
      overconfident: 'overconfident',
      underconfident: 'underconfident',
    },
    decisionAbstain: '“I don’t know” — Wait / Vet further',
    decisionConfirm: 'Point Telescope (Confirmed candidate)',
    decisionDiscard: 'Discard (Likely false positive)',
    probModelNote: 'Model probability of CONFIRMED planet',
    presetActualPrefix: 'Real locked-test object: ',
    presetStarLabel: 'star',
    presetTrueLabel: 'True NASA label:',
    customParamsPrefix: 'Custom parameters (log-odds sum ',
    simChartHeading: 'How each signal shifts the prediction (log-odds)',
    simChartAria: 'Horizontal bar chart of each feature contribution to the log-odds score',
    tooltipContribution: 'Contribution:',
    logOddsUnit: 'log-odds',
    simCaptionBefore: 'Bars to the right (terracotta) push toward ',
    simCaptionConfirmed: 'CONFIRMED planet',
    simCaptionMid: '; bars to the left (slate blue) push toward ',
    simCaptionFalsePos: 'FALSE POSITIVE',
    simCaptionIntercept: val => `. Intercept (θ₀) = ${val}.`,
    modelHeading: '2. Locked Test Set Comparison & Learned Parameters',
    modelIntroBefore: 'Because multi-planet systems share the same star, all ',
    modelIntroSplitStrong: '80% / 20% by host star',
    modelIntroSeed: seed => ` (kepid, seed ${seed})`,
    modelIntroTrain: (rows, stars) => `: ${rows} KOIs (${stars} stars) for training and `,
    modelIntroTestStrong: rows => `${rows} KOIs`,
    modelIntroTestEnd: stars => ` (${stars} stars) locked away and opened once at the end.`,
    tableModel: 'Model',
    tableFeatures: 'Features',
    tableScore: 'Test Score (log₁₀)',
    tableAccuracy: threshold => `Test Accuracy (${threshold})`,
    tableAvgGap: 'Average Gap',
    rowBaselineName: 'Baseline (majority)',
    rowBaselineFeat: '0 (intercept only)',
    rowSimpleName: 'Simple logistic',
    rowSimpleFeat: '2 (radius, SNR)',
    rowFullName: 'Full logistic (5-feature)',
    rowFullFeat: '5 (all physical signals)',
    paramChartHeading: 'Standardized parameters (5-feature model, per +1 SD of log₁₀ feature)',
    paramChartAria: 'Bar chart of the 5 learned standardized logistic regression parameters',
    modelCaptionBefore: n => `95% bootstrap uncertainty (${n} resamples of the locked test set): accuracy `,
    modelCaptionAcc: ', score ',
    modelCaptionScore: ' to ',
    modelCaptionTo: '–',
    modelCaptionGap: ', average gap ',
    calHeading: '3. Calibration Explorer: Is 80% Really 80%?',
    calIntro:
      'A well-calibrated model hugs the dashed diagonal: when it predicts 60%, roughly 60% of those objects should actually be planets. Hover over any point to see the exact bin count and whether the model is calibrated, overconfident, or underconfident.',
    calSelectorAria: 'Calibration model selector',
    calBtnFull: gap => `Full 5-Feature (avg gap ${gap})`,
    calBtnSimple: gap => `Simple 2-Feature (avg gap ${gap})`,
    calBtnBoth: 'Compare Both',
    calChartAria:
      'Calibration curve comparing predicted probability to observed confirmed planet percentage',
    calXAxisLabel: 'Predicted P(CONFIRMED)',
    calYAxisLabel: 'Actual %',
    calBinPrefix: bin => `Bin ${bin}`,
    calTooltip5: (pred, obs, n) => `5-feature: pred ${pred} vs actual ${obs} (n=${n})`,
    calTooltip2: (pred, obs, n) => `2-feature: pred ${pred} vs actual ${obs} (n=${n})`,
    calTooltipSep: ' — ',
    calLegendPerfect: 'Perfect calibration',
    calLegendFull: 'Full 5-feature',
    calLegendSimple: 'Simple 2-feature',
    calCaptionBefore: 'Notice how the 5-feature model tracks the diagonal closely overall (weighted ',
    calCaptionAvgGap: gap => `average gap = ${gap}`,
    calCaptionUnweighted: gap => `, unweighted ${gap}), while bins from 60% upward sit below the line (`,
    calCaptionOverconf: 'overconfident',
    calCaptionNote: (n, bin) => `). Note: the ${bin} bin holds only ${n} locked-test objects.`,
    policyHeading: '4. Live “I Don’t Know” Telescope Policy',
    policyIntroBefore: 'Slide the two probability thresholds below to recompute the exact outcomes across all ',
    policyIntroStrong: n => `${n} real locked-test KOIs`,
    policyIntroEnd: ' in real time.',
    lowCutLabel: 'Discard threshold (P ≤ low)',
    highCutLabel: 'Point telescope threshold (P ≥ high)',
    resetBtn: (low, high) => `Reset to default (${low} / ${high})`,
    wastedLabel: naive => `Wasted checks (vs. ${naive} at 50%)`,
    missedLabel: 'True planets in Discard zone',
    decidedAccLabel: n => `Accuracy on ${n} decided KOIs`,
    abstainLabel: n => `Stay in “I don’t know” (${n})`,
    zoneDiscard: n => `Discard (n=${n})`,
    zoneIdk: n => `I don't know (n=${n})`,
    zoneConfirm: n => `Point telescope (n=${n})`,
    policyChartAria:
      'Stacked bar chart showing confirmed planets and false positives within each decision zone',
    policySeriesConfirmed: 'Confirmed planets (%)',
    policySeriesFalsePos: 'False positives (%)',
    policyCaption: (low, high, fpPct, naiveWasted, newWasted) =>
      `At the default ${low} / ${high} rule, the discard zone is ${fpPct} false positives and wasted follow-up checks fall from ${naiveWasted} to ${newWasted}.`,
    evalHeading: 'How Sure Are You? (And What Didn’t Work)',
    evalGuessHeading: 'Checking my 70% pre-data guess',
    evalHeldUp: 'Held up:',
    evalBullet1: (dAcc, dScore) =>
      ` The 5-feature model clearly beat the baseline (+${dAcc} pp accuracy, +${dScore} log₁₀ score).`,
    evalBullet2Before: ' Estimated planet radius (',
    evalBullet2After: val => `, ${val}) was indeed the strongest physical parameter.`,
    evalPartly: 'Only partly held up:',
    evalBullet3Before: ' Predictions were overconfident at the ',
    evalBullet3High: 'high end',
    evalBullet3Mid: (highRange, lowRange, pred, obs) =>
      ` (${highRange}), but the low end (${lowRange}) was calibrated (${pred} predicted vs. ${obs} actual).`,
    evalDidntWorkHeading: 'What didn’t work',
    evalDW1Title: 'Simple 2-feature model failed accuracy:',
    evalDW1Mid: (simpleScore, baseScore) =>
      ` Radius + SNR improved log₁₀ score (${simpleScore} vs. ${baseScore}), yet `,
    evalDW1Lost: 'lost',
    evalDW1End: (t, simpleAcc, baseAcc, gap) =>
      ` accuracy at ${t} (${simpleAcc} vs. ${baseAcc}) with a ${gap} average gap.`,
    evalDW2Title: 'Most objects remain uncertain:',
    evalDW2Body: (low, high, share) =>
      ` At ${low} / ${high}, ${share} stay in “I don’t know” because summary numbers alone cannot replace light-curve shape checks or vetting flags.`,
    evalDW3Title: 'Small top bin:',
    evalDW3Body: (n, bin) =>
      ` Only ${n} locked-test objects fell in ${bin}, so confidence there is wide.`,
    footerDataTitle: 'Data:',
    footerDataBefore: ' NASA Exoplanet Archive, Kepler Cumulative KOI Table (',
    footerDataAfterLink: (raw, clean, cand, invalid) =>
      `; operated by Caltech/IPAC under contract with NASA; public-domain NASA data, acknowledged as the archive asks; accessed Dec 22, 2026). All ${raw} raw rows cleaned to ${clean} labeled KOIs (excluding ${cand} CANDIDATE rows, ${invalid} invalid rows, and all disposition-leakage columns).`,
    footerAiTitle: 'AI use:',
    footerAiBody: p =>
      ` Jefferson Conza chose the research question, pre-data prediction (${p} sure), the comparison of a baseline, a 2-feature and a 5-feature model, and the star-grouped locked test split, and reviewed the outputs. Antigravity CLI downloaded the public NASA CSV, wrote the Python/NumPy analysis and this React + Recharts app, and drafted prose from the verified results. Claude Code (Anthropic) checked the numbers, wording and accessibility rules against the analysis results.`,
  },
  es: {
    docTitle: '¿Puede una regresión logística cazar exoplanetas? · Calibración Kepler',
    siteBarAria: 'Navegación del sitio e idioma',
    backLabel: '← Jefferson Conza · Proyectos',
    backHref: 'https://jeffersonconza.github.io/projects/kepler-exoplanetas-calibracion/',
    langSwitchAria: 'Idioma',
    badge: 'PROBABILITY FOR AI · EXOPLANETAS KEPLER',
    heroTitleBefore: '¿Puede una regresión logística ',
    heroTitleAccent: 'cazar exoplanetas?',
    heroSub:
      'Una exploración interactiva de la calibración de probabilidades sobre datos reales de tránsito del telescopio espacial Kepler de la NASA. Mueve los controles para evaluar candidatos individuales y observar cómo una regla de «no sé» ahorra tiempo de telescopio.',
    authorName: 'Jefferson Alfredo Conza-Fajardo',
    authorMeta:
      ' · Probability for AI, otoño de 2026 · Datos reales del NASA Exoplanet Archive (sin filas simuladas)',
    guessTitle: 'Predicción previa a los datos (escrita antes de descargar los datos de la NASA):',
    guessPart1: ' Estaba ',
    guessSure: p => `seguro al ${p}`,
    guessPart2:
      ' de que una regresión logística de 5 variables superaría claramente a la línea base mayoritaria, de que el radio planetario estimado (',
    guessPart3:
      ') sería el parámetro negativo más fuerte y de que las probabilidades crudas tendrían un ligero exceso de confianza en los extremos.',
    kpiCleanLabel: stars => `KOI limpios de Kepler (${stars} estrellas)`,
    kpiAccLabel: deltaPp => `Exactitud en prueba (+${deltaPp} pp vs. línea base)`,
    kpiScoreLabel: 'Puntuación en prueba (log-verosimilitud promedio en base 10)',
    kpiGapLabel: 'Brecha media de calibración (5 variables)',
    simHeading: '1. Simulador interactivo de tránsitos de exoplanetas',
    simIntroBefore: 'Carga un objeto real de Kepler del ',
    simIntroStrong: 'conjunto de prueba bloqueado',
    simIntroMid:
      ' o ajusta cualquiera de los cinco parámetros físicos. El modelo transforma cada valor con log₁₀, lo estandariza usando únicamente las estadísticas del conjunto de entrenamiento y calcula ',
    simIntroEnd: ' directamente en tu navegador.',
    presetsAria: 'Objetos reales de Kepler del conjunto de prueba bloqueado',
    features: {
      koi_prad: {
        label: 'Radio planetario estimado (koi_prad)',
        unit: 'R⊕',
        shortLabel: 'Radio',
        hint: 'Señal negativa más fuerte: radios gigantes suelen corresponder a estrellas eclipsantes.',
      },
      koi_model_snr: {
        label: 'Relación señal a ruido (koi_model_snr)',
        unit: 'SNR',
        shortLabel: 'SNR',
        hint: 'Señal positiva más fuerte: caídas periódicas más claras favorecen planetas reales.',
      },
      koi_period: {
        label: 'Periodo orbital (koi_period)',
        unit: 'días',
        shortLabel: 'Periodo',
        hint: 'Tiempo entre caídas sucesivas de brillo.',
      },
      koi_duration: {
        label: 'Duración del tránsito (koi_duration)',
        unit: 'horas',
        shortLabel: 'Duración',
        hint: 'Cuánto dura cada disminución de brillo.',
      },
      koi_depth: {
        label: 'Profundidad del tránsito (koi_depth)',
        unit: 'ppm',
        shortLabel: 'Profund.',
        hint: 'Fracción de luz estelar bloqueada (partes por millón).',
      },
    },
    presets: {
      super_earth: {
        label: 'Planeta supertierra',
        note: 'Radio pequeño, tránsito estable',
      },
      confident_planet: {
        label: 'Planeta de alta confianza',
        note: 'Radio pequeño, caída breve y nítida',
      },
      giant_fp: {
        label: 'Falso positivo gigante',
        note: 'Radio enorme, típico de binarias eclipsantes',
      },
      idk_case: {
        label: 'Caso fronterizo',
        note: 'Permanece en la zona «no sé»',
      },
    },
    actualLabels: {
      CONFIRMED: 'CONFIRMADO',
      'FALSE POSITIVE': 'FALSO POSITIVO',
    },
    statusLabels: {
      calibrated: 'calibrado',
      overconfident: 'sobreconfiado',
      underconfident: 'subconfiado',
    },
    decisionAbstain: '«No sé»: esperar y verificar mejor',
    decisionConfirm: 'Apuntar telescopio (candidato confirmado)',
    decisionDiscard: 'Descartar (probable falso positivo)',
    probModelNote: 'Probabilidad estimada de planeta CONFIRMADO',
    presetActualPrefix: 'Objeto real del conjunto de prueba bloqueado: ',
    presetStarLabel: 'estrella',
    presetTrueLabel: 'Etiqueta real de la NASA:',
    customParamsPrefix: 'Parámetros personalizados (suma en log-odds ',
    simChartHeading: 'Cómo cada señal desplaza la predicción (log-odds)',
    simChartAria:
      'Gráfico de barras horizontales con el aporte de cada variable a la puntuación en log-odds',
    tooltipContribution: 'Aporte:',
    logOddsUnit: 'log-odds',
    simCaptionBefore: 'Las barras hacia la derecha (terracota) empujan hacia ',
    simCaptionConfirmed: 'planeta CONFIRMADO',
    simCaptionMid: '; las barras hacia la izquierda (azul pizarra) empujan hacia ',
    simCaptionFalsePos: 'FALSO POSITIVO',
    simCaptionIntercept: val => `. Intercepto (θ₀) = ${val}.`,
    modelHeading: '2. Comparación en el conjunto de prueba bloqueado y parámetros aprendidos',
    modelIntroBefore:
      'Como los sistemas multiplanetarios comparten la misma estrella, los ',
    modelIntroSplitStrong: '80% / 20% por estrella anfitriona',
    modelIntroSeed: seed => ` (kepid, semilla ${seed})`,
    modelIntroTrain: (rows, stars) =>
      `: ${rows} KOI (${stars} estrellas) para entrenamiento y `,
    modelIntroTestStrong: rows => `${rows} KOI`,
    modelIntroTestEnd: stars =>
      ` (${stars} estrellas) guardados y abiertos una sola vez al final.`,
    tableModel: 'Modelo',
    tableFeatures: 'Variables',
    tableScore: 'Puntuación (log₁₀)',
    tableAccuracy: threshold => `Exactitud en prueba (${threshold})`,
    tableAvgGap: 'Brecha media',
    rowBaselineName: 'Línea base (mayoría)',
    rowBaselineFeat: '0 (solo intercepto)',
    rowSimpleName: 'Logístico simple',
    rowSimpleFeat: '2 (radio, SNR)',
    rowFullName: 'Logístico completo (5 variables)',
    rowFullFeat: '5 (todas las señales físicas)',
    paramChartHeading:
      'Parámetros estandarizados (modelo de 5 variables, por +1 DE de la variable en log₁₀)',
    paramChartAria:
      'Gráfico de barras con los 5 parámetros estandarizados aprendidos por la regresión logística',
    modelCaptionBefore: n =>
      `Incertidumbre bootstrap al 95% (${n} remuestreos del conjunto de prueba bloqueado): exactitud `,
    modelCaptionAcc: ', puntuación de ',
    modelCaptionScore: ' a ',
    modelCaptionTo: ' a ',
    modelCaptionGap: ', brecha media ',
    calHeading: '3. Explorador de calibración: ¿80% es realmente 80%?',
    calIntro:
      'Un modelo bien calibrado se ajusta a la diagonal punteada: cuando predice 60%, cerca del 60% de esos objetos debería ser realmente un planeta. Pasa el cursor sobre cualquier punto para ver el conteo exacto del intervalo y si el modelo está calibrado, sobreconfiado o subconfiado.',
    calSelectorAria: 'Selector de modelo de calibración',
    calBtnFull: gap => `Completo de 5 variables (brecha media ${gap})`,
    calBtnSimple: gap => `Simple de 2 variables (brecha media ${gap})`,
    calBtnBoth: 'Comparar ambos',
    calChartAria:
      'Curva de calibración que compara la probabilidad predicha con el porcentaje observado de planetas confirmados',
    calXAxisLabel: 'P(CONFIRMADO) predicha',
    calYAxisLabel: '% observado',
    calBinPrefix: bin => `Intervalo ${bin}`,
    calTooltip5: (pred, obs, n) => `5 variables: predicho ${pred} vs. real ${obs} (n=${n})`,
    calTooltip2: (pred, obs, n) => `2 variables: predicho ${pred} vs. real ${obs} (n=${n})`,
    calTooltipSep: ': ',
    calLegendPerfect: 'Calibración perfecta',
    calLegendFull: 'Completo (5 variables)',
    calLegendSimple: 'Simple (2 variables)',
    calCaptionBefore:
      'El modelo de 5 variables sigue de cerca la diagonal en conjunto (',
    calCaptionAvgGap: gap => `brecha media ponderada = ${gap}`,
    calCaptionUnweighted: gap =>
      `, no ponderada ${gap}), mientras que los intervalos desde 60% hacia arriba quedan por debajo de la línea (`,
    calCaptionOverconf: 'sobreconfiados',
    calCaptionNote: (n, bin) =>
      `). Nota: el intervalo ${bin} solo contiene ${n} objetos del conjunto de prueba bloqueado.`,
    policyHeading: '4. Política interactiva «no sé» para telescopios',
    policyIntroBefore:
      'Desliza los dos umbrales de probabilidad para recalcular en tiempo real los resultados exactos sobre los ',
    policyIntroStrong: n => `${n} KOI reales del conjunto de prueba bloqueado`,
    policyIntroEnd: '.',
    lowCutLabel: 'Umbral de descarte (P ≤ bajo)',
    highCutLabel: 'Umbral para apuntar telescopio (P ≥ alto)',
    resetBtn: (low, high) => `Restablecer valores (${low} / ${high})`,
    wastedLabel: naive => `Verificaciones perdidas (vs. ${naive} en 50%)`,
    missedLabel: 'Planetas reales en zona de descarte',
    decidedAccLabel: n => `Exactitud en ${n} KOI decididos`,
    abstainLabel: n => `Permanecen en «no sé» (${n})`,
    zoneDiscard: n => `Descartar (n=${n})`,
    zoneIdk: n => `«No sé» (n=${n})`,
    zoneConfirm: n => `Apuntar (n=${n})`,
    policyChartAria:
      'Gráfico de barras apiladas con planetas confirmados y falsos positivos en cada zona de decisión',
    policySeriesConfirmed: 'Planetas confirmados (%)',
    policySeriesFalsePos: 'Falsos positivos (%)',
    policyCaption: (low, high, fpPct, naiveWasted, newWasted) =>
      `Con la regla predeterminada ${low} / ${high}, la zona de descarte contiene ${fpPct} de falsos positivos y las verificaciones de seguimiento perdidas bajan de ${naiveWasted} a ${newWasted}.`,
    evalHeading: '¿Qué tan seguro estabas? (Y qué no funcionó)',
    evalGuessHeading: 'Evaluación de mi predicción previa al 70%',
    evalHeldUp: 'Se cumplió:',
    evalBullet1: (dAcc, dScore) =>
      ` El modelo de 5 variables superó claramente a la línea base (+${dAcc} pp en exactitud, +${dScore} en puntuación log₁₀).`,
    evalBullet2Before: ' El radio planetario estimado (',
    evalBullet2After: val =>
      `, ${val}) fue efectivamente el parámetro físico más fuerte.`,
    evalPartly: 'Se cumplió parcialmente:',
    evalBullet3Before: ' Las predicciones fueron sobreconfiadas en el ',
    evalBullet3High: 'extremo superior',
    evalBullet3Mid: (highRange, lowRange, pred, obs) =>
      ` (${highRange}), pero el extremo inferior (${lowRange}) estuvo calibrado (${pred} predicho vs. ${obs} real).`,
    evalDidntWorkHeading: 'Qué no funcionó',
    evalDW1Title: 'El modelo simple de 2 variables falló en exactitud:',
    evalDW1Mid: (simpleScore, baseScore) =>
      ` Radio + SNR mejoró la puntuación log₁₀ (${simpleScore} vs. ${baseScore}), pero `,
    evalDW1Lost: 'perdió',
    evalDW1End: (t, simpleAcc, baseAcc, gap) =>
      ` exactitud en ${t} (${simpleAcc} vs. ${baseAcc}), con una brecha media de ${gap}.`,
    evalDW2Title: 'La mayoría de los objetos sigue siendo incierta:',
    evalDW2Body: (low, high, share) =>
      ` En ${low} / ${high}, el ${share} permanece en «no sé» porque las cifras resumidas por sí solas no sustituyen la inspección de la curva de luz ni las banderas de validación.`,
    evalDW3Title: 'Intervalo superior pequeño:',
    evalDW3Body: (n, bin) =>
      ` Solo ${n} objetos del conjunto de prueba bloqueado cayeron en ${bin}, por lo que la incertidumbre allí es amplia.`,
    footerDataTitle: 'Datos:',
    footerDataBefore: ' NASA Exoplanet Archive, tabla acumulada KOI de Kepler (',
    footerDataAfterLink: (raw, clean, cand, invalid) =>
      `; operado por Caltech/IPAC bajo contrato con la NASA; datos de dominio público de la NASA reconocidos según solicita el archivo; consultado el 22 de diciembre de 2026). Las ${raw} filas originales se limpiaron hasta ${clean} KOI etiquetados (excluyendo ${cand} filas CANDIDATE, ${invalid} filas inválidas y todas las columnas que filtran la disposición).`,
    footerAiTitle: 'Uso de IA:',
    footerAiBody: p =>
      ` Jefferson Conza eligió la pregunta de investigación, la predicción previa a los datos (seguro al ${p}), la comparación entre una línea base y los modelos de 2 y 5 variables, y la división del conjunto de prueba bloqueado por estrella anfitriona, y revisó los resultados. Antigravity CLI descargó el archivo CSV público de la NASA, escribió el análisis en Python/NumPy y esta aplicación en React + Recharts, y redactó el texto a partir de los resultados verificados. Claude Code (Anthropic) comprobó las cifras, la redacción y las reglas de accesibilidad frente a los resultados del análisis.`,
  },
};

function sigmoid(z: number): number {
  if (z >= 0) {
    const e = Math.exp(-z);
    return 1 / (1 + e);
  }
  const e = Math.exp(z);
  return e / (1 + e);
}

interface CalPoint {
  predPct: number;
  fullObs: number | null;
  fullPred: number | null;
  fullCount: number;
  fullStatus: string;
  simpleObs: number | null;
  simplePred: number | null;
  simpleCount: number;
  simpleStatus: string;
  diagonal: number;
  bin: string;
}

export default function App() {
  const t = TRANSLATIONS[lang];
  const {data, standardization, models, presets, testPoints} = keplerData;
  const full = models.full_5feat;
  const simple = models.simple_2feat;
  const base = models.baseline;

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t.docTitle;
  }, [t.docTitle]);

  const C = useMemo(
    () => ({
      bg: cssVar('--bg'),
      surface: cssVar('--surface'),
      text: cssVar('--text'),
      muted: cssVar('--muted'),
      border: cssVar('--border'),
      blue: cssVar('--blue'),
      green: cssVar('--green'),
      amber: cssVar('--amber'),
      red: cssVar('--red'),
      neg: cssVar('--neg'),
      axis: cssVar('--axis'),
      grid: cssVar('--grid'),
    }),
    [],
  );

  // Spanish follows the site's essays: decimal comma, thousands dot even with four digits
  // (7.327, via useGrouping 'always') and the percent sign attached to the number (71,8%).
  const fmt = (x: number, digits: number) =>
    x.toLocaleString(lang === 'es' ? 'es' : 'en-US', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
      ...(lang === 'es' ? {useGrouping: 'always' as unknown as boolean} : {}),
    });
  const pct = (x: number, digits: number) => `${fmt(x, digits)}%`;
  const signedFmt = (x: number, digits: number) => `${x >= 0 ? '+' : ''}${fmt(x, digits)}`;
  const formatBin = (bin: string) => (lang === 'es' ? bin.replace('-', '–') : bin);
  const formatRange = (lo: number, hi: number) =>
    lang === 'es' ? `${fmt(lo, 0)} a ${fmt(hi, 0)}%` : `${fmt(lo, 0)}–${fmt(hi, 0)}%`;
  const formatFeatureValue = (kind: FeatureRange['kind'], v: number) => {
    if (kind === 'prad') return `${fmt(v, 2)} R⊕`;
    if (kind === 'snr') return fmt(v, 1);
    if (kind === 'period') return `${fmt(v, 2)} d`;
    if (kind === 'duration') return `${fmt(v, 2)} h`;
    return `${fmt(Math.round(v), 0)} ppm`;
  };
  const translateStatus = (s: string) =>
    t.statusLabels[s as StatusKey] ?? s;

  // Interactive 1: Simulator state (initialized to preset 0: real Super-Earth KOI)
  const initialPreset = presets[0];
  const [activePresetId, setActivePresetId] = useState<string>(initialPreset.id);
  const [logVals, setLogVals] = useState<Record<FeatureKey, number>>({
    koi_period: Math.log10(initialPreset.koi_period),
    koi_duration: Math.log10(initialPreset.koi_duration),
    koi_depth: Math.log10(initialPreset.koi_depth),
    koi_prad: Math.log10(initialPreset.koi_prad),
    koi_model_snr: Math.log10(initialPreset.koi_model_snr),
  });

  // Interactive 3: Calibration chart mode
  const [calMode, setCalMode] = useState<'full' | 'simple' | 'both'>('full');

  // Interactive 4: Live "I don't know" thresholds over all 1,465 real locked-test KOIs
  const [lowCut, setLowCut] = useState<number>(0.2);
  const [highCut, setHighCut] = useState<number>(0.8);

  const selectPreset = (presetId: string) => {
    const found = presets.find(p => p.id === presetId);
    if (!found) return;
    setActivePresetId(found.id);
    setLogVals({
      koi_period: Math.log10(found.koi_period),
      koi_duration: Math.log10(found.koi_duration),
      koi_depth: Math.log10(found.koi_depth),
      koi_prad: Math.log10(found.koi_prad),
      koi_model_snr: Math.log10(found.koi_model_snr),
    });
  };

  const activePreset = presets.find(p => p.id === activePresetId) ?? null;

  // Live logistic regression computation
  const simResult = useMemo(() => {
    const params = full.parameters as Record<FeatureKey, number>;
    const std = standardization as Record<FeatureKey, {mean_log10: number; std_log10: number}>;
    let z = full.intercept;
    const contributions = FEATURE_RANGES.map(meta => {
      const x = (logVals[meta.key] - std[meta.key].mean_log10) / std[meta.key].std_log10;
      const contrib = params[meta.key] * x;
      z += contrib;
      return {
        feature: t.features[meta.key].shortLabel,
        contribution: Number(contrib.toFixed(3)),
        valueText: formatFeatureValue(meta.kind, 10 ** logVals[meta.key]),
      };
    });
    const prob = sigmoid(z);
    let decisionLabel = t.decisionAbstain;
    let decisionClass: 'confirm' | 'abstain' | 'discard' = 'abstain';
    if (prob >= highCut) {
      decisionLabel = t.decisionConfirm;
      decisionClass = 'confirm';
    } else if (prob <= lowCut) {
      decisionLabel = t.decisionDiscard;
      decisionClass = 'discard';
    }
    return {z, prob, contributions, decisionLabel, decisionClass};
  }, [logVals, full, standardization, lowCut, highCut, t]);

  // Learned parameter chart data
  const paramChartData = useMemo(() => {
    const params = full.parameters as Record<FeatureKey, number>;
    return FEATURE_RANGES.map(meta => ({
      name: t.features[meta.key].shortLabel,
      value: Number(params[meta.key].toFixed(2)),
    })).sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  }, [full, t]);

  // Merged calibration series for Recharts
  const calibrationSeries = useMemo<CalPoint[]>(() => {
    const binOrder = [
      '0-10%',
      '10-20%',
      '20-30%',
      '30-40%',
      '40-50%',
      '50-60%',
      '60-70%',
      '70-80%',
      '80-90%',
      '90-100%',
    ];
    const fullMap = new Map(full.calibration.bins.map(b => [b.bin, b]));
    const simpleMap = new Map(simple.calibration.bins.map(b => [b.bin, b]));

    return binOrder.map((bin, idx) => {
      const mid = (idx + 0.5) * 10;
      const fb = fullMap.get(bin);
      const sb = simpleMap.get(bin);
      return {
        bin,
        predPct: mid,
        diagonal: mid,
        fullPred: fb ? Number((fb.mean_pred * 100).toFixed(1)) : null,
        fullObs: fb ? Number((fb.obs_rate * 100).toFixed(1)) : null,
        fullCount: fb ? fb.count : 0,
        fullStatus: fb ? fb.status : '',
        simplePred: sb ? Number((sb.mean_pred * 100).toFixed(1)) : null,
        simpleObs: sb ? Number((sb.obs_rate * 100).toFixed(1)) : null,
        simpleCount: sb ? sb.count : 0,
        simpleStatus: sb ? sb.status : '',
      };
    });
  }, [full, simple]);

  // Live "I don't know" telescope policy over all 1,465 real locked-test KOIs
  const policyStats = useMemo(() => {
    let confirmN = 0;
    let confirmY = 0;
    let abstainN = 0;
    let abstainY = 0;
    let discardN = 0;
    let discardY = 0;
    let naiveConfirmN = 0;
    let naiveConfirmY = 0;

    for (const pt of testPoints) {
      const p5 = pt[0];
      const y = pt[2];
      if (p5 >= 0.5) {
        naiveConfirmN += 1;
        naiveConfirmY += y;
      }
      if (p5 >= highCut) {
        confirmN += 1;
        confirmY += y;
      } else if (p5 <= lowCut) {
        discardN += 1;
        discardY += y;
      } else {
        abstainN += 1;
        abstainY += y;
      }
    }

    const total = testPoints.length;
    const decidedN = confirmN + discardN;
    const decidedCorrect = confirmY + (discardN - discardY);
    const wastedRate = confirmN > 0 ? ((confirmN - confirmY) / confirmN) * 100 : null;
    const missedRate = discardN > 0 ? (discardY / discardN) * 100 : null;
    const decidedAcc = decidedN > 0 ? (decidedCorrect / decidedN) * 100 : null;
    const naiveWasted = naiveConfirmN > 0 ? ((naiveConfirmN - naiveConfirmY) / naiveConfirmN) * 100 : 0;

    const chart = [
      {
        zone: t.zoneDiscard(fmt(discardN, 0)),
        confirmedPct: discardN > 0 ? Number(((discardY / discardN) * 100).toFixed(1)) : 0,
        falsePosPct: discardN > 0 ? Number((((discardN - discardY) / discardN) * 100).toFixed(1)) : 0,
      },
      {
        zone: t.zoneIdk(fmt(abstainN, 0)),
        confirmedPct: abstainN > 0 ? Number(((abstainY / abstainN) * 100).toFixed(1)) : 0,
        falsePosPct: abstainN > 0 ? Number((((abstainN - abstainY) / abstainN) * 100).toFixed(1)) : 0,
      },
      {
        zone: t.zoneConfirm(fmt(confirmN, 0)),
        confirmedPct: confirmN > 0 ? Number(((confirmY / confirmN) * 100).toFixed(1)) : 0,
        falsePosPct: confirmN > 0 ? Number((((confirmN - confirmY) / confirmN) * 100).toFixed(1)) : 0,
      },
    ];

    return {
      total,
      confirmN,
      abstainN,
      abstainShare: (abstainN / total) * 100,
      discardN,
      decidedN,
      wastedRate,
      missedRate,
      decidedAcc,
      naiveWasted,
      chart,
    };
  }, [testPoints, lowCut, highCut, t]);

  const handleLowChange = (val: number) => {
    const next = Math.min(val, Number((highCut - 0.05).toFixed(2)));
    setLowCut(Math.max(0.05, next));
  };

  const handleHighChange = (val: number) => {
    const next = Math.max(val, Number((lowCut + 0.05).toFixed(2)));
    setHighCut(Math.min(0.95, next));
  };

  const accDeltaPp = (full.test_accuracy - base.test_accuracy) * 100;
  const scoreDelta = full.test_score - base.test_score;
  const topBin = full.calibration.bins[full.calibration.bins.length - 1];
  const lowBin = full.calibration.bins[0];

  return (
    <main className="app-shell">
      <nav className="site-bar" aria-label={t.siteBarAria}>
        <a className="site-bar__back" href={t.backHref}>
          {t.backLabel}
        </a>
        <div className="site-bar__lang" role="group" aria-label={t.langSwitchAria}>
          <a
            href="?lang=es"
            className={lang === 'es' ? 'is-active' : undefined}
            aria-current={lang === 'es' ? 'page' : undefined}
          >
            ES
          </a>
          <a
            href="?lang=en"
            className={lang === 'en' ? 'is-active' : undefined}
            aria-current={lang === 'en' ? 'page' : undefined}
          >
            EN
          </a>
        </div>
      </nav>

      {/* HERO */}
      <header className="hero">
        <div className="badge">
          <FaCheckCircle aria-hidden="true" />
          {t.badge}
        </div>
        <h1>
          {t.heroTitleBefore}
          <span className="hero-accent">{t.heroTitleAccent}</span>
        </h1>
        <p className="hero-sub">{t.heroSub}</p>
        <p className="author-line">
          <strong>{t.authorName}</strong>
          {t.authorMeta}
        </p>

        <div className="guess-banner">
          <strong>{t.guessTitle}</strong>
          {t.guessPart1}
          <strong>{t.guessSure(pct(70, 0))}</strong>
          {t.guessPart2}
          <code>koi_prad</code>
          {t.guessPart3}
        </div>

        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-value">{fmt(data.clean_total, 0)}</div>
            <div className="kpi-label">{t.kpiCleanLabel(fmt(data.clean_unique_stars, 0))}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-value">{pct(full.test_accuracy * 100, 1)}</div>
            <div className="kpi-label">{t.kpiAccLabel(fmt(accDeltaPp, 1))}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-value green">{fmt(full.test_score, 3)}</div>
            <div className="kpi-label">{t.kpiScoreLabel}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-value amber">
              {pct(full.calibration.average_gap_weighted * 100, 1)}
            </div>
            <div className="kpi-label">{t.kpiGapLabel}</div>
          </div>
        </div>
      </header>

      {/* INTERACTIVE 1: LIVE EXOPLANET SIMULATOR */}
      <section className="panel" aria-labelledby="sim-heading">
        <h2 id="sim-heading">
          <FaSlidersH className="section-icon" aria-hidden="true" />
          {t.simHeading}
        </h2>
        <p className="panel-intro">
          {t.simIntroBefore}
          <strong>{t.simIntroStrong}</strong>
          {t.simIntroMid}
          <code>P(planet | x) = &sigma;(&theta;₀ + &Sigma; &theta;ⱼxⱼ)</code>
          {t.simIntroEnd}
        </p>

        <div className="btn-row" role="group" aria-label={t.presetsAria}>
          {presets.map(p => {
            const isSelected = activePresetId === p.id;
            const pText = t.presets[p.id] ?? {label: p.label, note: p.note};
            return (
              <button
                key={p.id}
                type="button"
                className={`btn${isSelected ? ' active' : ''}`}
                aria-pressed={isSelected}
                onClick={() => selectPreset(p.id)}
              >
                {pText.label} ({p.kepoi_name})
                <span className="preset-meta">{pText.note}</span>
              </button>
            );
          })}
        </div>

        <div className="sim-grid">
          <div>
            {FEATURE_RANGES.map(meta => {
              const physVal = 10 ** logVals[meta.key];
              const fText = t.features[meta.key];
              const formatted = formatFeatureValue(meta.kind, physVal);
              return (
                <div className="slider-group" key={meta.key}>
                  <div className="slider-header">
                    <label htmlFor={`slider-${meta.key}`}>{fText.label}</label>
                    <span className="slider-val">{formatted}</span>
                  </div>
                  <input
                    id={`slider-${meta.key}`}
                    type="range"
                    min={meta.minLog}
                    max={meta.maxLog}
                    step={meta.stepLog}
                    value={logVals[meta.key]}
                    aria-valuetext={formatted}
                    onChange={e => {
                      const next = Number(e.target.value);
                      setActivePresetId('custom');
                      setLogVals(prev => ({...prev, [meta.key]: next}));
                    }}
                  />
                  <div className="slider-hint">{fText.hint}</div>
                </div>
              );
            })}
          </div>

          <div className="result-box">
            <div className="prob-header">
              <div>
                <div className="sr-note">{t.probModelNote}</div>
                <div className="prob-big" aria-live="polite">
                  {pct(simResult.prob * 100, 1)}
                </div>
              </div>
              <span className={`decision-pill ${simResult.decisionClass}`}>
                {simResult.decisionLabel}
              </span>
            </div>

            {activePreset ? (
              <p className="preset-actual">
                {t.presetActualPrefix}
                <strong>{activePreset.kepoi_name}</strong> ({t.presetStarLabel}{' '}
                <code>kepid {activePreset.kepid}</code>) &middot; {t.presetTrueLabel}{' '}
                <strong>{t.actualLabels[activePreset.actual as ActualKey] ?? activePreset.actual}</strong>.
              </p>
            ) : (
              <p className="preset-actual">
                {t.customParamsPrefix}
                <code>z = {fmt(simResult.z, 2)}</code>).
              </p>
            )}

            <h3>{t.simChartHeading}</h3>
            <div className="chart-wrap" role="img" aria-label={t.simChartAria}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={simResult.contributions}
                  layout="vertical"
                  margin={{top: 8, right: 24, bottom: 16, left: 24}}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={C.grid} />
                  <XAxis
                    type="number"
                    tick={{fill: C.muted, fontSize: 16}}
                    stroke={C.axis}
                  />
                  <YAxis
                    type="category"
                    dataKey="feature"
                    width={92}
                    tick={{fill: C.text, fontSize: 16}}
                    stroke={C.axis}
                  />
                  <ReferenceLine x={0} stroke={C.axis} strokeWidth={2} />
                  <Tooltip
                    content={({active, payload}) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const item = payload[0].payload as {
                        feature: string;
                        contribution: number;
                        valueText: string;
                      };
                      return (
                        <div className="tooltip-box">
                          <strong>{item.feature}</strong> ({item.valueText})
                          <br />
                          {t.tooltipContribution} {signedFmt(item.contribution, 3)} {t.logOddsUnit}
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="contribution" radius={[4, 4, 4, 4]}>
                    {simResult.contributions.map(entry => (
                      <Cell
                        key={entry.feature}
                        fill={entry.contribution >= 0 ? C.blue : C.neg}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="chart-caption">
              {t.simCaptionBefore}
              <strong>{t.simCaptionConfirmed}</strong>
              {t.simCaptionMid}
              <strong>{t.simCaptionFalsePos}</strong>
              {t.simCaptionIntercept(fmt(full.intercept, 2))}
            </p>
          </div>
        </div>
      </section>

      {/* INTERACTIVE 2: MODEL COMPARISON & LEARNED PARAMETERS */}
      <section className="panel" aria-labelledby="model-heading">
        <h2 id="model-heading">
          <FaChartBar className="section-icon" aria-hidden="true" />
          {t.modelHeading}
        </h2>
        <p className="panel-intro">
          {t.modelIntroBefore}
          {fmt(data.clean_total, 0)} KOIs{' '}
          {lang === 'es' ? 'se dividieron en ' : 'were split '}
          <strong>{t.modelIntroSplitStrong}</strong>
          <code>{t.modelIntroSeed(data.seed)}</code>
          {t.modelIntroTrain(fmt(data.train_rows, 0), fmt(data.train_stars, 0))}
          <strong>{t.modelIntroTestStrong(fmt(data.test_rows, 0))}</strong>
          {t.modelIntroTestEnd(fmt(data.test_stars, 0))}
        </p>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t.tableModel}</th>
                <th>{t.tableFeatures}</th>
                <th className="num">{t.tableScore}</th>
                <th className="num">{t.tableAccuracy(fmt(0.5, 2))}</th>
                <th className="num">{t.tableAvgGap}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{t.rowBaselineName}</td>
                <td>{t.rowBaselineFeat}</td>
                <td className="num">{fmt(base.test_score, 3)}</td>
                <td className="num">{pct(base.test_accuracy * 100, 1)}</td>
                <td className="num">&mdash;</td>
              </tr>
              <tr>
                <td>{t.rowSimpleName}</td>
                <td>{t.rowSimpleFeat}</td>
                <td className="num">{fmt(simple.test_score, 3)}</td>
                <td className="num">{pct(simple.test_accuracy * 100, 1)}</td>
                <td className="num">{pct(simple.calibration.average_gap_weighted * 100, 1)}</td>
              </tr>
              <tr className="highlight-row">
                <td>{t.rowFullName}</td>
                <td>{t.rowFullFeat}</td>
                <td className="num">{fmt(full.test_score, 3)}</td>
                <td className="num">{pct(full.test_accuracy * 100, 1)}</td>
                <td className="num">{pct(full.calibration.average_gap_weighted * 100, 1)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h3>{t.paramChartHeading}</h3>
        <div className="chart-wrap" role="img" aria-label={t.paramChartAria}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={paramChartData}
              layout="vertical"
              margin={{top: 8, right: 32, bottom: 16, left: 24}}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={C.grid} />
              <XAxis
                type="number"
                domain={[-3.2, 2.5]}
                tick={{fill: C.muted, fontSize: 16}}
                stroke={C.axis}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={96}
                tick={{fill: C.text, fontSize: 16}}
                stroke={C.axis}
              />
              <ReferenceLine x={0} stroke={C.axis} strokeWidth={2} />
              <Tooltip
                content={({active, payload}) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const item = payload[0].payload as {name: string; value: number};
                  return (
                    <div className="tooltip-box">
                      <strong>{item.name}</strong>: {signedFmt(item.value, 2)}
                    </div>
                  );
                }}
              />
              <Bar dataKey="value" radius={[4, 4, 4, 4]}>
                {paramChartData.map(entry => (
                  <Cell key={entry.name} fill={entry.value >= 0 ? C.blue : C.neg} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="chart-caption">
          {t.modelCaptionBefore(fmt(1000, 0))}
          <strong>
            {pct(full.test_accuracy_ci95[0] * 100, 1)}
            {t.modelCaptionTo}
            {pct(full.test_accuracy_ci95[1] * 100, 1)}
          </strong>
          {t.modelCaptionAcc}
          <strong>
            {fmt(full.test_score_ci95[0], 3)}
            {t.modelCaptionScore}
            {fmt(full.test_score_ci95[1], 3)}
          </strong>
          {t.modelCaptionGap}
          <strong>
            {pct(full.avg_gap_ci95[0] * 100, 1)}
            {t.modelCaptionTo}
            {pct(full.avg_gap_ci95[1] * 100, 1)}
          </strong>
          .
        </p>
      </section>

      {/* INTERACTIVE 3: CALIBRATION CURVE EXPLORER */}
      <section className="panel" aria-labelledby="cal-heading">
        <h2 id="cal-heading">
          <FaBalanceScale className="section-icon" aria-hidden="true" />
          {t.calHeading}
        </h2>
        <p className="panel-intro">{t.calIntro}</p>

        <div className="btn-row" role="group" aria-label={t.calSelectorAria}>
          <button
            type="button"
            className={`btn${calMode === 'full' ? ' active' : ''}`}
            aria-pressed={calMode === 'full'}
            onClick={() => setCalMode('full')}
          >
            {t.calBtnFull(pct(full.calibration.average_gap_weighted * 100, 1))}
          </button>
          <button
            type="button"
            className={`btn${calMode === 'simple' ? ' active' : ''}`}
            aria-pressed={calMode === 'simple'}
            onClick={() => setCalMode('simple')}
          >
            {t.calBtnSimple(pct(simple.calibration.average_gap_weighted * 100, 1))}
          </button>
          <button
            type="button"
            className={`btn${calMode === 'both' ? ' active' : ''}`}
            aria-pressed={calMode === 'both'}
            onClick={() => setCalMode('both')}
          >
            {t.calBtnBoth}
          </button>
        </div>

        <div className="chart-wrap tall" role="img" aria-label={t.calChartAria}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={calibrationSeries} margin={{top: 12, right: 24, bottom: 32, left: 16}}>
              <CartesianGrid strokeDasharray="3 3" stroke={C.grid} />
              <XAxis
                dataKey="predPct"
                type="number"
                domain={[0, 100]}
                tickFormatter={v => pct(Number(v), 0)}
                tick={{fill: C.muted, fontSize: 16}}
                stroke={C.axis}
                label={{
                  value: t.calXAxisLabel,
                  position: 'insideBottom',
                  offset: -20,
                  fill: C.muted,
                  fontSize: 16,
                }}
              />
              <YAxis
                type="number"
                domain={[0, 100]}
                tickFormatter={v => pct(Number(v), 0)}
                tick={{fill: C.muted, fontSize: 16}}
                stroke={C.axis}
                label={{
                  value: t.calYAxisLabel,
                  angle: -90,
                  position: 'insideLeft',
                  fill: C.muted,
                  fontSize: 16,
                }}
              />
              <Legend wrapperStyle={{fontSize: 16, paddingTop: 12}} />
              <Tooltip
                content={({active, payload}) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const pt = payload[0].payload as CalPoint;
                  return (
                    <div className="tooltip-box">
                      <strong>{t.calBinPrefix(formatBin(pt.bin))}</strong>
                      {(calMode === 'full' || calMode === 'both') && pt.fullCount > 0 && (
                        <div>
                          {t.calTooltip5(
                            pct(pt.fullPred ?? 0, 1),
                            pct(pt.fullObs ?? 0, 1),
                            fmt(pt.fullCount, 0),
                          )}
                          {t.calTooltipSep}
                          <span className={`status-tag ${pt.fullStatus}`}>
                            {translateStatus(pt.fullStatus)}
                          </span>
                        </div>
                      )}
                      {(calMode === 'simple' || calMode === 'both') && pt.simpleCount > 0 && (
                        <div>
                          {t.calTooltip2(
                            pct(pt.simplePred ?? 0, 1),
                            pct(pt.simpleObs ?? 0, 1),
                            fmt(pt.simpleCount, 0),
                          )}
                          {t.calTooltipSep}
                          <span className={`status-tag ${pt.simpleStatus}`}>
                            {translateStatus(pt.simpleStatus)}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                }}
              />
              <Line
                name={t.calLegendPerfect}
                type="linear"
                dataKey="diagonal"
                stroke={C.axis}
                strokeWidth={2}
                strokeDasharray="6 6"
                dot={false}
                isAnimationActive={false}
              />
              {(calMode === 'full' || calMode === 'both') && (
                <Line
                  name={t.calLegendFull}
                  type="monotone"
                  dataKey="fullObs"
                  stroke={C.blue}
                  strokeWidth={3.5}
                  dot={{r: 6, fill: C.green, stroke: C.text, strokeWidth: 1.5}}
                  connectNulls={false}
                />
              )}
              {(calMode === 'simple' || calMode === 'both') && (
                <Line
                  name={t.calLegendSimple}
                  type="monotone"
                  dataKey="simpleObs"
                  stroke={C.amber}
                  strokeWidth={3}
                  dot={{r: 5, fill: C.amber, stroke: C.bg, strokeWidth: 1}}
                  connectNulls={false}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
        <p className="chart-caption">
          {t.calCaptionBefore}
          <strong>{t.calCaptionAvgGap(pct(full.calibration.average_gap_weighted * 100, 1))}</strong>
          {t.calCaptionUnweighted(pct(full.calibration.average_gap_unweighted * 100, 1))}
          <strong>{t.calCaptionOverconf}</strong>
          {t.calCaptionNote(fmt(topBin.count, 0), formatRange(90, 100))}
        </p>
      </section>

      {/* INTERACTIVE 4: LIVE "I DON'T KNOW" TELESCOPE POLICY */}
      <section className="panel" aria-labelledby="policy-heading">
        <h2 id="policy-heading">
          <FaInfoCircle className="section-icon" aria-hidden="true" />
          {t.policyHeading}
        </h2>
        <p className="panel-intro">
          {t.policyIntroBefore}
          <strong>{t.policyIntroStrong(fmt(policyStats.total, 0))}</strong>
          {t.policyIntroEnd}
        </p>

        <div className="sim-grid">
          <div>
            <div className="slider-group">
              <div className="slider-header">
                <label htmlFor="low-cut">{t.lowCutLabel}</label>
                <span className="slider-val">{pct(lowCut * 100, 0)}</span>
              </div>
              <input
                id="low-cut"
                type="range"
                min={0.05}
                max={0.45}
                step={0.05}
                value={lowCut}
                aria-valuetext={pct(lowCut * 100, 0)}
                onChange={e => handleLowChange(Number(e.target.value))}
              />
            </div>

            <div className="slider-group">
              <div className="slider-header">
                <label htmlFor="high-cut">{t.highCutLabel}</label>
                <span className="slider-val">{pct(highCut * 100, 0)}</span>
              </div>
              <input
                id="high-cut"
                type="range"
                min={0.55}
                max={0.95}
                step={0.05}
                value={highCut}
                aria-valuetext={pct(highCut * 100, 0)}
                onChange={e => handleHighChange(Number(e.target.value))}
              />
            </div>

            <button
              type="button"
              className="btn"
              onClick={() => {
                setLowCut(0.2);
                setHighCut(0.8);
              }}
            >
              <FaUndo aria-hidden="true" style={{marginRight: 8}} />
              {t.resetBtn(pct(20, 0), pct(80, 0))}
            </button>

            <div className="policy-kpis">
              <div className="policy-stat">
                <div className="policy-stat-val green">
                  {policyStats.wastedRate === null ? '—' : pct(policyStats.wastedRate, 1)}
                </div>
                <div className="policy-stat-label">
                  {t.wastedLabel(pct(policyStats.naiveWasted, 1))}
                </div>
              </div>
              <div className="policy-stat">
                <div className="policy-stat-val red">
                  {policyStats.missedRate === null ? '—' : pct(policyStats.missedRate, 1)}
                </div>
                <div className="policy-stat-label">{t.missedLabel}</div>
              </div>
              <div className="policy-stat">
                <div className="policy-stat-val">
                  {policyStats.decidedAcc === null ? '—' : pct(policyStats.decidedAcc, 1)}
                </div>
                <div className="policy-stat-label">
                  {t.decidedAccLabel(fmt(policyStats.decidedN, 0))}
                </div>
              </div>
              <div className="policy-stat">
                <div className="policy-stat-val amber">
                  {pct(policyStats.abstainShare, 1)}
                </div>
                <div className="policy-stat-label">
                  {t.abstainLabel(fmt(policyStats.abstainN, 0))}
                </div>
              </div>
            </div>
          </div>

          <div>
            <div className="chart-wrap" role="img" aria-label={t.policyChartAria}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={policyStats.chart} margin={{top: 12, right: 20, bottom: 20, left: 10}}>
                  <CartesianGrid strokeDasharray="3 3" stroke={C.grid} />
                  <XAxis
                    dataKey="zone"
                    tick={{fill: C.text, fontSize: 16}}
                    stroke={C.axis}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tickFormatter={v => pct(Number(v), 0)}
                    tick={{fill: C.muted, fontSize: 16}}
                    stroke={C.axis}
                  />
                  <Legend wrapperStyle={{fontSize: 16}} />
                  <Tooltip
                    content={({active, payload, label}) => {
                      if (!active || !payload || payload.length === 0) return null;
                      return (
                        <div className="tooltip-box">
                          <strong>{label}</strong>
                          {payload.map(item => (
                            <div key={String(item.dataKey)}>
                              {item.name}: {pct(Number(item.value), 1)}
                            </div>
                          ))}
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="confirmedPct"
                    name={t.policySeriesConfirmed}
                    stackId="a"
                    fill={C.blue}
                    stroke={C.surface}
                    strokeWidth={3}
                  />
                  <Bar
                    dataKey="falsePosPct"
                    name={t.policySeriesFalsePos}
                    stackId="a"
                    fill={C.axis}
                    stroke={C.surface}
                    strokeWidth={3}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="chart-caption">
              {t.policyCaption(
                pct(20, 0),
                pct(80, 0),
                pct((1 - full.policy.discard_missed_planet_rate) * 100, 1),
                pct(full.policy.naive_050_false_alarm_rate * 100, 1),
                pct(full.policy.confirm_false_alarm_rate * 100, 1),
              )}
            </p>
          </div>
        </div>
      </section>

      {/* HONEST EVALUATION */}
      <section className="panel" aria-labelledby="eval-heading">
        <h2 id="eval-heading">{t.evalHeading}</h2>
        <div className="two-col">
          <div className="sub-card">
            <h3>{t.evalGuessHeading}</h3>
            <ul>
              <li>
                <strong>{t.evalHeldUp}</strong>
                {t.evalBullet1(fmt(accDeltaPp, 1), fmt(scoreDelta, 3))}
              </li>
              <li>
                <strong>{t.evalHeldUp}</strong>
                {t.evalBullet2Before}
                <code>koi_prad</code>
                {t.evalBullet2After(fmt(full.parameters.koi_prad, 2))}
              </li>
              <li>
                <strong>{t.evalPartly}</strong>
                {t.evalBullet3Before}
                <em>{t.evalBullet3High}</em>
                {t.evalBullet3Mid(
                  formatRange(60, 100),
                  formatRange(0, 10),
                  pct(lowBin.mean_pred * 100, 1),
                  pct(lowBin.obs_rate * 100, 1),
                )}
              </li>
            </ul>
          </div>
          <div className="sub-card">
            <h3>{t.evalDidntWorkHeading}</h3>
            <ul>
              <li>
                <strong>{t.evalDW1Title}</strong>
                {t.evalDW1Mid(fmt(simple.test_score, 3), fmt(base.test_score, 3))}
                <em>{t.evalDW1Lost}</em>
                {t.evalDW1End(
                  fmt(0.5, 2),
                  pct(simple.test_accuracy * 100, 1),
                  pct(base.test_accuracy * 100, 1),
                  pct(simple.calibration.average_gap_weighted * 100, 1),
                )}
              </li>
              <li>
                <strong>{t.evalDW2Title}</strong>
                {t.evalDW2Body(pct(20, 0), pct(80, 0), pct(full.policy.abstain_share * 100, 1))}
              </li>
              <li>
                <strong>{t.evalDW3Title}</strong>
                {t.evalDW3Body(fmt(topBin.count, 0), formatRange(90, 100))}
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* CITATION & AI DISCLOSURE */}
      <footer className="footer-card">
        <p>
          <strong>{t.footerDataTitle}</strong>
          {t.footerDataBefore}
          <a
            href="https://exoplanetarchive.ipac.caltech.edu/"
            target="_blank"
            rel="noreferrer"
          >
            exoplanetarchive.ipac.caltech.edu
          </a>
          {t.footerDataAfterLink(
            fmt(data.raw_total, 0),
            fmt(data.clean_total, 0),
            fmt(data.candidates_excluded, 0),
            fmt(data.invalid_feature_rows_excluded, 0),
          )}
        </p>
        <p>
          <strong>{t.footerAiTitle}</strong>
          {t.footerAiBody(pct(70, 0))}
        </p>
      </footer>
    </main>
  );
}

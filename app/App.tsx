import {useMemo, useState} from 'react';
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

type FeatureKey = 'koi_period' | 'koi_duration' | 'koi_depth' | 'koi_prad' | 'koi_model_snr';

interface FeatureMeta {
  key: FeatureKey;
  label: string;
  unit: string;
  shortLabel: string;
  hint: string;
  minLog: number;
  maxLog: number;
  stepLog: number;
  format: (v: number) => string;
}

const FEATURES: FeatureMeta[] = [
  {
    key: 'koi_prad',
    label: 'Estimated planet radius (koi_prad)',
    unit: 'R⊕',
    shortLabel: 'Radius',
    hint: 'Strongest negative signal: giant radii are often eclipsing stars.',
    minLog: Math.log10(0.4),
    maxLog: Math.log10(100),
    stepLog: 0.01,
    format: v => `${v.toFixed(2)} R⊕`,
  },
  {
    key: 'koi_model_snr',
    label: 'Signal-to-noise ratio (koi_model_snr)',
    unit: 'SNR',
    shortLabel: 'SNR',
    hint: 'Strongest positive signal: clearer repeating dips favor real planets.',
    minLog: Math.log10(5),
    maxLog: Math.log10(1000),
    stepLog: 0.01,
    format: v => `${v.toFixed(1)}`,
  },
  {
    key: 'koi_period',
    label: 'Orbital period (koi_period)',
    unit: 'days',
    shortLabel: 'Period',
    hint: 'Time between repeating brightness dips.',
    minLog: Math.log10(0.5),
    maxLog: Math.log10(500),
    stepLog: 0.01,
    format: v => `${v.toFixed(2)} d`,
  },
  {
    key: 'koi_duration',
    label: 'Transit duration (koi_duration)',
    unit: 'hours',
    shortLabel: 'Duration',
    hint: 'How long each brightness dip lasts.',
    minLog: Math.log10(0.3),
    maxLog: Math.log10(30),
    stepLog: 0.01,
    format: v => `${v.toFixed(2)} h`,
  },
  {
    key: 'koi_depth',
    label: 'Transit depth (koi_depth)',
    unit: 'ppm',
    shortLabel: 'Depth',
    hint: 'Fraction of starlight blocked (parts per million).',
    minLog: Math.log10(10),
    maxLog: Math.log10(200000),
    stepLog: 0.01,
    format: v => `${Math.round(v).toLocaleString()} ppm`,
  },
];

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
  const {data, standardization, models, presets, testPoints} = keplerData;
  const full = models.full_5feat;
  const simple = models.simple_2feat;
  const base = models.baseline;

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
    const contributions = FEATURES.map(meta => {
      const x = (logVals[meta.key] - std[meta.key].mean_log10) / std[meta.key].std_log10;
      const contrib = params[meta.key] * x;
      z += contrib;
      return {
        feature: meta.shortLabel,
        contribution: Number(contrib.toFixed(3)),
        valueText: meta.format(10 ** logVals[meta.key]),
      };
    });
    const prob = sigmoid(z);
    let decisionLabel = '“I don’t know” — Wait / Vet further';
    let decisionClass: 'confirm' | 'abstain' | 'discard' = 'abstain';
    if (prob >= highCut) {
      decisionLabel = 'Point Telescope (Confirmed candidate)';
      decisionClass = 'confirm';
    } else if (prob <= lowCut) {
      decisionLabel = 'Discard (Likely false positive)';
      decisionClass = 'discard';
    }
    return {z, prob, contributions, decisionLabel, decisionClass};
  }, [logVals, full, standardization, lowCut, highCut]);

  // Learned parameter chart data
  const paramChartData = useMemo(() => {
    const params = full.parameters as Record<FeatureKey, number>;
    return FEATURES.map(meta => ({
      name: meta.shortLabel,
      value: Number(params[meta.key].toFixed(2)),
    })).sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  }, [full]);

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
        zone: `Discard (n=${discardN})`,
        confirmedPct: discardN > 0 ? Number(((discardY / discardN) * 100).toFixed(1)) : 0,
        falsePosPct: discardN > 0 ? Number((((discardN - discardY) / discardN) * 100).toFixed(1)) : 0,
      },
      {
        zone: `I don't know (n=${abstainN})`,
        confirmedPct: abstainN > 0 ? Number(((abstainY / abstainN) * 100).toFixed(1)) : 0,
        falsePosPct: abstainN > 0 ? Number((((abstainN - abstainY) / abstainN) * 100).toFixed(1)) : 0,
      },
      {
        zone: `Point telescope (n=${confirmN})`,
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
  }, [testPoints, lowCut, highCut]);

  const handleLowChange = (val: number) => {
    const next = Math.min(val, Number((highCut - 0.05).toFixed(2)));
    setLowCut(Math.max(0.05, next));
  };

  const handleHighChange = (val: number) => {
    const next = Math.max(val, Number((lowCut + 0.05).toFixed(2)));
    setHighCut(Math.min(0.95, next));
  };

  return (
    <main className="app-shell">
      {/* HERO */}
      <header className="hero">
        <div className="badge">
          <FaCheckCircle aria-hidden="true" />
          PROBABILITY FOR AI &middot; KEPLER EXOPLANETS
        </div>
        <h1>
          Can Logistic Regression <span className="hero-accent">Hunt Exoplanets?</span>
        </h1>
        <p className="hero-sub">
          An interactive exploration of probability calibration on real NASA Kepler transit data.
          Move the sliders below to test individual exoplanet candidates and inspect how an
          &ldquo;I don&rsquo;t know&rdquo; rule saves telescope time.
        </p>
        <p className="author-line">
          <strong>Jefferson Alfredo Conza-Fajardo</strong> &middot; Probability for AI, Fall 2026
          &middot; Real data from NASA Exoplanet Archive (no simulated rows)
        </p>

        <div className="guess-banner">
          <strong>Pre-data guess (written before downloading NASA data):</strong> I was{' '}
          <strong>70% sure</strong> that a 5-feature logistic regression would clearly beat the
          majority baseline, that estimated planet radius (<code>koi_prad</code>) would be the
          strongest negative parameter, and that raw probabilities would be slightly overconfident
          at the extremes.
        </div>

        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-value">{data.clean_total.toLocaleString()}</div>
            <div className="kpi-label">
              Clean Kepler KOIs ({data.clean_unique_stars.toLocaleString()} stars)
            </div>
          </div>
          <div className="kpi-card">
            <div className="kpi-value">{(full.test_accuracy * 100).toFixed(1)}%</div>
            <div className="kpi-label">Locked Test Accuracy (+7.8 pp vs. baseline)</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-value green">{full.test_score.toFixed(3)}</div>
            <div className="kpi-label">Test Score (avg log₁₀ likelihood)</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-value amber">
              {(full.calibration.average_gap_weighted * 100).toFixed(1)}%
            </div>
            <div className="kpi-label">Calibration Average Gap (5-feature)</div>
          </div>
        </div>
      </header>

      {/* INTERACTIVE 1: LIVE EXOPLANET SIMULATOR */}
      <section className="panel" aria-labelledby="sim-heading">
        <h2 id="sim-heading">
          <FaSlidersH className="section-icon" aria-hidden="true" />
          1. Live Exoplanet Transit Simulator
        </h2>
        <p className="panel-intro">
          Load a real Kepler object from the <strong>locked test set</strong> or adjust any of the
          five physical parameters. The model converts each value with log₁₀, standardizes it using
          training-set statistics only, and computes{' '}
          <code>P(planet | x) = &sigma;(&theta;₀ + &Sigma; &theta;ⱼxⱼ)</code> right in your browser.
        </p>

        <div className="btn-row" role="group" aria-label="Real locked-test Kepler presets">
          {presets.map(p => {
            const isSelected = activePresetId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                className={`btn${isSelected ? ' active' : ''}`}
                aria-pressed={isSelected}
                onClick={() => selectPreset(p.id)}
              >
                {p.label} ({p.kepoi_name})
                <span className="preset-meta">{p.note}</span>
              </button>
            );
          })}
        </div>

        <div className="sim-grid">
          <div>
            {FEATURES.map(meta => {
              const physVal = 10 ** logVals[meta.key];
              return (
                <div className="slider-group" key={meta.key}>
                  <div className="slider-header">
                    <label htmlFor={`slider-${meta.key}`}>{meta.label}</label>
                    <span className="slider-val">{meta.format(physVal)}</span>
                  </div>
                  <input
                    id={`slider-${meta.key}`}
                    type="range"
                    min={meta.minLog}
                    max={meta.maxLog}
                    step={meta.stepLog}
                    value={logVals[meta.key]}
                    aria-valuetext={meta.format(physVal)}
                    onChange={e => {
                      const next = Number(e.target.value);
                      setActivePresetId('custom');
                      setLogVals(prev => ({...prev, [meta.key]: next}));
                    }}
                  />
                  <div className="slider-hint">{meta.hint}</div>
                </div>
              );
            })}
          </div>

          <div className="result-box">
            <div className="prob-header">
              <div>
                <div className="sr-note">Model probability of CONFIRMED planet</div>
                <div className="prob-big" aria-live="polite">
                  {(simResult.prob * 100).toFixed(1)}%
                </div>
              </div>
              <span className={`decision-pill ${simResult.decisionClass}`}>
                {simResult.decisionLabel}
              </span>
            </div>

            {activePreset ? (
              <p className="preset-actual">
                Real locked-test object: <strong>{activePreset.kepoi_name}</strong> (star{' '}
                <code>kepid {activePreset.kepid}</code>) &middot; True NASA label:{' '}
                <strong>{activePreset.actual}</strong>.
              </p>
            ) : (
              <p className="preset-actual">
                Custom parameters (log-odds sum <code>z = {simResult.z.toFixed(2)}</code>).
              </p>
            )}

            <h3>How each signal shifts the prediction (log-odds)</h3>
            <div
              className="chart-wrap"
              role="img"
              aria-label="Horizontal bar chart of each feature contribution to the log-odds score"
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={simResult.contributions}
                  layout="vertical"
                  margin={{top: 8, right: 24, bottom: 16, left: 24}}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis
                    type="number"
                    tick={{fill: '#cbd5e1', fontSize: 16}}
                    stroke="#64748b"
                  />
                  <YAxis
                    type="category"
                    dataKey="feature"
                    width={92}
                    tick={{fill: '#f8fafc', fontSize: 16}}
                    stroke="#64748b"
                  />
                  <ReferenceLine x={0} stroke="#94a3b8" strokeWidth={2} />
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
                          Contribution: {item.contribution >= 0 ? '+' : ''}
                          {item.contribution.toFixed(3)} log-odds
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="contribution" radius={[4, 4, 4, 4]}>
                    {simResult.contributions.map(entry => (
                      <Cell
                        key={entry.feature}
                        fill={entry.contribution >= 0 ? '#38bdf8' : '#f87171'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="chart-caption">
              Blue bars push toward <strong>CONFIRMED planet</strong>; red bars push toward{' '}
              <strong>FALSE POSITIVE</strong>. Intercept (&theta;₀) = {full.intercept.toFixed(2)}.
            </p>
          </div>
        </div>
      </section>

      {/* INTERACTIVE 2: MODEL COMPARISON & LEARNED PARAMETERS */}
      <section className="panel" aria-labelledby="model-heading">
        <h2 id="model-heading">
          <FaChartBar className="section-icon" aria-hidden="true" />
          2. Locked Test Set Comparison &amp; Learned Parameters
        </h2>
        <p className="panel-intro">
          Because multi-planet systems share the same star, all{' '}
          {data.clean_total.toLocaleString()} KOIs were split <strong>80% / 20% by host star</strong>{' '}
          (<code>kepid</code>, seed {data.seed}): {data.train_rows.toLocaleString()} KOIs (
          {data.train_stars.toLocaleString()} stars) for training and{' '}
          <strong>{data.test_rows.toLocaleString()} KOIs</strong> ({data.test_stars.toLocaleString()}{' '}
          stars) locked away and opened once at the end.
        </p>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Model</th>
                <th>Features</th>
                <th className="num">Test Score (log₁₀)</th>
                <th className="num">Test Accuracy (0.50)</th>
                <th className="num">Average Gap</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Baseline (majority)</td>
                <td>0 (intercept only)</td>
                <td className="num">{base.test_score.toFixed(3)}</td>
                <td className="num">{(base.test_accuracy * 100).toFixed(1)}%</td>
                <td className="num">&mdash;</td>
              </tr>
              <tr>
                <td>Simple logistic</td>
                <td>2 (radius, SNR)</td>
                <td className="num">{simple.test_score.toFixed(3)}</td>
                <td className="num">{(simple.test_accuracy * 100).toFixed(1)}%</td>
                <td className="num">
                  {(simple.calibration.average_gap_weighted * 100).toFixed(1)}%
                </td>
              </tr>
              <tr className="highlight-row">
                <td>Full logistic (5-feature)</td>
                <td>5 (all physical signals)</td>
                <td className="num">{full.test_score.toFixed(3)}</td>
                <td className="num">{(full.test_accuracy * 100).toFixed(1)}%</td>
                <td className="num">
                  {(full.calibration.average_gap_weighted * 100).toFixed(1)}%
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <h3>Standardized parameters (5-feature model, per +1 SD of log₁₀ feature)</h3>
        <div
          className="chart-wrap"
          role="img"
          aria-label="Bar chart of the 5 learned standardized logistic regression parameters"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={paramChartData}
              layout="vertical"
              margin={{top: 8, right: 32, bottom: 16, left: 24}}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis
                type="number"
                domain={[-3.2, 2.5]}
                tick={{fill: '#cbd5e1', fontSize: 16}}
                stroke="#64748b"
              />
              <YAxis
                type="category"
                dataKey="name"
                width={96}
                tick={{fill: '#f8fafc', fontSize: 16}}
                stroke="#64748b"
              />
              <ReferenceLine x={0} stroke="#94a3b8" strokeWidth={2} />
              <Tooltip
                content={({active, payload}) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const item = payload[0].payload as {name: string; value: number};
                  return (
                    <div className="tooltip-box">
                      <strong>{item.name}</strong>: {item.value >= 0 ? '+' : ''}
                      {item.value.toFixed(2)}
                    </div>
                  );
                }}
              />
              <Bar dataKey="value" radius={[4, 4, 4, 4]}>
                {paramChartData.map(entry => (
                  <Cell key={entry.name} fill={entry.value >= 0 ? '#38bdf8' : '#f87171'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="chart-caption">
          95% bootstrap uncertainty (1,000 resamples of the locked test set): accuracy{' '}
          <strong>
            {(full.test_accuracy_ci95[0] * 100).toFixed(1)}%–
            {(full.test_accuracy_ci95[1] * 100).toFixed(1)}%
          </strong>
          , score{' '}
          <strong>
            {full.test_score_ci95[0].toFixed(3)} to {full.test_score_ci95[1].toFixed(3)}
          </strong>
          , average gap{' '}
          <strong>
            {(full.avg_gap_ci95[0] * 100).toFixed(1)}%–{(full.avg_gap_ci95[1] * 100).toFixed(1)}%
          </strong>
          .
        </p>
      </section>

      {/* INTERACTIVE 3: CALIBRATION CURVE EXPLORER */}
      <section className="panel" aria-labelledby="cal-heading">
        <h2 id="cal-heading">
          <FaBalanceScale className="section-icon" aria-hidden="true" />
          3. Calibration Explorer: Is 80% Really 80%?
        </h2>
        <p className="panel-intro">
          A well-calibrated model hugs the dashed diagonal: when it predicts 60%, roughly 60% of
          those objects should actually be planets. Hover over any point to see the exact bin count
          and whether the model is calibrated, overconfident, or underconfident.
        </p>

        <div className="btn-row" role="group" aria-label="Calibration model selector">
          <button
            type="button"
            className={`btn${calMode === 'full' ? ' active' : ''}`}
            aria-pressed={calMode === 'full'}
            onClick={() => setCalMode('full')}
          >
            Full 5-Feature (avg gap 2.6%)
          </button>
          <button
            type="button"
            className={`btn${calMode === 'simple' ? ' active' : ''}`}
            aria-pressed={calMode === 'simple'}
            onClick={() => setCalMode('simple')}
          >
            Simple 2-Feature (avg gap 14.5%)
          </button>
          <button
            type="button"
            className={`btn${calMode === 'both' ? ' active' : ''}`}
            aria-pressed={calMode === 'both'}
            onClick={() => setCalMode('both')}
          >
            Compare Both
          </button>
        </div>

        <div
          className="chart-wrap tall"
          role="img"
          aria-label="Calibration curve comparing predicted probability to observed confirmed planet percentage"
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={calibrationSeries} margin={{top: 12, right: 24, bottom: 32, left: 16}}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis
                dataKey="predPct"
                type="number"
                domain={[0, 100]}
                tickFormatter={v => `${v}%`}
                tick={{fill: '#cbd5e1', fontSize: 16}}
                stroke="#64748b"
                label={{
                  value: 'Predicted P(CONFIRMED)',
                  position: 'insideBottom',
                  offset: -20,
                  fill: '#cbd5e1',
                  fontSize: 16,
                }}
              />
              <YAxis
                type="number"
                domain={[0, 100]}
                tickFormatter={v => `${v}%`}
                tick={{fill: '#cbd5e1', fontSize: 16}}
                stroke="#64748b"
                label={{
                  value: 'Actual %',
                  angle: -90,
                  position: 'insideLeft',
                  fill: '#cbd5e1',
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
                      <strong>Bin {pt.bin}</strong>
                      {(calMode === 'full' || calMode === 'both') && pt.fullCount > 0 && (
                        <div>
                          5-feature: pred {pt.fullPred}% vs actual {pt.fullObs}% (n={pt.fullCount}){' '}
                          &mdash;{' '}
                          <span className={`status-tag ${pt.fullStatus}`}>{pt.fullStatus}</span>
                        </div>
                      )}
                      {(calMode === 'simple' || calMode === 'both') && pt.simpleCount > 0 && (
                        <div>
                          2-feature: pred {pt.simplePred}% vs actual {pt.simpleObs}% (n=
                          {pt.simpleCount}) &mdash;{' '}
                          <span className={`status-tag ${pt.simpleStatus}`}>{pt.simpleStatus}</span>
                        </div>
                      )}
                    </div>
                  );
                }}
              />
              <Line
                name="Perfect calibration"
                type="linear"
                dataKey="diagonal"
                stroke="#94a3b8"
                strokeWidth={2}
                strokeDasharray="6 6"
                dot={false}
                isAnimationActive={false}
              />
              {(calMode === 'full' || calMode === 'both') && (
                <Line
                  name="Full 5-feature"
                  type="monotone"
                  dataKey="fullObs"
                  stroke="#38bdf8"
                  strokeWidth={3.5}
                  dot={{r: 6, fill: '#34d399', stroke: '#f8fafc', strokeWidth: 1.5}}
                  connectNulls={false}
                />
              )}
              {(calMode === 'simple' || calMode === 'both') && (
                <Line
                  name="Simple 2-feature"
                  type="monotone"
                  dataKey="simpleObs"
                  stroke="#fbbf24"
                  strokeWidth={3}
                  dot={{r: 5, fill: '#fbbf24', stroke: '#070d1f', strokeWidth: 1}}
                  connectNulls={false}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
        <p className="chart-caption">
          Notice how the 5-feature model tracks the diagonal closely overall (weighted{' '}
          <strong>average gap = 2.6%</strong>, unweighted 4.2%), while bins from 60% upward sit
          below the line (<strong>overconfident</strong>). Note: the 90–100% bin holds only 9
          locked-test objects.
        </p>
      </section>

      {/* INTERACTIVE 4: LIVE "I DON'T KNOW" TELESCOPE POLICY */}
      <section className="panel" aria-labelledby="policy-heading">
        <h2 id="policy-heading">
          <FaInfoCircle className="section-icon" aria-hidden="true" />
          4. Live &ldquo;I Don&rsquo;t Know&rdquo; Telescope Policy
        </h2>
        <p className="panel-intro">
          Slide the two probability thresholds below to recompute the exact outcomes across all{' '}
          <strong>{policyStats.total.toLocaleString()} real locked-test KOIs</strong> in real time.
        </p>

        <div className="sim-grid">
          <div>
            <div className="slider-group">
              <div className="slider-header">
                <label htmlFor="low-cut">Discard threshold (P &le; low)</label>
                <span className="slider-val">{(lowCut * 100).toFixed(0)}%</span>
              </div>
              <input
                id="low-cut"
                type="range"
                min={0.05}
                max={0.45}
                step={0.05}
                value={lowCut}
                aria-valuetext={`${(lowCut * 100).toFixed(0)}%`}
                onChange={e => handleLowChange(Number(e.target.value))}
              />
            </div>

            <div className="slider-group">
              <div className="slider-header">
                <label htmlFor="high-cut">Point telescope threshold (P &ge; high)</label>
                <span className="slider-val">{(highCut * 100).toFixed(0)}%</span>
              </div>
              <input
                id="high-cut"
                type="range"
                min={0.55}
                max={0.95}
                step={0.05}
                value={highCut}
                aria-valuetext={`${(highCut * 100).toFixed(0)}%`}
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
              Reset to default (20% / 80%)
            </button>

            <div className="policy-kpis">
              <div className="policy-stat">
                <div className="policy-stat-val green">
                  {policyStats.wastedRate === null
                    ? '—'
                    : `${policyStats.wastedRate.toFixed(1)}%`}
                </div>
                <div className="policy-stat-label">
                  Wasted checks (vs. {policyStats.naiveWasted.toFixed(1)}% at 50%)
                </div>
              </div>
              <div className="policy-stat">
                <div className="policy-stat-val red">
                  {policyStats.missedRate === null
                    ? '—'
                    : `${policyStats.missedRate.toFixed(1)}%`}
                </div>
                <div className="policy-stat-label">True planets in Discard zone</div>
              </div>
              <div className="policy-stat">
                <div className="policy-stat-val">
                  {policyStats.decidedAcc === null
                    ? '—'
                    : `${policyStats.decidedAcc.toFixed(1)}%`}
                </div>
                <div className="policy-stat-label">
                  Accuracy on {policyStats.decidedN} decided KOIs
                </div>
              </div>
              <div className="policy-stat">
                <div className="policy-stat-val amber">
                  {policyStats.abstainShare.toFixed(1)}%
                </div>
                <div className="policy-stat-label">
                  Stay in &ldquo;I don&rsquo;t know&rdquo; ({policyStats.abstainN})
                </div>
              </div>
            </div>
          </div>

          <div>
            <div
              className="chart-wrap"
              role="img"
              aria-label="Stacked bar chart showing confirmed planets and false positives within each decision zone"
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={policyStats.chart} margin={{top: 12, right: 20, bottom: 20, left: 10}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis
                    dataKey="zone"
                    tick={{fill: '#f8fafc', fontSize: 16}}
                    stroke="#64748b"
                  />
                  <YAxis
                    domain={[0, 100]}
                    tickFormatter={v => `${v}%`}
                    tick={{fill: '#cbd5e1', fontSize: 16}}
                    stroke="#64748b"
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
                              {item.name}: {item.value}%
                            </div>
                          ))}
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="confirmedPct"
                    name="Confirmed planets (%)"
                    stackId="a"
                    fill="#38bdf8"
                    stroke="#0f172a"
                    strokeWidth={3}
                  />
                  <Bar
                    dataKey="falsePosPct"
                    name="False positives (%)"
                    stackId="a"
                    fill="#64748b"
                    stroke="#0f172a"
                    strokeWidth={3}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="chart-caption">
              At the default 20% / 80% rule, the discard zone is 96.3% false positives and wasted
              follow-up checks fall from 40.3% to 24.5%.
            </p>
          </div>
        </div>
      </section>

      {/* HONEST EVALUATION */}
      <section className="panel" aria-labelledby="eval-heading">
        <h2 id="eval-heading">How Sure Are You? (And What Didn&rsquo;t Work)</h2>
        <div className="two-col">
          <div className="sub-card">
            <h3>Checking my 70% pre-data guess</h3>
            <ul>
              <li>
                <strong>Held up:</strong> The 5-feature model clearly beat the baseline (+7.8 pp
                accuracy, +0.067 log₁₀ score).
              </li>
              <li>
                <strong>Held up:</strong> Estimated planet radius (<code>koi_prad</code>,{' '}
                {full.parameters.koi_prad.toFixed(2)}) was indeed the strongest physical parameter.
              </li>
              <li>
                <strong>Only partly held up:</strong> Predictions were overconfident at the{' '}
                <em>high end</em> (60–100%), but the low end (0–10%) was calibrated (2.5% predicted
                vs. 2.7% actual).
              </li>
            </ul>
          </div>
          <div className="sub-card">
            <h3>What didn&rsquo;t work</h3>
            <ul>
              <li>
                <strong>Simple 2-feature model failed accuracy:</strong> Radius + SNR improved
                log₁₀ score ({simple.test_score.toFixed(3)} vs. {base.test_score.toFixed(3)}), yet{' '}
                <em>lost</em> accuracy at 0.50 (62.7% vs. 64.0%) with a 14.5% average gap.
              </li>
              <li>
                <strong>Most objects remain uncertain:</strong> At 20% / 80%, 65.3% stay in
                &ldquo;I don&rsquo;t know&rdquo; because summary numbers alone cannot replace
                light-curve shape checks or vetting flags.
              </li>
              <li>
                <strong>Small top bin:</strong> Only 9 locked-test objects fell in 90–100%, so
                confidence there is wide.
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* CITATION & AI DISCLOSURE */}
      <footer className="footer-card">
        <p>
          <strong>Data:</strong> NASA Exoplanet Archive, Kepler Cumulative KOI Table (
          <a
            href="https://exoplanetarchive.ipac.caltech.edu/"
            target="_blank"
            rel="noreferrer"
          >
            exoplanetarchive.ipac.caltech.edu
          </a>
          ; operated by Caltech/IPAC under contract with NASA; public-domain NASA data, acknowledged
          as the archive asks; accessed Dec 22, 2026). All 9,564
          raw rows cleaned to 7,327 labeled KOIs (excluding 1,977 CANDIDATE rows, 260 invalid
          rows, and all disposition-leakage columns).
        </p>
        <p>
          <strong>AI use:</strong> Jefferson Conza chose the research question, pre-data prediction
          (70% sure), the comparison of a baseline, a 2-feature and a 5-feature model, and the
          star-grouped locked test split, and reviewed the outputs. Antigravity CLI downloaded the
          public NASA CSV, wrote the Python/NumPy analysis and this React + Recharts app, and
          drafted prose from the verified results. Claude Code (Anthropic) checked the numbers,
          wording and accessibility rules against the analysis results.
        </p>
      </footer>
    </main>
  );
}

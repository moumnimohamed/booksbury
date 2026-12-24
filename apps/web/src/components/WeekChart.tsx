import type { RemoteDailyStats } from '@booksbury/shared';
import type { CardProgress } from '../../../mobile/src/utils/learning';
import { dayKey } from '../../../mobile/src/utils/rewards';
import { buildBuckets, fillTrend } from '../../../mobile/src/utils/statsSeries';

type Props = { rows: RemoteDailyStats[]; progress: Record<string, CardProgress>; language: string; error: string };

/** The same seven-day totals and trend used by the mobile Home chart. */
export function WeekChart({ rows, progress, language, error }: Props) {
  const today = dayKey(Date.now());
  const buckets = buildBuckets(rows, 'week', today, language);
  const toRememberNow = Object.values(progress).filter((card) => card.status === 'learning' || card.status === 'to_review').length;
  const trend = fillTrend(buckets.map((item) => item.toRemember), toRememberNow);
  trend[trend.length - 1] = toRememberNow;
  const barMax = Math.max(3, ...buckets.map((item) => item.becameKnown));
  const lineMax = Math.max(3, ...trend);
  const points = trend.map((value, index) => `${55 + index * 95},${160 - (value / lineMax) * 120}`).join(' ');
  const knownTotal = buckets.reduce((sum, item) => sum + item.becameKnown, 0);

  return <section className="week-chart" aria-label="This week's learning progress">
    <div className="week-chart-heading"><h2>This week</h2><span>{knownTotal} new known · {toRememberNow} to remember</span></div>
    {error ? <p role="alert">{error}</p> : rows.length === 0 ? <p className="muted">Study cards to see your weekly progress.</p> : <>
      <svg viewBox="0 0 680 190" role="img" aria-label={`This week: ${knownTotal} new words known and ${toRememberNow} still to remember`} preserveAspectRatio="xMidYMid meet">
        {[40, 100, 160].map((y) => <line key={y} x1="15" x2="665" y1={y} y2={y} className="chart-grid-line" />)}
        {buckets.map((item, index) => <g key={item.start}>
          <rect x={35 + index * 95} y={160 - (item.becameKnown / barMax) * 120} width="40" height={(item.becameKnown / barMax) * 120} rx="5" className="chart-bar" />
          <text x={55 + index * 95} y="181" textAnchor="middle">{item.label}</text>
        </g>)}
        <polyline points={points} className="chart-trend" />
        {trend.map((value, index) => <circle key={index} cx={55 + index * 95} cy={160 - (value / lineMax) * 120} r="4" className="chart-dot" />)}
      </svg>
      <div className="chart-legend"><span><i className="chart-key-bar" /> New words known</span><span><i className="chart-key-line" /> Still to remember</span></div>
    </>}
  </section>;
}

import { useState } from 'react';
import { DOMAIN_LABELS, type DomainProgress, type WeekProgress } from '@ppdk/shared-contracts';

const activities = (count: number) => `${count} ${count === 1 ? 'activity' : 'activities'}`;
const weekLabel = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-MY', { day: 'numeric', month: 'short' });

export function DomainChart({ rows }: { rows: DomainProgress[] }) {
  const [active, setActive] = useState<string>();
  return (
    <>
      {rows.map((row) => (
        <div
          key={row.domain}
          className="bar-row"
          role="img"
          tabIndex={0}
          aria-label={`${DOMAIN_LABELS[row.domain]}: ${row.accuracy === null ? 'not played yet' : `${row.accuracy}%, ${activities(row.activities)}`}`}
          onPointerEnter={() => setActive(row.domain)}
          onPointerLeave={() => setActive(undefined)}
          onFocus={() => setActive(row.domain)}
          onBlur={() => setActive(undefined)}
        >
          <span>{DOMAIN_LABELS[row.domain]}</span>
          <span className="bar-track">
            <span className="bar-fill" style={{ display: 'block', width: `${row.accuracy ?? 0}%` }} />
          </span>
          <span className="bar-value">{row.accuracy === null ? '–' : `${row.accuracy}%`}</span>
          {active === row.domain && (
            <span className="tooltip" style={{ left: '55%', top: 4 }}>
              {row.accuracy === null ? 'Not played yet' : `${row.accuracy}% over ${activities(row.activities)}`}
            </span>
          )}
        </div>
      ))}
      <DataTable headings={['Area', 'Activities', 'Right first time']} rows={rows.map((row) => [DOMAIN_LABELS[row.domain], row.activities, percent(row.accuracy)])} />
    </>
  );
}

const WIDTH = 460;
const HEIGHT = 220;
const EDGE = { left: 44, right: 26, top: 18, bottom: 30 };

export function WeekChart({ rows }: { rows: WeekProgress[] }) {
  const [active, setActive] = useState<number>();
  if (rows.length === 0) return <p>Results appear here after the first activity.</p>;
  const plotWidth = WIDTH - EDGE.left - EDGE.right;
  const plotHeight = HEIGHT - EDGE.top - EDGE.bottom;
  const x = (index: number) => EDGE.left + (rows.length === 1 ? plotWidth / 2 : (index / (rows.length - 1)) * plotWidth);
  const y = (value: number) => EDGE.top + plotHeight * (1 - value / 100);
  const labelEvery = Math.ceil(rows.length / 7);
  const current = active === undefined ? undefined : rows[active];
  const last = rows.length - 1;

  return (
    <>
      <div className="week-chart">
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`Right first time went from ${rows[0]!.accuracy}% to ${rows[last]!.accuracy}% over ${rows.length} weeks`}>
          {[0, 50, 100].map((tick) => (
            <g key={tick}>
              <line className="grid" x1={EDGE.left} x2={WIDTH - EDGE.right} y1={y(tick)} y2={y(tick)} />
              <text x={EDGE.left - 8} y={y(tick) + 4} textAnchor="end">
                {tick}%
              </text>
            </g>
          ))}
          {active !== undefined && <line className="crosshair" x1={x(active)} x2={x(active)} y1={EDGE.top} y2={HEIGHT - EDGE.bottom} />}
          <polyline className="line" points={rows.map((row, index) => `${x(index)},${y(row.accuracy)}`).join(' ')} />
          {rows.map((row, index) => (
            <g key={row.weekStart} onPointerEnter={() => setActive(index)} onPointerLeave={() => setActive(undefined)}>
              <circle className="dot" cx={x(index)} cy={y(row.accuracy)} r={index === active ? 7 : 5} />
              {index % labelEvery === 0 && (
                <text x={x(index)} y={HEIGHT - 8} textAnchor="middle">
                  {weekLabel(row.weekStart)}
                </text>
              )}
              {index === last && active === undefined && (
                <text className="value-label" x={x(index)} y={y(row.accuracy) - 12} textAnchor="middle">
                  {row.accuracy}%
                </text>
              )}
              <rect x={x(index) - plotWidth / rows.length / 2} y={0} width={plotWidth / rows.length} height={HEIGHT} fill="transparent" />
            </g>
          ))}
        </svg>
        {current && (
          <span className="tooltip" style={{ left: `${(x(active!) / WIDTH) * 100}%`, top: `${(y(current.accuracy) / HEIGHT) * 100 - 6}%` }}>
            Week of {weekLabel(current.weekStart)}
            <br />
            {current.accuracy}% over {activities(current.activities)}
          </span>
        )}
      </div>
      <DataTable headings={['Week of', 'Activities', 'Right first time']} rows={rows.map((row) => [weekLabel(row.weekStart), row.activities, percent(row.accuracy)])} />
    </>
  );
}

const percent = (value: number | null) => (value === null ? 'Not played' : `${value}%`);

function DataTable({ headings, rows }: { headings: string[]; rows: (string | number)[][] }) {
  return (
    <details>
      <summary>Show as a table</summary>
      <table>
        <thead>
          <tr>
            {headings.map((heading, index) => (
              <th key={heading} className={index > 0 ? 'number' : ''}>
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]}>
              {row.map((cell, index) => (
                <td key={headings[index]} className={index > 0 ? 'number' : ''}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

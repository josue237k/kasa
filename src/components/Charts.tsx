'use client';

import React, { useState } from 'react';
import { formatCompact, formatXAF } from '@/lib/accounting';

export interface BarMonthPoint {
  key: string;
  label: string;
  income: number;
  expenses: number;
}

export function SixMonthBarChart({
  data,
  incomeLabel,
  expenseLabel
}: {
  data: BarMonthPoint[];
  incomeLabel: string;
  expenseLabel: string;
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const w = 520;
  const h = 210;
  const padL = 44;
  const padR = 12;
  const padT = 16;
  const padB = 28;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const maxVal = Math.max(1000, ...data.flatMap((d) => [d.income, d.expenses]));
  const niceMax = Math.ceil(maxVal / 1000) * 1000;
  const step = plotW / Math.max(1, data.length);
  const barW = Math.min(20, step * 0.28);

  const ticks = [0, 0.5, 1];
  const focused = activeIdx !== null ? data[activeIdx] : null;

  return (
    <div className="chart-wrap">
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width="100%"
        role="img"
        aria-label={`${incomeLabel} / ${expenseLabel}`}
        style={{ display: 'block', maxHeight: 230 }}
      >
        {ticks.map((t) => {
          const y = padT + plotH * (1 - t);
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="var(--border)" strokeWidth="1" />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="var(--muted)"
              >
                {formatCompact(niceMax * t)}
              </text>
            </g>
          );
        })}

        {data.map((pt, i) => {
          const cx = padL + i * step + step / 2;
          const incH = Math.max(pt.income > 0 ? 2 : 0, (pt.income / niceMax) * plotH);
          const expH = Math.max(pt.expenses > 0 ? 2 : 0, (pt.expenses / niceMax) * plotH);
          const isActive = activeIdx === i;
          return (
            <g
              key={pt.key}
              tabIndex={0}
              onMouseEnter={() => setActiveIdx(i)}
              onMouseLeave={() => setActiveIdx(null)}
              onFocus={() => setActiveIdx(i)}
              onBlur={() => setActiveIdx(null)}
              style={{ cursor: 'pointer', outline: 'none' }}
              aria-label={`${pt.label}: ${incomeLabel} ${formatXAF(pt.income)}, ${expenseLabel} ${formatXAF(pt.expenses)}`}
            >
              <rect
                x={padL + i * step + 2}
                y={padT}
                width={step - 4}
                height={plotH}
                fill={isActive ? 'var(--subtle)' : 'transparent'}
                rx="4"
              />
              <rect
                x={cx - barW - 2}
                y={padT + plotH - incH}
                width={barW}
                height={incH}
                rx="3"
                fill="var(--income)"
              />
              <rect
                x={cx + 2}
                y={padT + plotH - expH}
                width={barW}
                height={expH}
                rx="3"
                fill="var(--brand)"
              />
              <text
                x={cx}
                y={h - 8}
                textAnchor="middle"
                fontSize="11"
                fill={isActive ? 'var(--ink)' : 'var(--muted)'}
                fontWeight={isActive ? '600' : '400'}
              >
                {pt.label}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="row-between" style={{ marginTop: 10, flexWrap: 'wrap', gap: 8 }}>
        <div className="chart-legend" style={{ marginTop: 0 }}>
          <span className="legend-item">
            <span className="color-mark" style={{ background: 'var(--income)' }} />
            {incomeLabel}
          </span>
          <span className="legend-item">
            <span className="color-mark" style={{ background: 'var(--brand)' }} />
            {expenseLabel}
          </span>
        </div>
        {focused && (
          <div className="small tabular muted">
            <strong>{focused.label}:</strong> +{formatCompact(focused.income)} / -{formatCompact(focused.expenses)} FCFA
          </div>
        )}
      </div>
    </div>
  );
}

export interface DonutSlice {
  id: string;
  label: string;
  amount: number;
  color: string;
}

export function CategoryDonutChart({ slices, emptyLabel }: { slices: DonutSlice[]; emptyLabel: string }) {
  const total = slices.reduce((s, item) => s + item.amount, 0);
  if (total <= 0) {
    return <p className="muted small" style={{ margin: 0 }}>{emptyLabel}</p>;
  }

  const radius = 58;
  const stroke = 20;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="donut-wrap">
      <svg viewBox="0 0 160 160" width="160" height="160" role="img" aria-label={formatXAF(total)}>
        <circle
          cx="80"
          cy="80"
          r={radius}
          fill="none"
          stroke="var(--subtle)"
          strokeWidth={stroke}
        />
        {slices.map((s) => {
          const frac = s.amount / total;
          const dash = Math.max(0, frac * circumference);
          const curOffset = offset;
          offset += dash;
          return (
            <circle
              key={s.id}
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke={s.color}
              strokeWidth={stroke}
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={-curOffset}
              transform="rotate(-90 80 80)"
            />
          );
        })}
        <text x="80" y="76" textAnchor="middle" fontSize="11" fill="var(--muted)">
          Total
        </text>
        <text x="80" y="95" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--ink)">
          {formatCompact(total)}
        </text>
      </svg>

      <div className="donut-list">
        {slices.slice(0, 8).map((s) => {
          const pct = Math.round((s.amount / total) * 100);
          return (
            <div key={s.id} className="donut-row">
              <span className="legend-item" style={{ minWidth: 0, overflow: 'hidden' }}>
                <span className="color-mark" style={{ background: s.color }} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.label}</span>
              </span>
              <span className="tabular muted" style={{ flexShrink: 0 }}>
                {formatXAF(s.amount)} ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

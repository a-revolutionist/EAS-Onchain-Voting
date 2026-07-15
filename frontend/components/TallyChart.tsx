'use client';

import Link from 'next/link';
import type { TallyResult } from '@/lib/queries';
import { Button } from './ui';

/** 후보별 득표 막대 (CSS만, 차트 라이브러리 금지). */
export function TallyChart({
  data,
  onRefresh,
  refreshing,
}: {
  data: TallyResult;
  onRefresh: () => void;
  refreshing?: boolean;
}) {
  const total = Number(data.total);

  if (total === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-line bg-surface px-4 py-10 text-center">
        <p className="text-sm text-ink-secondary">아직 투표가 없습니다.</p>
        <Link href="/">
          <Button variant="primary">투표하러 가기</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-4">
        {data.rows.map((row) => {
          const count = Number(row.count);
          const pct = total > 0 ? Math.round((count / total) * 100) : 0;
          return (
            <li key={row.value} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-medium text-ink">
                  <span className="text-ink-muted">#{row.value}</span> {row.label}
                </span>
                <span className="text-ink-secondary">
                  {count}표 <span className="text-ink-muted">({pct}%)</span>
                </span>
              </div>
              <div
                className="h-3 w-full overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${row.label} ${count}표, ${pct}퍼센트`}
              >
                <div
                  className="h-full rounded-full bg-accent transition-[width] duration-500"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>

      <div className="flex items-center justify-between border-t border-line pt-4">
        <span className="text-sm font-semibold text-ink">총 {total}표</span>
        <Button variant="secondary" onClick={onRefresh} loading={refreshing} loadingText="갱신 중...">
          새로고침
        </Button>
      </div>
    </div>
  );
}

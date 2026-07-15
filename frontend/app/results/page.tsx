'use client';

import { ELECTION_ID } from '@/lib/contracts';
import { useTally } from '@/lib/queries';
import { TallyChart } from '@/components/TallyChart';
import { Button, Card } from '@/components/ui';

export default function ResultsPage() {
  const { data, isLoading, isError, refetch, isFetching } = useTally();

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold text-ink sm:text-3xl">실시간 집계</h1>
        <p className="text-sm text-ink-secondary">
          VotingResolver.tally 를 직접 읽습니다. 지갑 없이도 열립니다. (Sepolia)
        </p>
        <p className="text-xs text-ink-muted">
          선거 ID:{' '}
          <span className="font-mono font-medium text-accent">{ELECTION_ID}</span>
        </p>
      </section>

      <Card>
        {isLoading ? (
          <ul aria-busy className="flex flex-col gap-4">
            <span className="sr-only">집계를 불러오는 중...</span>
            {[0, 1].map((i) => (
              <li key={i} className="flex flex-col gap-1.5">
                <div className="h-4 w-32 animate-pulse rounded bg-muted" />
                <div className="h-3 w-full animate-pulse rounded-full bg-muted" />
              </li>
            ))}
          </ul>
        ) : isError || !data ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-danger">
              ⚠ 집계를 불러오지 못했습니다. 네트워크 또는 RPC 상태를 확인하세요.
            </p>
            <div>
              <Button variant="secondary" onClick={() => refetch()}>
                다시 시도
              </Button>
            </div>
          </div>
        ) : (
          <TallyChart data={data} onRefresh={() => refetch()} refreshing={isFetching} />
        )}
      </Card>
    </div>
  );
}

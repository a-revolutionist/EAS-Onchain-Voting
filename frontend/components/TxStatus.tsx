'use client';

import { easscanAttestation } from '@/lib/contracts';
import { shorten } from '@/lib/format';
import type { TxState } from '@/lib/attest';
import { Alert, Button, CopyButton, Mono } from './ui';

/** 쓰기 상태 4단계 표시. Idle 이면 아무것도 그리지 않는다. */
export function TxStatus({
  state,
  onRetry,
  onReset,
  extraActions,
  successTitle = '투표가 완료되었습니다',
  confirmNote = '가스만 청구됩니다 — 투표는 무료',
  uidLabel = '발급된 attestation UID',
}: {
  state: TxState;
  onRetry?: () => void;
  onReset?: () => void;
  extraActions?: React.ReactNode;
  successTitle?: string;
  confirmNote?: string;
  uidLabel?: string;
}) {
  const { phase } = state;
  if (phase === 'idle') return null;

  if (phase === 'simulating') {
    return (
      <Alert tone="accent" role="status">
        트랜잭션을 시뮬레이션하는 중입니다... (지갑 팝업 전에 실패 사유를 먼저 확인합니다)
      </Alert>
    );
  }

  if (phase === 'confirming') {
    return (
      <Alert tone="accent" role="status">
        🔑 지갑에서 트랜잭션을 확인하세요. ({confirmNote})
      </Alert>
    );
  }

  if (phase === 'pending') {
    return (
      <Alert tone="accent" role="status">
        ⏳ 트랜잭션 처리 중...{' '}
        {state.txHash && <Mono>{shorten(state.txHash, 10, 8)}</Mono>}
      </Alert>
    );
  }

  if (phase === 'success') {
    return (
      <div
        role="status"
        className="flex flex-col gap-3 rounded-lg border border-success/40 bg-success/5 px-4 py-4"
      >
        <div className="flex items-center gap-2 font-semibold text-success">
          <span aria-hidden>✓</span> {successTitle}
        </div>
        {state.uid ? (
          <div className="flex flex-col gap-2">
            <span className="text-xs text-ink-secondary">{uidLabel}</span>
            <div className="flex flex-wrap items-center gap-2">
              <Mono>{state.uid}</Mono>
              <CopyButton value={state.uid} label="UID 복사" />
              <a
                href={easscanAttestation(state.uid)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-medium text-accent hover:text-accent-hover"
              >
                EASSCAN에서 보기 ↗
              </a>
            </div>
          </div>
        ) : (
          <p className="text-xs text-ink-secondary">
            UID 를 로그에서 찾지 못했습니다. EASSCAN 에서 확인하세요.
          </p>
        )}
        {extraActions && <div className="flex flex-wrap gap-2 pt-1">{extraActions}</div>}
      </div>
    );
  }

  // error
  return (
    <div className="flex flex-col gap-3">
      <Alert tone="danger" role="alert">
        {state.error ?? '트랜잭션이 실패했습니다.'}
      </Alert>
      {(onRetry || onReset) && (
        <div className="flex gap-2">
          {onRetry && (
            <Button variant="secondary" onClick={onRetry}>
              다시 시도
            </Button>
          )}
          {onReset && (
            <Button variant="ghost" onClick={onReset}>
              닫기
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

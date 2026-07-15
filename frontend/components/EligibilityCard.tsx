'use client';

import { easscanAddress, easscanAttestation } from '@/lib/contracts';
import { formatTime, shorten } from '@/lib/format';
import { useEligibility } from '@/lib/queries';
import { Badge, Button, Card, CopyButton, Mono } from './ui';

/** 내 자격 증명 상태 — Loading / 있음 / 없음 / 취소됨. */
export function EligibilityCard({ address }: { address: `0x${string}` }) {
  const { data, isLoading, isError, refetch, isFetching } = useEligibility(address);

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-base font-semibold text-ink">내 자격 증명</h2>
        <Button variant="ghost" onClick={() => refetch()} loading={isFetching}>
          새로고침
        </Button>
      </div>

      {isLoading ? (
        <div aria-busy className="flex flex-col gap-2">
          <span className="sr-only">자격 증명을 확인하는 중...</span>
          <div className="h-5 w-40 animate-pulse rounded bg-muted" />
          <div className="h-4 w-64 animate-pulse rounded bg-muted" />
        </div>
      ) : isError ? (
        <div className="flex flex-col gap-2 text-sm">
          <span className="text-danger">
            ⚠ 자격 증명 조회에 실패했습니다. (EASSCAN 또는 RPC 상태를 확인하세요)
          </span>
          <div>
            <Button variant="secondary" onClick={() => refetch()}>
              다시 시도
            </Button>
          </div>
        </div>
      ) : data?.status === 'valid' && data.attestation ? (
        <div className="flex flex-col gap-3">
          <Badge tone="success">● 투표 자격 있음</Badge>
          <dl className="flex flex-col gap-2 text-sm">
            <Row label="자격 UID">
              <Mono>{shorten(data.attestation.uid, 10, 8)}</Mono>
              <CopyButton value={data.attestation.uid} label="자격 UID 복사" />
              <a
                href={easscanAttestation(data.attestation.uid)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-medium text-accent hover:text-accent-hover"
              >
                EASSCAN ↗
              </a>
            </Row>
            <Row label="발급자">
              <a
                href={easscanAddress(data.attestation.attester)}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-[13px] text-accent hover:text-accent-hover"
              >
                {shorten(data.attestation.attester)}
              </a>
            </Row>
            <Row label="발급 시각">
              <span className="text-ink-secondary">{formatTime(data.attestation.time)}</span>
            </Row>
          </dl>
          <p className="text-xs text-ink-muted">
            이 UID 가 투표 시 refUID 로 자동 참조됩니다.
          </p>
        </div>
      ) : data?.status === 'revoked' && data.attestation ? (
        <div className="flex flex-col gap-2">
          <Badge tone="warning">⚠ 자격 증명이 취소됨</Badge>
          <p className="text-sm text-ink-secondary">
            취소 시각: {formatTime(data.attestation.revocationTime)} — 주최자에게 문의하세요.
          </p>
          <p className="text-xs text-ink-muted">
            그래도 [투표하기] 는 눌립니다. 컨트랙트가 EligibilityRevoked 로 거절합니다.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <Badge tone="warning">⚠ 투표 자격 증명이 없습니다</Badge>
          <p className="text-sm text-ink-secondary">
            주최자가 이 지갑(recipient)으로 자격을 발급해야 투표할 수 있습니다.
          </p>
          <p className="text-xs text-ink-muted">
            그래도 [투표하기] 는 눌립니다. 컨트랙트가 NotEligible 로 거절합니다.
          </p>
        </div>
      )}
    </Card>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <dt className="w-16 shrink-0 text-xs text-ink-muted">{label}</dt>
      <dd className="flex flex-wrap items-center gap-2">{children}</dd>
    </div>
  );
}

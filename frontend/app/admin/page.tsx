'use client';

import { useState } from 'react';
import { isAddress, getAddress } from 'viem';
import { ELECTION_ID, ORGANIZER, easscanAddress, easscanAttestation } from '@/lib/contracts';
import { shorten, formatTime } from '@/lib/format';
import { useWalletGate } from '@/lib/hooks';
import { useGrantEligibility } from '@/lib/useGrantEligibility';
import { useMyGrants } from '@/lib/queries';
import { NetworkBanner } from '@/components/NetworkBanner';
import { TxStatus } from '@/components/TxStatus';
import { Alert, Badge, Button, Card, CopyButton } from '@/components/ui';

export default function AdminPage() {
  const gate = useWalletGate();
  const address = gate.isConnected ? gate.address : undefined;

  const organizerConfigured = Boolean(ORGANIZER);
  const isOrganizer =
    Boolean(ORGANIZER) &&
    Boolean(address) &&
    address!.toLowerCase() === ORGANIZER!.toLowerCase();

  // 주최자 게이트: 정책값이 설정돼 있으면 그 지갑만 발급 UI 사용.
  // 미설정이면 누구나(연결된 지갑) 시도 가능 — 설정을 권고한다.
  const organizerBlocked = organizerConfigured && !isOrganizer;

  const { state, grant, reset } = useGrantEligibility();
  const grants = useMyGrants(address);

  const [voter, setVoter] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const busy =
    state.phase === 'simulating' ||
    state.phase === 'confirming' ||
    state.phase === 'pending';

  const trimmed = voter.trim();
  const voterValid = isAddress(trimmed);

  // 쓰기 버튼 비활성 사유: 지갑/네트워크 gate → 주최자 게이트 → 처리 중.
  // (주소 형식 오류는 클릭 시 UI 가 막는다 — 유일한 형식 검증)
  let blockMessage: string | null = gate.blockMessage;
  if (!blockMessage && organizerBlocked) {
    blockMessage = ORGANIZER
      ? `주최자 지갑(${shorten(ORGANIZER)})으로 로그인하세요.`
      : null;
  }
  const disabled = Boolean(gate.blockReason) || organizerBlocked || busy;

  async function onGrant() {
    setFormError(null);
    if (!trimmed) {
      setFormError('자격을 부여할 지갑 주소를 입력하세요.');
      return;
    }
    if (!voterValid) {
      setFormError('올바른 주소 형식이 아닙니다 (0x + 40 hex).');
      return;
    }
    if (!address) return;
    await grant({ organizer: address, voter: getAddress(trimmed) });
    grants.refetch();
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Hero */}
      <section className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-ink sm:text-3xl">주최자 · 자격 발급</h1>
          <Badge tone="accent">관리자</Badge>
        </div>
        <p className="text-sm text-ink-secondary">
          특정 지갑 주소에 투표 자격 증명을 발급합니다. 발급된 자격을 가진 지갑만 투표가 통과됩니다.
        </p>
        <p className="text-xs text-ink-muted">
          선거 ID:{' '}
          <span className="font-mono font-medium text-accent">{ELECTION_ID}</span>
        </p>
      </section>

      <NetworkBanner />

      {/* 주최자 상태 */}
      <Card>
        <h2 className="mb-3 text-base font-semibold text-ink">주최자 확인</h2>
        {!organizerConfigured ? (
          <Alert tone="warning">
            주최자 주소(NEXT_PUBLIC_ORGANIZER)가 설정되지 않았습니다. 설정하면 그 지갑만 발급 UI를 쓰도록
            안내합니다. 지금은 연결된 지갑으로 발급을 시도할 수 있습니다.
          </Alert>
        ) : isOrganizer ? (
          <div className="flex flex-col gap-1 text-sm">
            <Badge tone="success">● 주최자로 확인됨</Badge>
            <p className="mt-1 text-ink-secondary">
              등록된 주최자:{' '}
              <span className="font-mono text-[13px]">{shorten(ORGANIZER!)}</span>
            </p>
          </div>
        ) : (
          <Alert tone="warning">
            이 지갑은 주최자로 등록된 주소가 아닙니다. 등록된 주최자{' '}
            <span className="font-mono">{shorten(ORGANIZER!)}</span> 지갑으로 로그인하세요.
          </Alert>
        )}
        <p className="mt-3 text-xs text-ink-muted">
          ※ 자격 스키마는 resolver 가 없어(공용) 온체인에서 발급자 신원을 강제하지 않습니다. 위 게이트는
          UI 정책이며, 실제로는 누구나 자기 자격을 위조해 발급할 수 있습니다.
        </p>
      </Card>

      {/* 발급 폼 */}
      <Card>
        <label htmlFor="voter" className="mb-1 block text-base font-semibold text-ink">
          자격을 부여할 지갑 주소 <span className="text-xs font-normal text-danger">필수</span>
        </label>
        <p className="mb-2 text-xs text-ink-muted">
          이 주소(recipient)로 <span className="font-mono">eligible=true</span> 자격 증명을
          발급합니다.
        </p>
        <input
          id="voter"
          type="text"
          inputMode="text"
          autoComplete="off"
          spellCheck={false}
          placeholder="0x..."
          value={voter}
          onChange={(e) => {
            setVoter(e.target.value);
            setFormError(null);
          }}
          className="w-full rounded-lg border border-line bg-surface px-3 py-2.5 font-mono text-sm text-ink placeholder:text-ink-muted focus:border-accent"
          aria-invalid={Boolean(formError) || undefined}
        />
        {formError && (
          <p className="mt-2 text-sm text-danger" role="alert">
            {formError}
          </p>
        )}
        {trimmed && voterValid && (
          <p className="mt-2 text-xs text-ink-muted">
            대상: <span className="font-mono">{shorten(getAddress(trimmed))}</span>
          </p>
        )}

        <div className="mt-4 flex flex-col gap-2">
          <Button
            variant="primary"
            onClick={onGrant}
            disabled={disabled}
            loading={busy}
            loadingText={
              state.phase === 'simulating'
                ? '시뮬레이션 중...'
                : state.phase === 'confirming'
                  ? '지갑 확인 대기...'
                  : '발급 처리 중...'
            }
            className="w-full sm:w-auto"
          >
            자격 부여
          </Button>
          {blockMessage ? (
            <p className="text-sm text-warning">안내: {blockMessage}</p>
          ) : (
            <p className="text-xs text-ink-muted">
              지갑에서 가스만 청구됩니다(발급은 무료).
            </p>
          )}
        </div>
      </Card>

      {/* 트랜잭션 상태 */}
      <TxStatus
        state={state}
        onRetry={onGrant}
        onReset={reset}
        successTitle="자격 증명이 발급되었습니다"
        confirmNote="가스만 청구됩니다 — 발급은 무료"
        uidLabel="발급된 자격 UID"
        extraActions={
          <Button
            variant="ghost"
            onClick={() => {
              reset();
              setVoter('');
            }}
          >
            계속 발급
          </Button>
        }
      />

      {/* 내가 발급한 자격 (이 선거) */}
      {address && (
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink">
              내가 발급한 자격 <span className="text-xs font-normal text-ink-muted">이 선거</span>
            </h2>
            <Button
              variant="ghost"
              onClick={() => grants.refetch()}
              loading={grants.isFetching}
            >
              새로고침
            </Button>
          </div>
          {grants.isLoading ? (
            <div aria-busy className="flex flex-col gap-2">
              <span className="sr-only">발급 내역을 불러오는 중...</span>
              <div className="h-10 w-full animate-pulse rounded bg-muted" />
              <div className="h-10 w-full animate-pulse rounded bg-muted" />
            </div>
          ) : grants.isError ? (
            <p className="text-sm text-danger">
              ⚠ 발급 내역을 불러오지 못했습니다. (EASSCAN/RPC 상태 확인)
            </p>
          ) : !grants.data || grants.data.length === 0 ? (
            <p className="text-sm text-ink-secondary">
              아직 이 지갑으로 발급한 자격이 없습니다. 위에서 주소를 입력해 발급하세요.
              <br />
              <span className="text-xs text-ink-muted">
                (방금 발급했다면 EASSCAN 인덱싱에 몇 초 걸릴 수 있습니다 — [새로고침])
              </span>
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {grants.data.map((g) => (
                <li key={g.uid} className="flex flex-wrap items-center gap-2 py-2.5 text-sm">
                  <a
                    href={easscanAddress(g.recipient)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-[13px] text-accent hover:text-accent-hover"
                  >
                    {shorten(g.recipient)}
                  </a>
                  {g.revoked ? (
                    <Badge tone="warning">취소됨</Badge>
                  ) : g.eligible ? (
                    <Badge tone="success">유효</Badge>
                  ) : (
                    <Badge tone="muted">eligible=false</Badge>
                  )}
                  <span className="text-xs text-ink-muted">{formatTime(g.time)}</span>
                  <span className="ml-auto flex items-center gap-2">
                    <CopyButton value={g.uid} label="자격 UID 복사" />
                    <a
                      href={easscanAttestation(g.uid)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-medium text-accent hover:text-accent-hover"
                    >
                      EASSCAN ↗
                    </a>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}

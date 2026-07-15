'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CHOICES, ELECTION_ID } from '@/lib/contracts';
import { useWalletGate } from '@/lib/hooks';
import { useEligibility, useHasVoted } from '@/lib/queries';
import { useVote } from '@/lib/useVote';
import { NetworkBanner } from '@/components/NetworkBanner';
import { EligibilityCard } from '@/components/EligibilityCard';
import { TxStatus } from '@/components/TxStatus';
import { Alert, Button, Card } from '@/components/ui';

export default function VotePage() {
  const gate = useWalletGate();
  const address = gate.isConnected ? gate.address : undefined;

  const eligibility = useEligibility(address);
  const hasVoted = useHasVoted(address);
  const { state, vote, reset } = useVote();

  const [choice, setChoice] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const busy =
    state.phase === 'simulating' ||
    state.phase === 'confirming' ||
    state.phase === 'pending';

  // 쓰기 버튼을 비활성화하는 유일한 이유: 지갑/네트워크(gate) + 처리 중.
  // 자격 없음·이미 투표함은 경고일 뿐 비활성화하지 않는다.
  const disabled = Boolean(gate.blockReason) || busy;

  async function onVote() {
    setFormError(null);
    if (choice === null) {
      setFormError('후보를 선택하세요.'); // UI 가 막는 유일한 것
      return;
    }
    if (!address) return;
    const refUID =
      eligibility.data?.status === 'valid'
        ? eligibility.data.attestation?.uid
        : undefined;
    await vote({ recipient: address, choice, refUID });
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Hero */}
      <section className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold text-ink sm:text-3xl">온체인 투표</h1>
        <p className="text-sm text-ink-secondary">
          자격 증명을 가진 유권자만 투표할 수 있습니다. 1인 1표. (Sepolia)
        </p>
        <p className="text-xs text-ink-muted">
          선거 ID:{' '}
          <span className="font-mono font-medium text-accent">{ELECTION_ID}</span>
        </p>
      </section>

      <NetworkBanner />

      {/* 자격 증명 */}
      {gate.mounted && address ? (
        <EligibilityCard address={address} />
      ) : (
        <Card>
          <p className="text-sm text-ink-secondary">
            지갑을 연결하면 이 지갑의 자격 증명을 확인합니다.
          </p>
        </Card>
      )}

      {/* 후보 선택 + 투표 */}
      <Card>
        <fieldset>
          <legend className="mb-3 text-base font-semibold text-ink">
            후보 선택 <span className="text-xs font-normal text-danger">필수</span>
          </legend>
          <div className="flex flex-col gap-2">
            {CHOICES.map((c) => (
              <label
                key={c.value}
                className={`flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 text-sm transition-colors ${
                  choice === c.value
                    ? 'border-accent bg-accent/5'
                    : 'border-line bg-surface hover:bg-muted'
                }`}
              >
                <input
                  type="radio"
                  name="choice"
                  value={c.value}
                  checked={choice === c.value}
                  onChange={() => {
                    setChoice(c.value);
                    setFormError(null);
                  }}
                  className="h-4 w-4 accent-[var(--color-accent)]"
                />
                <span className="font-medium text-ink">{c.label}</span>
                <span className="ml-auto font-mono text-xs text-ink-muted">
                  choice = {c.value}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {formError && (
          <p className="mt-3 text-sm text-danger" role="alert">
            {formError}
          </p>
        )}

        {/* 경고 (비활성 아님) */}
        <div className="mt-4 flex flex-col gap-2">
          {gate.isConnected && eligibility.data?.status === 'none' && (
            <Alert tone="warning">
              자격 증명이 없어 컨트랙트가 거절할 수 있습니다. 그래도 시도할 수 있습니다.
            </Alert>
          )}
          {gate.isConnected && eligibility.data?.status === 'revoked' && (
            <Alert tone="warning">
              자격 증명이 취소되었습니다. 시도하면 EligibilityRevoked 로 거절됩니다.
            </Alert>
          )}
          {gate.isConnected && hasVoted.data === true && (
            <Alert tone="warning">
              이미 투표한 지갑입니다(hasVoted). 다시 시도하면 AlreadyVoted 로 거절됩니다.
            </Alert>
          )}
        </div>

        {/* CTA */}
        <div className="mt-4 flex flex-col gap-2">
          <Button
            variant="primary"
            onClick={onVote}
            disabled={disabled}
            loading={busy}
            loadingText={
              state.phase === 'simulating'
                ? '시뮬레이션 중...'
                : state.phase === 'confirming'
                  ? '지갑 확인 대기...'
                  : '트랜잭션 처리 중...'
            }
            className="w-full sm:w-auto"
          >
            투표하기
          </Button>
          {/* 비활성 사유는 항상 함께 표시 */}
          {gate.blockMessage ? (
            <p className="text-sm text-warning">안내: {gate.blockMessage}</p>
          ) : (
            <p className="text-xs text-ink-muted">
              지갑에서 가스만 청구됩니다(투표는 무료).
            </p>
          )}
        </div>
      </Card>

      {/* 트랜잭션 상태 / 결과 */}
      <TxStatus
        state={state}
        onRetry={onVote}
        onReset={reset}
        extraActions={
          <>
            <Link href="/results">
              <Button variant="secondary">결과 보기</Button>
            </Link>
            <Button
              variant="ghost"
              onClick={() => {
                reset();
                setChoice(null);
              }}
            >
              처음으로
            </Button>
          </>
        }
      />
    </div>
  );
}

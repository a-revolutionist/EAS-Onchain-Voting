'use client';

import { useAccount, useConnect, useDisconnect, useSwitchChain } from 'wagmi';
import { injected } from 'wagmi/connectors';
import { CHAIN_ID } from '@/lib/contracts';
import { shorten } from '@/lib/format';
import { useWalletGate } from '@/lib/hooks';
import { Badge, Button, CopyButton } from './ui';

export function NetworkBadge() {
  const { isSepolia, isConnected, mounted } = useWalletGate();
  if (!mounted || !isConnected) return null;
  return isSepolia ? (
    <Badge tone="success">● Sepolia</Badge>
  ) : (
    <Badge tone="warning">⚠ 지원하지 않는 네트워크</Badge>
  );
}

export function WalletStatus() {
  const { mounted, isConnected, address, hasInjected } = useWalletGate();
  const { connect, isPending: connecting } = useConnect();
  const { disconnect } = useDisconnect();

  // 하이드레이션 중에는 자리표시자로 레이아웃 점프를 막는다.
  if (!mounted) {
    return (
      <div
        className="h-9 w-28 animate-pulse rounded-lg bg-muted"
        aria-hidden
      />
    );
  }

  if (!isConnected) {
    if (!hasInjected) {
      return (
        <span className="text-sm text-ink-secondary">
          MetaMask 등 지갑이 필요합니다.
        </span>
      );
    }
    return (
      <Button
        variant="primary"
        loading={connecting}
        loadingText="지갑 연결 중..."
        onClick={() => connect({ connector: injected() })}
      >
        지갑 연결
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <NetworkBadge />
      <span className="font-mono text-[13px] text-ink-secondary">
        {shorten(address ?? '')}
      </span>
      <CopyButton value={address ?? ''} label="지갑 주소 복사" />
      <Button variant="ghost" onClick={() => disconnect()}>
        연결 해제
      </Button>
    </div>
  );
}

/** Sepolia 로 전환하는 버튼 (배너·안내에서 재사용) */
export function SwitchToSepoliaButton() {
  const { switchChain, isPending } = useSwitchChain();
  const { isConnected } = useAccount();
  if (!isConnected) return null;
  return (
    <Button
      variant="secondary"
      loading={isPending}
      loadingText="전환 중..."
      onClick={() => switchChain({ chainId: CHAIN_ID })}
    >
      Sepolia로 전환
    </Button>
  );
}

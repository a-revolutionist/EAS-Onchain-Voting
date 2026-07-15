'use client';

import { useWalletGate } from '@/lib/hooks';
import { SwitchToSepoliaButton } from './WalletStatus';

/** Sepolia 가 아닐 때만 노출되는 경고 배너. */
export function NetworkBanner() {
  const { mounted, isConnected, isSepolia } = useWalletGate();
  if (!mounted || !isConnected || isSepolia) return null;

  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-lg border border-warning/40 bg-warning/5 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex gap-2 text-ink">
        <span aria-hidden>⚠</span>
        <span>이 앱은 Sepolia(11155111)에서만 동작합니다.</span>
      </div>
      <div className="shrink-0">
        <SwitchToSepoliaButton />
      </div>
    </div>
  );
}

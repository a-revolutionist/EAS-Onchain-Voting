'use client';

import { useSyncExternalStore } from 'react';
import { useAccount } from 'wagmi';
import { CHAIN_ID } from './contracts';

/**
 * 하이드레이션 판별용 mounted 플래그.
 * effect 안에서 setState 하면 React 19 lint(react-hooks/set-state-in-effect)가 막으므로
 * useSyncExternalStore 로 만든다: 서버=false, 클라이언트=true.
 */
const emptySubscribe = () => () => {};
export function useMounted(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true, // client snapshot
    () => false, // server snapshot
  );
}

export type BlockReason =
  | null // 차단 없음 (쓰기 가능)
  | 'not-mounted'
  | 'no-wallet' // 인젝티드 지갑 미설치
  | 'disconnected'
  | 'wrong-network';

export interface WalletGate {
  mounted: boolean;
  isConnected: boolean;
  address?: `0x${string}`;
  chainId?: number;
  isSepolia: boolean;
  /** 쓰기 버튼을 비활성화해야 하는 이유(형식 오류 제외). null 이면 쓰기 가능. */
  blockReason: BlockReason;
  /** blockReason 을 사람이 읽을 문장으로 (없으면 null) */
  blockMessage: string | null;
  hasInjected: boolean;
}

const BLOCK_MESSAGES: Record<Exclude<BlockReason, null>, string> = {
  'not-mounted': '지갑 상태를 확인하는 중입니다...',
  'no-wallet': 'MetaMask 등 지갑이 필요합니다.',
  disconnected: '투표하려면 먼저 지갑을 연결하세요.',
  'wrong-network': 'Sepolia 네트워크로 전환하세요.',
};

/**
 * 연결/네트워크 상태와 쓰기 차단 사유를 한곳에서 계산한다.
 * 자격·이중투표 판정은 하지 않는다(resolver 가 처리).
 */
export function useWalletGate(): WalletGate {
  const mounted = useMounted();
  const { address, isConnected, chainId } = useAccount();

  const hasInjected =
    mounted && typeof window !== 'undefined' && typeof window.ethereum !== 'undefined';

  let blockReason: BlockReason = null;
  if (!mounted) blockReason = 'not-mounted';
  else if (!isConnected) blockReason = hasInjected ? 'disconnected' : 'no-wallet';
  else if (chainId !== CHAIN_ID) blockReason = 'wrong-network';

  return {
    mounted,
    isConnected: mounted ? isConnected : false,
    address,
    chainId,
    isSepolia: chainId === CHAIN_ID,
    blockReason,
    blockMessage: blockReason ? BLOCK_MESSAGES[blockReason] : null,
    hasInjected,
  };
}

declare global {
  interface Window {
    ethereum?: unknown;
  }
}

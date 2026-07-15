import { createConfig, http } from 'wagmi';
import { sepolia } from 'wagmi/chains';
import { injected } from 'wagmi/connectors';
import { createPublicClient } from 'viem';
import { SEPOLIA_RPC_URL } from './contracts';

// Sepolia 단일 체인 + 인젝티드 커넥터.
export const wagmiConfig = createConfig({
  chains: [sepolia],
  connectors: [injected()],
  transports: {
    [sepolia.id]: http(SEPOLIA_RPC_URL),
  },
  ssr: true,
});

// 지갑 없이도 읽기(view/simulate/multicall)에 쓰는 공용 클라이언트.
export const publicClient = createPublicClient({
  chain: sepolia,
  transport: http(SEPOLIA_RPC_URL),
});

declare module 'wagmi' {
  interface Register {
    config: typeof wagmiConfig;
  }
}

'use client';

import {
  simulateContract,
  writeContract,
  waitForTransactionReceipt,
} from 'wagmi/actions';
import type { Config } from 'wagmi';
import { decodeEventLog } from 'viem';
import {
  EAS_ADDRESS,
  EAS_ATTEST_ABI,
  EAS_ATTESTED_EVENT_ABI,
  NO_EXPIRATION,
  ZERO_BYTES32,
  CHAIN_ID,
} from './contracts';
import { toUserMessage } from './errors';

// 쓰기 트랜잭션 상태 (투표·자격발급이 공유한다).
export type TxPhase =
  | 'idle'
  | 'simulating'
  | 'confirming' // 지갑 확인 대기
  | 'pending' // 트랜잭션 처리 중
  | 'success'
  | 'error';

export interface TxState {
  phase: TxPhase;
  txHash?: `0x${string}`;
  uid?: `0x${string}`;
  error?: string;
}

export const IDLE_TX: TxState = { phase: 'idle' };

export interface AttestParams {
  schema: `0x${string}`;
  recipient: `0x${string}`;
  data: `0x${string}`; // encodeAbiParameters 결과 (스키마별로 호출자가 인코딩)
  refUID?: `0x${string}`;
  /** 서명·시뮬레이션을 수행할 계정 (지갑 주소) */
  account: `0x${string}`;
}

/**
 * 공용 attest 흐름: simulate(revert 선차단) → write → receipt → Attested UID 파싱.
 * 상태 전이는 setState 콜백으로 흘려보낸다. 실패 시 사람이 읽을 메시지로 setState 후 null 반환.
 * value 는 항상 0n(무료). data.value 와 msg.value 를 같은 변수 하나로 유지한다.
 */
export async function runAttest(
  config: Config,
  params: AttestParams,
  setState: (s: TxState) => void,
): Promise<{ txHash: `0x${string}`; uid?: `0x${string}` } | null> {
  const { schema, recipient, data, refUID, account } = params;
  const value = 0n;

  try {
    const request = {
      schema,
      data: {
        recipient,
        expirationTime: NO_EXPIRATION,
        revocable: true,
        refUID: refUID ?? ZERO_BYTES32,
        data,
        value,
      },
    } as const;

    // ① 시뮬레이션 — revert 를 지갑 팝업 전에 잡는다 (가스 0)
    setState({ phase: 'simulating' });
    const { request: simRequest } = await simulateContract(config, {
      address: EAS_ADDRESS,
      abi: EAS_ATTEST_ABI,
      functionName: 'attest',
      args: [request],
      value,
      chainId: CHAIN_ID,
      account,
    });

    // ② 지갑 서명
    setState({ phase: 'confirming' });
    const txHash = await writeContract(config, simRequest);

    // ③ 처리 대기
    setState({ phase: 'pending', txHash });
    const receipt = await waitForTransactionReceipt(config, {
      hash: txHash,
      chainId: CHAIN_ID,
    });

    // ④ Attested 이벤트에서 UID 파싱
    const uid = parseAttestedUid(receipt.logs);
    setState({ phase: 'success', txHash, uid });
    return { txHash, uid };
  } catch (err) {
    setState({ phase: 'error', error: toUserMessage(err) });
    return null;
  }
}

/** receipt 로그에서 EAS Attested 이벤트의 uid 를 찾는다. */
export function parseAttestedUid(
  logs: readonly {
    address: string;
    topics: readonly `0x${string}`[];
    data: `0x${string}`;
  }[],
): `0x${string}` | undefined {
  for (const log of logs) {
    if (log.address.toLowerCase() !== EAS_ADDRESS.toLowerCase()) continue;
    try {
      const decoded = decodeEventLog({
        abi: EAS_ATTESTED_EVENT_ABI,
        data: log.data,
        topics: log.topics as [signature: `0x${string}`, ...args: `0x${string}`[]],
      });
      if (decoded.eventName === 'Attested') {
        return (decoded.args as { uid: `0x${string}` }).uid;
      }
    } catch {
      // EAS 의 다른 이벤트 — 무시하고 계속 찾는다
    }
  }
  return undefined;
}

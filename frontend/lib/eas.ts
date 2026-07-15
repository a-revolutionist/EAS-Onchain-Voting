/** 온체인 읽기 헬퍼 — attestation 의 현재 상태를 체인에서 읽는다(EASSCAN 은 UID 발견용). */
import { decodeAbiParameters } from 'viem';
import { publicClient } from './wagmi';
import {
  EAS_ADDRESS,
  EAS_GET_ATTESTATION_ABI,
  ELIGIBILITY_PARAMS,
  ZERO_BYTES32,
} from './contracts';

export interface OnchainAttestation {
  uid: `0x${string}`;
  schema: `0x${string}`;
  time: bigint;
  expirationTime: bigint;
  revocationTime: bigint; // 0 이면 유효, >0 이면 취소 시각
  refUID: `0x${string}`;
  recipient: `0x${string}`;
  attester: `0x${string}`;
  revocable: boolean;
  data: `0x${string}`;
}

/** 단일 attestation 의 현재 상태를 온체인에서 읽는다. 없으면 null (uid == 0). */
export async function getAttestation(
  uid: `0x${string}`,
): Promise<OnchainAttestation | null> {
  const a = (await publicClient.readContract({
    address: EAS_ADDRESS,
    abi: EAS_GET_ATTESTATION_ABI,
    functionName: 'getAttestation',
    args: [uid],
  })) as OnchainAttestation;
  if (!a || a.uid === ZERO_BYTES32) return null;
  return a;
}

/** 여러 UID 의 현재 상태를 multicall 1회로 읽는다. */
export async function getAttestations(
  uids: `0x${string}`[],
): Promise<(OnchainAttestation | null)[]> {
  if (uids.length === 0) return [];
  const results = await publicClient.multicall({
    contracts: uids.map((uid) => ({
      address: EAS_ADDRESS,
      abi: EAS_GET_ATTESTATION_ABI,
      functionName: 'getAttestation' as const,
      args: [uid] as const,
    })),
  });
  return results.map((r) => {
    if (r.status !== 'success') return null;
    const a = r.result as OnchainAttestation;
    return a && a.uid !== ZERO_BYTES32 ? a : null;
  });
}

/** eligibility attestation 의 data 를 (electionId, eligible) 로 되돌린다. */
export function decodeEligibility(data: `0x${string}`): {
  electionId: string;
  eligible: boolean;
} {
  const [electionId, eligible] = decodeAbiParameters(ELIGIBILITY_PARAMS, data);
  return { electionId, eligible };
}

'use client';

import { useQuery } from '@tanstack/react-query';
import { publicClient } from './wagmi';
import { discoverByRecipient, discoverBySchema } from './easscan';
import {
  getAttestation,
  getAttestations,
  decodeEligibility,
  type OnchainAttestation,
} from './eas';
import {
  ELIGIBILITY_SCHEMA_UID,
  ELECTION_ID,
  VOTING_RESOLVER,
  VOTING_RESOLVER_ABI,
  CHOICES,
  type Choice,
} from './contracts';

// 자격 증명
export type EligibilityStatus = 'none' | 'valid' | 'revoked';
export interface EligibilityResult {
  status: EligibilityStatus;
  attestation: OnchainAttestation | null; // valid/revoked 일 때 채워진다
}

async function fetchEligibility(address: `0x${string}`): Promise<EligibilityResult> {
  // ① 발견: EASSCAN 으로 (스키마 + recipient) UID 목록
  const uids = await discoverByRecipient(ELIGIBILITY_SCHEMA_UID, address);
  if (uids.length === 0) return { status: 'none', attestation: null };

  // ② 진실: 온체인에서 현재 상태 재조회 (multicall)
  const atts = (await getAttestations(uids)).filter(
    (a): a is OnchainAttestation =>
      a !== null &&
      a.schema.toLowerCase() === ELIGIBILITY_SCHEMA_UID.toLowerCase() &&
      a.recipient.toLowerCase() === address.toLowerCase(),
  );
  if (atts.length === 0) return { status: 'none', attestation: null };

  // 유효한(취소 안 된) 증명을 우선 채택
  const valid = atts.find((a) => a.revocationTime === 0n);
  if (valid) return { status: 'valid', attestation: valid };

  // 전부 취소됨
  return { status: 'revoked', attestation: atts[0] };
}

export function useEligibility(address?: `0x${string}`) {
  return useQuery({
    queryKey: ['eligibility', address],
    queryFn: () => fetchEligibility(address!),
    enabled: Boolean(address),
  });
}

// 이중 투표 상태
export function useHasVoted(address?: `0x${string}`) {
  return useQuery({
    queryKey: ['hasVoted', address],
    queryFn: async () => {
      return (await publicClient.readContract({
        address: VOTING_RESOLVER,
        abi: VOTING_RESOLVER_ABI,
        functionName: 'hasVoted',
        args: [address!],
      })) as boolean;
    },
    enabled: Boolean(address),
  });
}

// 실시간 집계 (tally multicall)
export interface TallyRow extends Choice {
  count: bigint;
}
export interface TallyResult {
  rows: TallyRow[];
  total: bigint;
}

export async function fetchTally(choices: Choice[] = CHOICES): Promise<TallyResult> {
  const results = await publicClient.multicall({
    contracts: choices.map((c) => ({
      address: VOTING_RESOLVER,
      abi: VOTING_RESOLVER_ABI,
      functionName: 'tally' as const,
      args: [c.value] as const,
    })),
    allowFailure: false,
  });
  const rows: TallyRow[] = choices.map((c, i) => ({
    ...c,
    count: results[i] as bigint,
  }));
  const total = rows.reduce((sum, r) => sum + r.count, 0n);
  return { rows, total };
}

export function useTally() {
  return useQuery({
    queryKey: ['tally'],
    queryFn: () => fetchTally(),
    refetchOnWindowFocus: false,
  });
}

// 주최자가 발급한 자격 목록 (/admin)
export interface GrantRow {
  uid: `0x${string}`;
  recipient: `0x${string}`;
  eligible: boolean;
  time: bigint;
  revoked: boolean;
}

async function fetchMyGrants(organizer: `0x${string}`): Promise<GrantRow[]> {
  // ① 발견: 이 eligibility 스키마의 최근 발급 UID (공용 스키마이므로 남의 것도 섞여 온다)
  const uids = await discoverBySchema(ELIGIBILITY_SCHEMA_UID);
  if (uids.length === 0) return [];
  // ② 진실: 온체인 상태 + 이 주최자(attester)·이 선거(electionId)로 필터
  const atts = await getAttestations(uids);
  const rows: GrantRow[] = [];
  for (const a of atts) {
    if (!a) continue;
    if (a.attester.toLowerCase() !== organizer.toLowerCase()) continue;
    let electionId = '';
    let eligible = false;
    try {
      ({ electionId, eligible } = decodeEligibility(a.data));
    } catch {
      continue; // 다른 인코딩 — 건너뜀
    }
    if (electionId !== ELECTION_ID) continue;
    rows.push({
      uid: a.uid,
      recipient: a.recipient,
      eligible,
      time: a.time,
      revoked: a.revocationTime !== 0n,
    });
  }
  return rows;
}

export function useMyGrants(organizer?: `0x${string}`) {
  return useQuery({
    queryKey: ['myGrants', organizer, ELECTION_ID],
    queryFn: () => fetchMyGrants(organizer!),
    enabled: Boolean(organizer),
  });
}

/** 단일 attestation 상태 조회 (결과 목록에서 개별 재확인용) */
export function useAttestation(uid?: `0x${string}`) {
  return useQuery({
    queryKey: ['attestation', uid],
    queryFn: () => getAttestation(uid!),
    enabled: Boolean(uid),
  });
}

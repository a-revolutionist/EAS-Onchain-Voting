/**
 * EASSCAN GraphQL — attestation UID 발견용.
 * 유효성(취소 여부)은 온체인 getAttestation 으로 확인한다.
 * eth_getLogs 는 쓰지 않는다(기본 public RPC 가 거부한다).
 */
import { EASSCAN_GRAPHQL } from './contracts';

const QUERY = `
  query Attestations($where: AttestationWhereInput) {
    attestations(where: $where, orderBy: { time: desc }, take: 50) {
      id
    }
  }
`;

interface AttestationWhere {
  schemaId?: { equals: string };
  attester?: { equals: string };
  recipient?: { equals: string };
}

async function queryUids(where: AttestationWhere): Promise<`0x${string}`[]> {
  const res = await fetch(EASSCAN_GRAPHQL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: QUERY, variables: { where } }),
  });
  if (!res.ok) throw new Error(`EASSCAN 조회 실패 (HTTP ${res.status})`);
  const json = (await res.json()) as {
    data?: { attestations?: { id: string }[] };
    errors?: { message: string }[];
  };
  if (json.errors?.length) throw new Error(`EASSCAN 조회 실패: ${json.errors[0].message}`);
  return (json.data?.attestations ?? []).map((a) => a.id as `0x${string}`);
}

/** 특정 스키마 + recipient 로 발급된 attestation UID 목록 */
export function discoverByRecipient(
  schemaId: string,
  recipient: string,
): Promise<`0x${string}`[]> {
  return queryUids({
    schemaId: { equals: schemaId },
    recipient: { equals: recipient },
  });
}

/** 특정 스키마로 발급된 최근 attestation UID 목록 */
export function discoverBySchema(schemaId: string): Promise<`0x${string}`[]> {
  return queryUids({ schemaId: { equals: schemaId } });
}

/**
 * 컨트랙트 주소·ABI·상수의 단일 진입점.
 * NEXT_PUBLIC_* 는 빌드 타임에 인라인되므로 process.env.NEXT_PUBLIC_XXX 로 정적으로 접근한다.
 */

export const CHAIN_ID = 11155111 as const; // Sepolia
export const EAS_ADDRESS = '0xC2679fBD37d54388Ce493F1DB75320D236e1815e' as const;
export const SCHEMA_REGISTRY = '0x0a7E2Ff54e76B8E6659aedc9103FB21c038050D0' as const;

// 필수 env — 없으면 즉시 throw (fail-fast)
function req(name: string, v?: string): `0x${string}` {
  if (!v) {
    throw new Error(`${name} 가 비어 있습니다. .env.local 에 값을 채우세요.`);
  }
  return v as `0x${string}`;
}

/** VotingResolver 주소 */
export const VOTING_RESOLVER = req(
  'NEXT_PUBLIC_VOTING_RESOLVER',
  process.env.NEXT_PUBLIC_VOTING_RESOLVER,
);
/** 자격 증명 스키마 UID (resolver 없음) */
export const ELIGIBILITY_SCHEMA_UID = req(
  'NEXT_PUBLIC_ELIGIBILITY_SCHEMA_UID',
  process.env.NEXT_PUBLIC_ELIGIBILITY_SCHEMA_UID,
);
/** 투표 스키마 UID (resolver = VotingResolver) */
export const VOTE_SCHEMA_UID = req(
  'NEXT_PUBLIC_VOTE_SCHEMA_UID',
  process.env.NEXT_PUBLIC_VOTE_SCHEMA_UID,
);

/** 스키마 문자열 — 온체인 등록값과 정확히 일치해야 한다 */
export const ELIGIBILITY_SCHEMA_STR = 'string electionId,bool eligible';
/** 스키마 문자열 — 온체인 등록값과 정확히 일치해야 한다 */
export const VOTE_SCHEMA_STR = 'string electionId,uint8 choice';

/** 선거 ID (자격·투표 데이터에 들어가는 값) */
export const ELECTION_ID = process.env.NEXT_PUBLIC_ELECTION_ID ?? 'E1';
/** 후보 목록 원본 — `choice값:표시명` 쉼표 구분 */
export const CHOICES_RAW = process.env.NEXT_PUBLIC_CHOICES ?? '0:기호1 후보,1:기호2 후보';

/** 주최자 주소 — /admin 발급 UI 게이팅용(온체인 강제 아님). 미설정이면 undefined. */
export const ORGANIZER: `0x${string}` | undefined =
  process.env.NEXT_PUBLIC_ORGANIZER && process.env.NEXT_PUBLIC_ORGANIZER.length > 0
    ? (process.env.NEXT_PUBLIC_ORGANIZER as `0x${string}`)
    : undefined;

/** Sepolia RPC — 비우면 viem 기본 public RPC */
export const SEPOLIA_RPC_URL = process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL || undefined;

export interface Choice {
  value: number; // uint8 choice
  label: string; // 표시명
}

/** "0:기호1 후보,1:기호2 후보" → [{value:0,label:'기호1 후보'}, ...] */
export function parseChoices(raw: string = CHOICES_RAW): Choice[] {
  return raw
    .split(',')
    .map((pair) => pair.trim())
    .filter(Boolean)
    .map((pair) => {
      const idx = pair.indexOf(':');
      const value = Number(pair.slice(0, idx).trim());
      const label = pair.slice(idx + 1).trim();
      return { value, label };
    })
    .filter((c) => Number.isInteger(c.value) && c.value >= 0 && c.label.length > 0);
}

export const CHOICES = parseChoices();

export const ZERO_BYTES32 =
  '0x0000000000000000000000000000000000000000000000000000000000000000' as const;
export const NO_EXPIRATION = 0n;

export const EASSCAN_GRAPHQL = 'https://sepolia.easscan.org/graphql';
export const easscanAttestation = (uid: string) =>
  `https://sepolia.easscan.org/attestation/view/${uid}`;
export const easscanAddress = (a: string) => `https://sepolia.easscan.org/address/${a}`;

// 스키마 데이터 인코딩 파라미터 (viem)

/** `string electionId,bool eligible` 와 순서·타입이 정확히 일치해야 한다 */
export const ELIGIBILITY_PARAMS = [
  { name: 'electionId', type: 'string' },
  { name: 'eligible', type: 'bool' },
] as const;

/** `string electionId,uint8 choice` 와 순서·타입이 정확히 일치해야 한다 */
export const VOTE_PARAMS = [
  { name: 'electionId', type: 'string' },
  { name: 'choice', type: 'uint8' },
] as const;

// EAS attest ABI. 커스텀 에러를 ABI 에 함께 넣어야 viem 이 revert 를 이름으로 디코드한다.
export const EAS_ATTEST_ABI = [
  {
    type: 'function',
    name: 'attest',
    stateMutability: 'payable',
    inputs: [
      {
        name: 'request',
        type: 'tuple',
        components: [
          { name: 'schema', type: 'bytes32' },
          {
            name: 'data',
            type: 'tuple',
            components: [
              { name: 'recipient', type: 'address' },
              { name: 'expirationTime', type: 'uint64' },
              { name: 'revocable', type: 'bool' },
              { name: 'refUID', type: 'bytes32' },
              { name: 'data', type: 'bytes' },
              { name: 'value', type: 'uint256' },
            ],
          },
        ],
      },
    ],
    outputs: [{ name: '', type: 'bytes32' }],
  },
  // VotingResolver 커스텀 에러
  { type: 'error', name: 'NotEligible', inputs: [] },
  { type: 'error', name: 'WrongEligibilitySchema', inputs: [] },
  { type: 'error', name: 'EligibilityRevoked', inputs: [] },
  { type: 'error', name: 'AlreadyVoted', inputs: [] },
  // EAS 공통 에러
  { type: 'error', name: 'InvalidSchema', inputs: [] },
  { type: 'error', name: 'InvalidAttestation', inputs: [] },
  { type: 'error', name: 'InvalidExpirationTime', inputs: [] },
  { type: 'error', name: 'NotPayable', inputs: [] },
  { type: 'error', name: 'InsufficientValue', inputs: [] },
  { type: 'error', name: 'AccessDenied', inputs: [] },
] as const;

// EAS Attested 이벤트 (uid 만 non-indexed → 로그 data 에서 디코드)
// event Attested(address indexed recipient, address indexed attester, bytes32 uid, bytes32 indexed schemaUID);
export const EAS_ATTESTED_EVENT_ABI = [
  {
    type: 'event',
    name: 'Attested',
    inputs: [
      { name: 'recipient', type: 'address', indexed: true },
      { name: 'attester', type: 'address', indexed: true },
      { name: 'uid', type: 'bytes32', indexed: false },
      { name: 'schemaUID', type: 'bytes32', indexed: true },
    ],
  },
] as const;

// EAS getAttestation — attestation 현재 상태
export const EAS_GET_ATTESTATION_ABI = [
  {
    type: 'function',
    name: 'getAttestation',
    stateMutability: 'view',
    inputs: [{ name: 'uid', type: 'bytes32' }],
    outputs: [
      {
        type: 'tuple',
        components: [
          { name: 'uid', type: 'bytes32' },
          { name: 'schema', type: 'bytes32' },
          { name: 'time', type: 'uint64' },
          { name: 'expirationTime', type: 'uint64' },
          { name: 'revocationTime', type: 'uint64' }, // 0 이면 유효, >0 이면 취소된 시각
          { name: 'refUID', type: 'bytes32' },
          { name: 'recipient', type: 'address' },
          { name: 'attester', type: 'address' },
          { name: 'revocable', type: 'bool' },
          { name: 'data', type: 'bytes' },
        ],
      },
    ],
  },
] as const;

// SchemaRegistry.getSchema — verify:chain 에서 스키마 문자열·resolver 대조에 사용
export const SCHEMA_REGISTRY_ABI = [
  {
    type: 'function',
    name: 'getSchema',
    stateMutability: 'view',
    inputs: [{ name: 'uid', type: 'bytes32' }],
    outputs: [
      {
        type: 'tuple',
        components: [
          { name: 'uid', type: 'bytes32' },
          { name: 'resolver', type: 'address' },
          { name: 'revocable', type: 'bool' },
          { name: 'schema', type: 'string' },
        ],
      },
    ],
  },
] as const;

// VotingResolver 조회(view) ABI
export const VOTING_RESOLVER_ABI = [
  {
    type: 'function',
    name: 'hasVoted',
    stateMutability: 'view',
    inputs: [{ name: '', type: 'address' }],
    outputs: [{ type: 'bool' }],
  },
  {
    type: 'function',
    name: 'tally',
    stateMutability: 'view',
    inputs: [{ name: '', type: 'uint8' }],
    outputs: [{ type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'eligibilitySchema',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ type: 'bytes32' }],
  },
] as const;

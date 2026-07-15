# Tech Spec — EAS 온체인 투표 프론트엔드

> 입력: `specs/PRD.md`  ·  출력: 이 문서를 근거로 `specs/tasks.md`가 분해된다.
> 문서와 코드가 어긋나면 **이 문서를 먼저 고치고** 코드를 맞춘다.
> 여기 적힌 EAS ABI·시그니처는 eas-contracts 원본(`IEAS.sol`·`EAS.sol`·`Common.sol`)에서 확인한 것이다.
> resolver ABI는 상위 Hardhat 프로젝트의 `contracts/*.sol` 원본 기준이다. **추측하지 말 것.**

---

## 1. 아키텍처 개요

백엔드 서버·DB 없이, 프론트엔드가 **내가 배포한** resolver·스키마를 직접 읽고 쓴다.

```text
[브라우저: Next.js + wagmi/viem]
   │ 읽기: resolver view 함수, EAS.getAttestation(uid)
   │ 쓰기: EAS.attest(request) (지갑 서명)
   │ 발견: EASSCAN GraphQL (UID 목록)
   ▼ JSON-RPC (Sepolia)
[EAS.sol 0xC267…815e] ──onAttest──▶ [내가 배포한 resolver (.env.local)]
[SchemaRegistry 0x0a7E…50D0]  (스키마 조회용)
```

## 2. 저장소 구조

이 스펙 세트가 있는 폴더가 앱 루트다(하위에 `frontend/`를 또 만들지 않는다).

```text
<앱 루트>/
├── app/
│   ├── layout.tsx            # App Shell(Header/Footer) + Providers
│   ├── providers.tsx         # WagmiProvider + QueryClientProvider ("use client")
│   ├── page.tsx              # 자격 확인 → 후보 선택 → 투표
│   ├── results/page.tsx         # tally 실시간 집계 (지갑 불필요)
│   ├── admin/page.tsx           # 주최자: 특정 주소에 자격 증명 발급 (F8)
│   └── globals.css           # DESIGN_SYSTEM 토큰을 Tailwind @theme 로
├── components/               # docs/DESIGN_SYSTEM.md 4절 참조
├── lib/
│   ├── contracts.ts          # Tier 1 상수 + Tier 2·3 env + ABI — 단일 진입점
│   ├── wagmi.ts              # Sepolia 체인 + injected 커넥터
│   ├── errors.ts             # revert/거절 → 사람이 읽을 메시지
│   ├── format.ts             # 주소·UID 축약, wei→ETH, 시각 포맷
│   └── hooks.ts              # useMounted, useWalletGate
├── scripts/verify-chain.mts  # pnpm verify:chain
└── .env.example              # NEXT_PUBLIC_* (Tier 2·3)
```

## 3. 상수와 환경변수 (lib/contracts.ts) ★ 이 랩의 핵심 차이

```text
   판단 기준: 그 값을 "누가" 만드는가?

   [Tier 1] 네트워크·EAS가 만든 값 → 코드 상수 OK (모두 공용, 바뀌지 않는다)
     CHAIN_ID          11155111
     EAS_ADDRESS       0xC2679fBD37d54388Ce493F1DB75320D236e1815e
     SCHEMA_REGISTRY   0x0a7E2Ff54e76B8E6659aedc9103FB21c038050D0        ← EAS가 배포해 둔 공용 창고. 내가 배포하는 게 아니다
     SCHEMA_STR        스키마 문자열 (데이터 모델 = 설계)

   [Tier 2] 내가 배포·등록해서 나온 값 → 상수 금지, 반드시 .env.local
     NEXT_PUBLIC_VOTING_RESOLVER        ← 내가 배포 → 그때 나오는 주소
     NEXT_PUBLIC_ELIGIBILITY_SCHEMA_UID ← 내가 등록 → 그때 나오는 UID
     NEXT_PUBLIC_VOTE_SCHEMA_UID        ← 내가 등록 → 그때 나오는 UID

   [Tier 3] 내가 정한 정책값 → .env.local (검증·폴백용, 화면 표시는 온체인 조회값)
     NEXT_PUBLIC_ELECTION_ID            이번 선거 ID (자격·투표 데이터에 들어가는 값)
     NEXT_PUBLIC_CHOICES                후보 목록 — `choice값:표시명` 쉼표 구분
     NEXT_PUBLIC_ORGANIZER              (선택) 주최자 지갑 주소 — /admin 발급 UI 게이팅 (UI 정책, 온체인 강제 아님)
```

> **왜 Tier 2가 상수가 될 수 없나**: 스키마 UID는 `keccak(스키마문자열, resolver주소, revocable)`로 정해진다.
> resolver 주소는 배포할 때마다 달라지므로, 같은 스키마 문자열이라도 **사람마다 UID가 다르다**.
> 값이 비어 있으면 `lib/contracts.ts`가 즉시 에러를 던져(fail-fast) "배포 후 .env.local을 채우라"고 알린다.

`lib/contracts.ts`:

```ts
/**
 * 배포된 컨트랙트의 단일 진입점. 화면 코드는 주소·ABI·상수를 여기서만 import한다.
 * Tier 1(네트워크 고정) = 상수 / Tier 2·3(내 배포 산출물·정책) = .env.local
 */

// ── Tier 1: 네트워크가 고정한 값 ──
export const CHAIN_ID = 11155111 as const;                                     // Sepolia
export const EAS_ADDRESS = '0xC2679fBD37d54388Ce493F1DB75320D236e1815e' as const;
export const SCHEMA_REGISTRY = '0x0a7E2Ff54e76B8E6659aedc9103FB21c038050D0' as const;

// ── Tier 2: 내 배포·등록 산출물 (.env.local) ──
function req(name: string, v?: string): `0x${string}` {
  if (!v) throw new Error(`${name} 가 비어 있습니다. Hardhat 실습에서 배포·등록한 값을 .env.local 에 채우세요.`);
  return v as `0x${string}`;
}

/** VotingResolver 배포 주소 */
export const VOTING_RESOLVER = req('NEXT_PUBLIC_VOTING_RESOLVER', process.env.NEXT_PUBLIC_VOTING_RESOLVER);

/** 자격 증명 스키마 (주최자가 발급, resolver 없음) */
export const ELIGIBILITY_SCHEMA_UID = req('NEXT_PUBLIC_ELIGIBILITY_SCHEMA_UID', process.env.NEXT_PUBLIC_ELIGIBILITY_SCHEMA_UID);
/** 투표 스키마 (resolver = VotingResolver) */
export const VOTE_SCHEMA_UID = req('NEXT_PUBLIC_VOTE_SCHEMA_UID', process.env.NEXT_PUBLIC_VOTE_SCHEMA_UID);

/** Tier 1 — 데이터 모델(설계값). 등록할 때 쓴 문자열과 정확히 같아야 한다. */
export const ELIGIBILITY_SCHEMA_STR = 'string electionId,bool eligible';
/** Tier 1 — 데이터 모델(설계값). 등록할 때 쓴 문자열과 정확히 같아야 한다. */
export const VOTE_SCHEMA_STR = 'string electionId,uint8 choice';

// ── Tier 3: 정책·표시값 (.env.local) ──
/** 이번 선거 ID (자격·투표 데이터에 들어가는 값) */
export const ELECTION_ID = process.env.NEXT_PUBLIC_ELECTION_ID ?? 'E1';
/** 후보 목록 — `choice값:표시명` 쉼표 구분 */
export const CHOICES = process.env.NEXT_PUBLIC_CHOICES ?? '0:기호1 후보,1:기호2 후보';
/** (선택) 주최자 지갑 주소 — /admin 발급 UI 게이팅용. 비우면 undefined (게이팅 없음). */
export const ORGANIZER: `0x${string}` | undefined =
  process.env.NEXT_PUBLIC_ORGANIZER && process.env.NEXT_PUBLIC_ORGANIZER.length > 0
    ? (process.env.NEXT_PUBLIC_ORGANIZER as `0x${string}`)
    : undefined;

export const ZERO_BYTES32 =
  '0x0000000000000000000000000000000000000000000000000000000000000000' as const;
export const NO_EXPIRATION = 0n;

export const EASSCAN_GRAPHQL = 'https://sepolia.easscan.org/graphql';
export const easscanAttestation = (uid: string) =>
  `https://sepolia.easscan.org/attestation/view/${uid}`;
export const easscanAddress = (a: string) => `https://sepolia.easscan.org/address/${a}`;
```

> **`NEXT_PUBLIC_*` 는 빌드 타임에 인라인된다.** `process.env[name]` 처럼 동적으로 접근하면 값이 안 들어온다.
> 반드시 위처럼 **정적으로** `process.env.NEXT_PUBLIC_XXX` 라고 쓴다.
> `req()` 는 값이 없으면 즉시 던진다(fail-fast) — 무음 실패보다 낫다.

### 스키마 데이터 인코딩 (viem)

```ts
import { encodeAbiParameters, decodeAbiParameters } from 'viem';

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
```

## 4. EAS ABI — 발급·이벤트·조회

### 4.1 attest ABI (+ 커스텀 에러)

```ts
export const EAS_ATTEST_ABI = [{
  type: 'function', name: 'attest', stateMutability: 'payable',
  inputs: [{ name: 'request', type: 'tuple', components: [
    { name: 'schema', type: 'bytes32' },
    { name: 'data', type: 'tuple', components: [
      { name: 'recipient', type: 'address' },
      { name: 'expirationTime', type: 'uint64' },
      { name: 'revocable', type: 'bool' },
      { name: 'refUID', type: 'bytes32' },
      { name: 'data', type: 'bytes' },
      { name: 'value', type: 'uint256' },
    ]},
  ]}],
  outputs: [{ name: '', type: 'bytes32' }],
},
// ★ 커스텀 에러를 ABI 에 함께 넣어야 viem 이 revert 를 "이름"으로 디코드한다.
//   없으면 raw revert 데이터만 남아 사람이 읽을 메시지로 못 바꾼다.
//   아래는 이 랩의 resolver 가 내는 에러 + EAS 공통 에러다.
{ type: 'error', name: 'NotEligible', inputs: [] },
{ type: 'error', name: 'WrongEligibilitySchema', inputs: [] },
{ type: 'error', name: 'EligibilityRevoked', inputs: [] },
{ type: 'error', name: 'AlreadyVoted', inputs: [] },
{ type: 'error', name: 'InvalidSchema', inputs: [] },
{ type: 'error', name: 'InvalidAttestation', inputs: [] },
{ type: 'error', name: 'InvalidExpirationTime', inputs: [] },
{ type: 'error', name: 'NotPayable', inputs: [] },
{ type: 'error', name: 'InsufficientValue', inputs: [] },
{ type: 'error', name: 'AccessDenied', inputs: [] },
] as const;
```

### 4.2 쓰기 호출

이 랩의 쓰기: **EAS.attest(vote 스키마, refUID = 내 자격 UID, value 0)**

```ts
const value = 0n;                      // 투표는 무료 (VotingResolver 는 payable 아님)
writeContract({
  address: EAS_ADDRESS, abi: EAS_ATTEST_ABI, functionName: 'attest',
  args: [{
    schema: <대상 스키마 UID>,           // .env.local 에서 온 값
    data: {
      recipient,
      expirationTime: NO_EXPIRATION,
      revocable: true,
      refUID: <이전/참조 증명 UID 또는 ZERO_BYTES32>,   // ★ 이 랩의 핵심
      data,                            // encodeAbiParameters 결과
      value,
    },
  }],
  value,                               // ★ msg.value — data.value 와 반드시 같은 변수
});
```

> **규칙**: `request.data.value`와 `msg.value`를 **같은 변수 하나**로 구성한다.
> 둘을 따로 계산하면 언젠가 어긋나고, 결제형 resolver라면 그 순간 revert된다.

> 쓰기 전 `simulateContract`를 거치면 조건이 틀렸을 때 **지갑 팝업 없이** 사유를 보여줄 수 있다(가스도 안 든다).
> 이 랩의 교육 목적(PRD F6)이 바로 이 지점에서 성립한다.

### 4.3 발급된 UID 얻기 (Attested 이벤트 파싱)

`attest`의 반환값은 UID지만 writeContract는 tx 해시를 준다 → **receipt 로그의 `Attested` 이벤트에서 파싱**.

원본(`IEAS.sol`)에서 확인한 시그니처:

```text
event Attested(address indexed recipient, address indexed attester, bytes32 uid, bytes32 indexed schemaUID);
→ uid 만 non-indexed 이므로 로그 data 에서 디코드된다.
```

```ts
export const EAS_ATTESTED_EVENT_ABI = [{
  type: 'event', name: 'Attested',
  inputs: [
    { name: 'recipient', type: 'address', indexed: true },
    { name: 'attester', type: 'address', indexed: true },
    { name: 'uid', type: 'bytes32', indexed: false },
    { name: 'schemaUID', type: 'bytes32', indexed: true },
  ],
}] as const;
// waitForTransactionReceipt → logs 중 address == EAS_ADDRESS 인 것을 decodeEventLog → args.uid
// 디코드 실패하는 로그는 EAS 의 다른 이벤트이므로 무시하고 계속 찾는다.
```

### 4.4 attestation 현재 상태 읽기 (getAttestation)

```ts
export const EAS_GET_ATTESTATION_ABI = [{
  type: 'function', name: 'getAttestation', stateMutability: 'view',
  inputs: [{ name: 'uid', type: 'bytes32' }],
  outputs: [{ type: 'tuple', components: [
    { name: 'uid', type: 'bytes32' }, { name: 'schema', type: 'bytes32' },
    { name: 'time', type: 'uint64' }, { name: 'expirationTime', type: 'uint64' },
    { name: 'revocationTime', type: 'uint64' },          // ★ 0 이면 유효, >0 이면 취소된 시각
    { name: 'refUID', type: 'bytes32' },                  // ★ 사슬 역순회의 열쇠
    { name: 'recipient', type: 'address' }, { name: 'attester', type: 'address' },
    { name: 'revocable', type: 'bool' }, { name: 'data', type: 'bytes' },
  ]}],
}] as const;
```

필드 순서는 `Common.sol`의 `struct Attestation`과 **정확히** 같아야 한다(위 순서가 원본과 일치한다).
`data`는 `decodeAbiParameters(<스키마 PARAMS>, data)`로 되돌린다.

### 4.5 revoke ABI (취소 기능이 있는 경우)

```ts
export const EAS_REVOKE_ABI = [{
  type: 'function', name: 'revoke', stateMutability: 'payable',
  inputs: [{ name: 'request', type: 'tuple', components: [
    { name: 'schema', type: 'bytes32' },
    { name: 'data', type: 'tuple', components: [
      { name: 'uid', type: 'bytes32' }, { name: 'value', type: 'uint256' },
    ]},
  ]}],
  outputs: [],
},
{ type: 'error', name: 'AccessDenied', inputs: [] },
{ type: 'error', name: 'AlreadyRevoked', inputs: [] },
{ type: 'error', name: 'Irrevocable', inputs: [] },
{ type: 'error', name: 'NotFound', inputs: [] },
{ type: 'error', name: 'InvalidRevocation', inputs: [] },
] as const;
// 취소는 발급한 지갑(attester)만 가능하고, value: 0n (가스만 소모)
```

## 5. 이 랩의 resolver 조회 ABI

이 앱이 읽는 함수:

| 함수 | 반환 | 용도 |
|---|---|---|
| `hasVoted(address)` | `bool` | 이 지갑이 이미 투표했는가 |
| `tally(uint8)` | `uint256` | 후보별 득표수 |
| `eligibilitySchema()` | `bytes32` | 이 resolver 가 인정하는 자격 스키마 UID (검증용) |

```ts
export const VOTING_RESOLVER_ABI = [
  { type: 'function', name: 'hasVoted', stateMutability: 'view',
    inputs: [{ name: '', type: 'address' }], outputs: [{ type: 'bool' }] },
  { type: 'function', name: 'tally', stateMutability: 'view',
    inputs: [{ name: '', type: 'uint8' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'eligibilitySchema', stateMutability: 'view',
    inputs: [], outputs: [{ type: 'bytes32' }] },
] as const;
```

> 이 ABI는 상위 Hardhat 프로젝트 `contracts/` 의 Solidity 원본과 일치해야 한다. 추측 금지.

## 6. 프론트엔드 설계 · 데이터 소스

| 페이지 | 데이터 소스 | 쓰기 액션 |
|---|---|---|
| `/` | 자격(EASSCAN+온체인)·hasVoted·tally | `EAS.attest(vote, refUID=자격UID)` |
| `/results` | `tally(0..N)` multicall | 없음 (지갑 불필요) |
| `/admin` | 발급 목록(EASSCAN+온체인, attester=주최자) | `EAS.attest(eligibility, recipient=유권자, eligible=true)` |

### 6.0 `/admin` — 자격 발급 (F8)

주최자가 특정 지갑에 자격을 발급한다. 투표 쓰기와 **같은 EAS.attest 흐름**을 재사용한다(스키마·데이터만 다르다):

```ts
// 인코딩: `string electionId,bool eligible`
const data = encodeAbiParameters(ELIGIBILITY_PARAMS, [ELECTION_ID, true]);
// attest: eligibility 스키마, recipient = 유권자, refUID = 0 (자격은 무엇도 참조하지 않는다)
writeContract({ address: EAS_ADDRESS, abi: EAS_ATTEST_ABI, functionName: 'attest', args: [{
  schema: ELIGIBILITY_SCHEMA_UID,
  data: { recipient: voter, expirationTime: 0n, revocable: true, refUID: ZERO_BYTES32, data, value: 0n },
}], value: 0n });
// account = 주최자 지갑(서명자). 발급 UID 는 vote 와 동일하게 Attested 이벤트에서 파싱.
```

> **신뢰 경계 주의**: eligibility 스키마는 resolver 가 없다(공용). 그래서 `simulate`/`attest` 는
> **발급자가 누구든** 통과한다 — 온체인은 발급자 신원을 검증하지 않는다. `NEXT_PUBLIC_ORGANIZER`
> 게이팅은 **UI 정책**일 뿐이며, 실제로는 누구나 자기 자격을 위조할 수 있다(steal-eligibility).
> 코드·화면·문서는 이 한계를 숨기지 않고 드러낸다. VotingResolver 가 강제하는 것은
> "자격의 recipient == 투표자 본인" · "이미 투표했는가" 뿐이다(발급자 신원은 아니다).

발급 목록: `discoverBySchema(ELIGIBILITY_SCHEMA_UID)` 로 UID 발견 → `getAttestation` multicall 로
온체인 상태 조회 → `attester == 주최자` · `electionId == ELECTION_ID` 로 필터(공용 스키마라 남의 발급도 섞여 온다).

### 6.1 왜 `eth_getLogs`를 쓰지 않는가 (중요 — 여기서 시간 낭비하지 말 것)

Sepolia 기본 public RPC(viem 기본값 = thirdweb)는 **`eth_getLogs`를 아예 거부한다**:

```text
❌ span=9,000 blocks   → Request exceeds defined limit.
❌ span=50,000 blocks  → Request exceeds defined limit.
❌ span=200,000 blocks → Request exceeds defined limit.
```

범위를 줄여도 통하지 않는다. 그래서 이벤트 스캔으로 목록을 만들 수 없다.

### 6.2 채택한 방식 — EASSCAN(발견) + 온체인(진실)

```text
① 발견: EASSCAN GraphQL — UID 목록만 얻는다 (CORS 허용됨. 브라우저에서 직접 호출 가능)

POST https://sepolia.easscan.org/graphql
{
  "query": "query Q($where: AttestationWhereInput) {
              attestations(where: $where, orderBy: { time: desc }, take: 50) { id }
            }",
  "variables": { "where": { "schemaId": { "equals": "<스키마 UID>" },
                            "attester":  { "equals": "<주소>" } } }
}
→ 응답의 attestations[].id 가 attestation UID.
   (recipient 로 찾을 땐 "recipient": { "equals": "<주소>" })

② 진실: 온체인에서 현재 상태를 다시 읽는다 (multicall 1회)

client.multicall({ contracts: uids.map(uid => ({
  address: EAS_ADDRESS, abi: EAS_GET_ATTESTATION_ABI, functionName: 'getAttestation', args: [uid],
})) })
→ revocationTime > 0 이면 취소됨. 인덱서 지연과 무관하게 항상 체인이 정답.
```

역할 분담이 곧 신뢰 경계다: **EASSCAN은 "무엇이 있는지"만 알려주고, "그것이 유효한지"는 체인이 답한다.**

### 6.3 공통 규칙

- 주소·ABI·상수는 `lib/contracts.ts` 한 곳에서만 import.
- 쓰기 상태는 Idle → Wallet Confirm → Pending → Success/Error 4단계로 표시.
- 쓰기 전 `simulateContract`로 revert를 먼저 잡는다.
- 하이드레이션: 지갑 상태는 클라이언트에서만 확정된다. 서버 렌더는 "미연결"로 두고,
  `useSyncExternalStore`로 mounted를 판별한다(**effect 안에서 setState 하면 lint가 막는다**).

## 7. 버전·환경

| 영역 | 선택 | 버전 |
|---|---|---|
| 프론트엔드 | Next.js(App Router) + TS strict | Next.js 16.2.10 / React 19.2.4 / TypeScript 5.9.3 |
| 지갑/체인 | wagmi + viem | wagmi 3.7.1 / viem 2.55.1 / @tanstack/react-query 5.101.2 |
| 스타일 | Tailwind CSS | 4.3.2 |
| 린트 | ESLint + eslint-config-next | 9.39.5 |
| 패키지 매니저 | pnpm | 11.9.0 |
| 런타임 | Node.js LTS | v24.16.0 |
| 체인 | Sepolia 11155111 | - |

`[실습 직전 확인]` 위 버전은 `EAS-Paid-Attest` 구현 시점 기준이다. 실제 설치본과 다르면 표를 고친다(lockfile이 진실).

tsconfig 필수 설정:

```jsonc
{
  "target": "ES2020",                 // ★ BigInt 리터럴(0n) 을 쓰려면 ES2020 이상
  "strict": true,
  "allowImportingTsExtensions": true  // scripts/verify-chain.mts 가 lib/contracts.ts 를 import 하려면 필요
}
```

`package.json` 스크립트(create-next-app이 안 만들어 주는 것):

```jsonc
"typecheck": "tsc --noEmit",
"verify:chain": "node --env-file-if-exists=.env.local scripts/verify-chain.mts"
```

## 8. 주요 대안 비교 (선택 근거)

| 결정 | 선택 | 기각한 대안 | 이유 |
|---|---|---|---|
| resolver·스키마 UID | **`.env.local` 주입** | 코드 상수 | 수강생마다 배포가 달라 상수가 성립하지 않는다(3절) |
| 발급 라이브러리 | **viem로 EAS ABI 직접 호출** | eas-sdk(ethers) | wagmi/viem 단일 스택, 번들 단순, lodash ESM 이슈 회피 |
| 지갑 스택 | **wagmi + viem** | ethers BrowserProvider 직접 | 훅 기반 상태관리, 표준 스타터와 일치 |
| UID 취득 | **Attested 이벤트 파싱** | 반환값 사용 | writeContract는 tx 해시만 반환 |
| 목록 | **EASSCAN GraphQL + getAttestation** | eth_getLogs 이벤트 스캔 | 기본 public RPC가 getLogs를 거부한다(6.1) |
| 상태 | **온체인 getAttestation** | EASSCAN 필드 | 인덱싱 지연 없이 즉시 반영. 체인이 진실 |
| revert 처리 | **simulate 선행 + 에러 이름 매핑** | 지갑에 그대로 보내기 | 팝업 전에 사유를 보여주고 가스를 아낀다 |

## 9. 위험·완화

| 위험 | 완화 |
|---|---|
| `.env.local` 미설정 → 무음 실패 | `req()` fail-fast + `pnpm verify:chain` |
| `.env.local` 값이 체인과 불일치(옛 배포) | `verify:chain` 이 resolver·스키마 대조 |
| 커스텀 에러가 raw revert로 노출 | ABI에 error 항목 → viem이 이름 디코드 → `lib/errors.ts` 한국어 매핑 |
| 기본 RPC가 `eth_getLogs` 거부 | 이벤트 스캔을 쓰지 않는다(6.1·6.2) |
| EASSCAN 장애·인덱싱 지연 | 상태는 항상 온체인 재조회. [새로고침] + EASSCAN 링크 폴백 |
| public RPC 레이트리밋 | 읽기 캐시(staleTime)·재시도, 필요 시 `NEXT_PUBLIC_SEPOLIA_RPC_URL` |
| Sepolia faucet 수급 | 소액 시연만. 실패 시 재시도 |

## 10. `pnpm verify:chain` 이 확인할 것

```text
- [ ] `VotingResolver.eligibilitySchema()` == `.env` 의 `NEXT_PUBLIC_ELIGIBILITY_SCHEMA_UID`
- [ ] vote 스키마의 resolver == `NEXT_PUBLIC_VOTING_RESOLVER`
- [ ] vote 스키마 문자열 == `string electionId,uint8 choice`
- [ ] eligibility 스키마 문자열 == `string electionId,bool eligible`
```

각 항목은 `.env.local` 값과 온체인 조회값을 대조한다. 하나라도 어긋나면 **화면을 만들기 전에** 잡아야 한다.

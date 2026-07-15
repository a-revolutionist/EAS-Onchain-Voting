# AGENTS.md — EAS 온체인 투표 프론트엔드

**Hardhat 실습(EAS_실습01_온체인투표_Voting.md)에서 내가 직접 배포·등록한** resolver + 스키마와 상호작용하는 프론트엔드를 만든다.
자격 증명을 가진 유권자가 1인 1표로 투표하고, 실시간 집계를 확인하는 웹앱.
컨트랙트는 이미 배포되어 있으므로 **이 저장소는 프론트엔드만** 만든다(컨트랙트 개발·배포 없음).

이 파일은 **이 저장소의 실행 규칙**만 담는다. 중복 금지 — 각 정보의 권위 파일:

| 질문 | 권위 파일 |
|---|---|
| 무엇을, 왜 만드는가 | `specs/PRD.md` |
| 어떤 구조·기술로 만드는가 | `specs/tech-spec.md` |
| 어떤 순서·기준으로 만드는가 | `specs/tasks.md` |
| 화면 톤·흐름·상태 | `docs/UI_UX_BRIEF.md`, `docs/UX_FLOW.md`, `docs/PAGE_SPEC.md`, `docs/DESIGN_SYSTEM.md` |

구현은 PRD → tech-spec → tasks → docs/ 순서로 읽고, tasks.md의 작업 순서대로 진행한다.

---

## 대상 컨트랙트 — 상수 금지, `.env.local` 에서 읽는다 ★

> **이 앱이 paid-attest 예제와 다른 점**: 대상 컨트랙트가 "공용 배포"가 아니라 **수강생이 각자 배포한 것**이다.
> 그래서 resolver 주소·스키마 UID를 코드 상수로 박으면 안 된다. 값의 출처에 따라 3단계로 나눈다.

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
     NEXT_PUBLIC_ORGANIZER              (선택) 주최자 지갑 주소 — /admin 발급 UI 게이팅용
```

> **주최자(NEXT_PUBLIC_ORGANIZER)는 온체인 역할이 아니라 UI 정책값이다.** eligibility 스키마는
> resolver 가 없어(공용) 발급자 신원을 체인에서 강제하지 않는다. `/admin` 은 이 값으로 발급 버튼을
> 게이팅할 뿐, 실제로는 누구나 자기 자격을 위조할 수 있다(= steal-eligibility 교육 포인트). 비우면
> 게이팅 없이 연결된 지갑으로 발급을 시도할 수 있다.

> **왜 Tier 2가 상수가 될 수 없나**: 스키마 UID는 `keccak(스키마문자열, resolver주소, revocable)`로 정해진다.
> resolver 주소는 배포할 때마다 달라지므로, 같은 스키마 문자열이라도 **사람마다 UID가 다르다**.
> 값이 비어 있으면 `lib/contracts.ts`가 즉시 에러를 던져(fail-fast) "배포 후 .env.local을 채우라"고 알린다.

`.env.example` (이 값들을 `.env.local` 로 복사해 채운다):

```bash
# 이 파일을 .env.local 로 복사한 뒤 값을 채운다.   cp .env.example .env.local
# .env.local 은 커밋하지 않는다. 브라우저에 그대로 노출되므로 비밀키는 절대 넣지 않는다.

# ── (선택) Sepolia RPC — 비우면 viem 기본 public RPC 사용 ──
NEXT_PUBLIC_SEPOLIA_RPC_URL=

# ── Tier 2: Hardhat 실습에서 배포·등록해야 나오는 값 (사람마다 다르다) ──
#    실습 EAS_실습01_온체인투표_Voting.md 의 .env 에 채웠던 값을 그대로 옮긴다.
NEXT_PUBLIC_VOTING_RESOLVER=            # VotingResolver 배포 주소 (PART 4-2)
NEXT_PUBLIC_ELIGIBILITY_SCHEMA_UID=            # 자격 증명 스키마 (주최자가 발급, resolver 없음) (PART 4-1)
NEXT_PUBLIC_VOTE_SCHEMA_UID=            # 투표 스키마 (resolver = VotingResolver) (PART 4-3)

# ── Tier 3: 정책·표시값 ──
NEXT_PUBLIC_ELECTION_ID=E1   # 이번 선거 ID (자격·투표 데이터에 들어가는 값)
NEXT_PUBLIC_CHOICES=0:기호1 후보,1:기호2 후보   # 후보 목록 — `choice값:표시명` 쉼표 구분
```

> Hardhat 실습의 **배포 출력이 곧 이 앱의 입력**이다:
> ```text
> [Hardhat 실습]  배포·등록 → .env 에 채움 ─┐
>                                          └─▶ [프론트엔드] .env.local 에 같은 값을 NEXT_PUBLIC_ 로
> ```

### 이 앱이 읽는 resolver 함수

| 함수 | 반환 | 용도 |
|---|---|---|
| `hasVoted(address)` | `bool` | 이 지갑이 이미 투표했는가 |
| `tally(uint8)` | `uint256` | 후보별 득표수 |
| `eligibilitySchema()` | `bytes32` | 이 resolver 가 인정하는 자격 스키마 UID (검증용) |

### 페이지

| 경로 | 이름 | 하는 일 |
|---|---|---|
| `/` | 투표 | 자격 확인 → 후보 선택 → 투표 |
| `/results` | 결과 | tally 실시간 집계 (지갑 불필요) |
| `/admin` | 관리자 | 주최자가 특정 주소에 자격 증명 발급 (EAS.attest, eligibility 스키마) |

## 기술 스택 (검증된 조합 — 이 버전으로 시작한다)

| 영역 | 선택 | 버전 |
|---|---|---|
| 프론트엔드 | Next.js(App Router) + TypeScript strict | Next.js 16.2.10 / React 19.2.4 / TS 5.9.3 |
| 지갑/체인 | wagmi + viem (인젝티드 커넥터) | wagmi 3.7.1 / viem 2.55.1 / @tanstack/react-query 5.101.2 |
| 스타일 | Tailwind CSS (DESIGN_SYSTEM 토큰을 `@theme`로) | Tailwind CSS 4.3.2 |
| 린트 | ESLint (eslint-config-next) | ESLint 9.39.5 |
| 인코딩 | viem `encodeAbiParameters` + EAS ABI 직접 호출 (eas-sdk 불필요) | - |
| 패키지 매니저 / 런타임 | pnpm / Node.js LTS | pnpm 11.9.0 / Node v24.16.0 |
| 체인 | Sepolia(11155111) 단일 | - |

> 실제 설치 버전이 이 표와 다르면 **표를 고친다**(lockfile이 진실). tech-spec 7절도 함께 갱신한다.
> 이 버전들은 `EAS-Paid-Attest` 구현에서 검증된 조합이다 `[실습 직전 확인]`.

### wagmi 3 주의 (v2와 다르다)

```text
- useAccount 는 useConnection 의 별칭이다.
- useWriteContract 의 writeContract/writeContractAsync 는 deprecated → mutate/mutateAsync 를 쓴다.
- 여러 단계(simulate → write → receipt)를 한 함수로 묶을 땐 useConfig + wagmi/actions 가 더 깔끔하다.
```

## 명령

| 목적 | 명령 | 비고 |
|---|---|---|
| 의존성 설치 | `pnpm install` | approve-builds에서 빈 Enter 금지(아래 함정) |
| 개발 서버 | `pnpm dev` | http://localhost:3000 |
| 린트 / 타입체크 / 빌드 | `pnpm lint` / `pnpm typecheck` / `pnpm build` | `typecheck`는 직접 추가해야 한다(`tsc --noEmit`) |
| 대상 컨트랙트 재확인 | `pnpm verify:chain` | T3에서 생성. `.env.local` 값이 체인과 맞는지 확인 |
| Vercel 배포(선택) | — | 마지막 태스크. `NEXT_PUBLIC_*` 를 대시보드에도 등록. **배포 전 사람 확인** |

## 디렉터리 구조

이 스펙 세트가 있는 폴더가 곧 **Next.js 앱 루트**다. 하위에 `frontend/`를 또 만들지 않는다.

```text
<앱 루트>/                   # AGENTS.md · specs/ · docs/ 가 여기 있다
├── app/
│   ├── layout.tsx           # App Shell(Header/Footer) + Providers
│   ├── providers.tsx        # WagmiProvider + QueryClientProvider ("use client")
│   ├── page.tsx               # 자격 확인 → 후보 선택 → 투표
│   ├── results/page.tsx       # tally 실시간 집계 (지갑 불필요)
│   ├── admin/page.tsx         # 주최자: 특정 주소에 자격 증명 발급 (F8)
│   └── globals.css          # DESIGN_SYSTEM 토큰을 Tailwind @theme 로
├── components/              # docs/DESIGN_SYSTEM.md 4절의 컴포넌트들
├── lib/
│   ├── contracts.ts         # Tier 1 상수 + Tier 2·3 env 로딩 + ABI — 단일 진입점
│   ├── wagmi.ts             # Sepolia 체인 + injected 커넥터
│   ├── errors.ts            # revert/거절 → 사람이 읽을 메시지 매핑
│   ├── format.ts            # 주소·UID 축약, wei→ETH, 시각 포맷
│   └── hooks.ts             # useWalletGate — 연결/네트워크 상태와 "왜 못 하는지"
├── scripts/verify-chain.mts # pnpm verify:chain
├── .env.example             # NEXT_PUBLIC_* (Tier 2·3)
├── package.json             # pnpm 독립 프로젝트
└── pnpm-workspace.yaml      # allowBuilds 고정 (approve-builds 함정 회피)
```

상위 저장소(Hardhat 백엔드)의 `.env`(PRIVATE_KEY 포함)는 **읽지도 복사하지도 않는다.**
필요한 값은 사람이 `.env.local` 에 직접 옮겨 적는다(공개 가능한 주소·UID만).

## 컨벤션

- TypeScript strict, `any` 금지. 주소·ABI·UID import는 `lib/contracts.ts` 경유만 허용.
- 비밀키를 프론트엔드에 두지 않는다. 서명은 사용자 지갑이 한다. 공개 값만 `NEXT_PUBLIC_*`.
- 모든 쓰기 버튼은 상태 4단계(Idle → Wallet Confirm → Pending → Success/Error)를 표시한다.
- 쓰기 전에 `simulateContract`로 revert를 먼저 잡는다 → 지갑 팝업 없이 사유를 보여주고 가스도 아낀다.
- 버튼이 비활성이면 **왜 비활성인지 항상 옆에 쓴다**(docs/UI_UX_BRIEF P2).
- raw revert 문자열을 사용자에게 노출하지 않는다. `lib/errors.ts`가 사람이 읽을 메시지로 바꾼다.
- 되돌릴 수 없는 액션(revoke)은 **2단계 확인**을 거친다.
- 커밋: `type(scope): 요약` — feat / fix / docs / chore / refactor.

## 신뢰 경계

```text
[브라우저]                  ← 자격 여부를 UI가 판정하지 않는다. 표시·경고만.
        │ 서명된 attest(vote, refUID=자격UID)
        ▼
[EAS.sol]                  ← attestation 기록 + resolver 호출
        │ onAttest
        ▼
[VotingResolver]           ← 자격 유효? 본인 것? 이미 투표? → 아니면 revert
                              통과 시 hasVoted=true, tally[choice]+=1 (상태 변경)
```

## 금지 사항

- 컨트랙트 배포·수정 금지(Hardhat 실습에서 이미 배포됨). 스키마 재등록 금지 — `.env.local` 의 UID를 그대로 쓴다.
- **resolver 주소·스키마 UID를 코드에 하드코딩 금지** — 사람마다 다른 값이다(위 Tier 2).
- Sepolia 외 체인 지원 추가 금지(v1). 메인넷 금지.
- 개인키·니모닉·RPC 키를 저장소·로그·문서에 두지 않는다. `.env.local`은 `NEXT_PUBLIC_*`만, 커밋 금지(`.env.example`만).
- 범위 밖 기능(offchain 서명, 다른 스키마, **자체 인덱서**/백엔드 DB) 구현 금지 → PRD 7절 참조.
  - EASSCAN GraphQL **조회**는 허용된다(우리가 인덱서를 운영하는 게 아니라 EASSCAN을 직접 읽는 것).
- **판정은 UI가 하지 않는다.** UI는 경고만 하고 resolver가 거절한다(PRD F6).
- specs/·docs/ 문서와 코드가 어긋난 채 진행 금지 — 발견 즉시 문서부터 갱신.

## 알려진 함정 (실제로 부딪힌 것들 — 그대로 밟지 말 것)

- **`pnpm approve-builds` 빈 Enter 금지.** 빈 Enter를 치면 빌드 스크립트가 false로 고정된다.
  `create-next-app`은 `pnpm-workspace.yaml`에 `ignoredBuiltDependencies`로 이 상태를 만들어 놓는다.
  → 대화형 프롬프트 대신 `pnpm-workspace.yaml`에 명시한다:
  ```yaml
  allowBuilds:
    sharp: true
    unrs-resolver: true
  ```
- **`create-next-app`은 비어 있지 않은 폴더를 거부한다.** 허용 목록에 `docs`는 있지만 `specs`·`AGENTS.md`는 없다.
  → 임시 폴더에 스캐폴딩한 뒤 산출물만 앱 루트로 옮긴다(스펙 문서는 건드리지 않는다).
- **기본 public RPC는 `eth_getLogs`를 거부한다.** viem의 Sepolia 기본 RPC(thirdweb)는
  `Request exceeds defined limit`로 응답한다. 블록 범위를 줄여도 동일하다.
  → 목록은 이벤트 스캔이 아니라 **EASSCAN GraphQL(발견) + 온체인 `getAttestation`(진실)**으로 만든다. tech-spec 6절.
- **`next build` 후 `next dev`를 돌리면 500이 난다.** `.next/`에 프로덕션 산출물이 남아
  `Could not find the module ... in the React Client Manifest` 에러가 난다.
  → `rm -rf .next` 후 다시 띄운다. **dev 서버가 떠 있는 상태에서 `.next`를 지우면 그 서버가 깨진다** — 서버를 먼저 끈다.
- **`tsc --noEmit`은 incremental 캐시를 쓴다.** tsconfig의 `target`을 바꿨는데도 옛 에러가 계속 나오면
  `rm -f tsconfig.tsbuildinfo` 후 다시 돌린다.
- **BigInt 리터럴(`0n`)을 쓰려면 `target: ES2020` 이상**이어야 한다. create-next-app 기본값은 ES2017이라 실패한다.
- **effect 안에서 setState 하면 lint가 막는다**(React 19 `react-hooks/set-state-in-effect`).
  하이드레이션용 `mounted` 플래그는 `useSyncExternalStore`로 만든다.
- **`app/` 아래 `_`로 시작하는 폴더는 라우팅되지 않는다**(Next private folder → 404).
- **`.env.local` 값은 빌드 타임에 인라인된다.** `process.env[변수명]` 처럼 동적으로 접근하면 값이 안 들어온다.
  반드시 `process.env.NEXT_PUBLIC_XXX` 처럼 **정적으로** 쓴다.
- eas-sdk를 쓰지 않는다(브라우저는 viem로 EAS ABI 직접 호출). lodash ESM 이슈도 함께 사라진다.
- 발급 성공 UID는 트랜잭션 receipt의 `Attested` 이벤트에서 파싱한다(반환값은 tx 해시라 UID가 아님). tech-spec 4.4.
- Vercel 배포 시 lockfile 불일치 가능 → `pnpm install --no-frozen-lockfile` + Framework Preset "Next.js" 수동 선택,
  Root Directory를 앱 루트로. `NEXT_PUBLIC_*` 환경변수를 **Vercel 대시보드에도** 넣어야 한다.

## 작업 방식

```text
tasks.md 첫 미완료 작업 선택
   └─▶ 성공 기준·검증 명령 확인
         └─▶ 구현 (해당 작업 범위 밖 코드 수정 금지)
               └─▶ pnpm lint && pnpm typecheck && pnpm build
                     └─▶ 작업별 검증(수동 화면 확인 포함)
                           ├─ 실패: 수정 후 재검증
                           └─ 성공: 진행 로그에 근거 1줄 → 체크 → 다음 작업
```

- 한 번에 한 작업만. 막히면 추측 말고 무엇이 모호한지 구체적으로 질문한다.
- **ABI·이벤트 시그니처를 추측하지 않는다.** eas-contracts 원본(`IEAS.sol`·`EAS.sol`·`Common.sol`)에서 확인한다.
  이 저장소의 resolver ABI는 상위 Hardhat 프로젝트의 `contracts/*.sol` 원본에서 확인한다.
- 지갑 없이 검증할 수 있는 것은 지갑 없이 검증한다: `simulateContract`(eth_call)로 성공/실패 경로를
  ETH 소모 없이 확인할 수 있다.
- 멈추고 사람 확인이 필요한 경우: 스펙 충돌, 스키마/정책 변경 필요, 퍼블릭 배포 직전.

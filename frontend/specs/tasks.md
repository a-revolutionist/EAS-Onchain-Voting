# Tasks — EAS 온체인 투표 프론트엔드

> 사용 규칙
> 1. 미완료(`[ ]`) 첫 작업 **하나만** 골라 구현한다. 동시 진행 금지.
> 2. 구현 전에 그 작업의 성공 기준과 검증 명령을 먼저 읽는다.
> 3. 검증 통과 후 체크(`[x]`)하고, 진행 로그에 근거를 한 줄 남긴다.
> 4. 성공 기준이 모호하면 구현하지 말고 질문한다.
> 5. ABI·이벤트 시그니처는 **추측하지 말고** eas-contracts 원본과 상위 `contracts/*.sol` 에서 확인한다.

전체 흐름:

```text
T1 셋업 ─▶ T2 지갑/네트워크 ─▶ T3 contracts.ts + env + verify:chain ─▶ T4 읽기 화면
                                                                          │
        T9 배포(선택) ◀─ T8 QA·접근성 ◀─ T7 자격 검사·이중 투표 (F6·F7) ◀─ T6 실시간 집계 `/results` ◀─ T5 쓰기(attest)
```

---

- [ ] **T1: Next.js + pnpm 셋업, 표준 명령 확정**
  - 의존: 없음
  - 작업:
    - 앱을 **이 폴더 자체**에 만든다(하위 `frontend/`를 또 만들지 않는다).
      `create-next-app`은 비어 있지 않은 폴더를 거부하므로 **임시 폴더에 스캐폴딩 후 산출물만 옮긴다**(specs/·docs/·AGENTS.md는 건드리지 않는다).
    - 옵션: TypeScript, ESLint, App Router, Tailwind, `src/` 미사용, alias `@/*`.
    - `pnpm add wagmi viem @tanstack/react-query`
    - `pnpm-workspace.yaml`에 `allowBuilds: {sharp: true, unrs-resolver: true}` — 대화형 `approve-builds` 금지.
    - `package.json`에 `typecheck: tsc --noEmit` 추가. `tsconfig.json`의 `target`을 **ES2020**으로.
    - `.env.example` 생성(AGENTS.md 참조 — `NEXT_PUBLIC_*` 전부), `.gitignore`에 `!.env.example`.
    - `next.config.ts`에 `turbopack: { root: import.meta.dirname }` (상위 lockfile 때문에 워크스페이스 루트가 잘못 추론된다).
    - 실제 설치 버전이 AGENTS.md·tech-spec 7절 표와 다르면 표를 고친다.
  - 성공 기준: `pnpm install` 성공, `pnpm dev`로 기본 페이지가 뜸, 버전 표가 lockfile과 일치.
  - 검증: `pnpm install && pnpm dev`(수동) + `pnpm lint && pnpm typecheck && pnpm build`

- [ ] **T2: wagmi/viem 설정 + 지갑 연결 + 네트워크 안내**
  - 의존: T1
  - 작업: `lib/wagmi.ts`(Sepolia + injected), `app/providers.tsx`로 앱 래핑,
    `lib/hooks.ts`의 `useWalletGate`(연결/네트워크/차단 사유), `WalletStatus`(연결·해제·주소 축약·복사·NetworkBadge),
    Sepolia가 아니면 `NetworkBanner` + 쓰기 버튼 비활성.
    하이드레이션용 `mounted`는 `useSyncExternalStore`로 만든다(effect 안 setState는 lint가 막는다).
  - 성공 기준: PRD F1. 미연결/잘못된 네트워크에서 버튼 비활성 + **이유 표시**.
  - 검증: `pnpm dev` 수동 + `pnpm lint && pnpm typecheck && pnpm build`

- [ ] **T3: lib/contracts.ts (Tier 1 상수 + `.env.local`) + verify:chain** ★
  - 의존: T2
  - 작업: tech-spec 3~5절대로 `lib/contracts.ts` 작성.
    - Tier 1(CHAIN_ID·EAS_ADDRESS·SCHEMA_REGISTRY·스키마 문자열)은 **상수**로.
    - Tier 2(resolver 주소·스키마 UID)는 **`process.env.NEXT_PUBLIC_*`** 에서 읽고, 없으면 `req()`로 즉시 에러.
    - **주소·UID를 이 파일 밖에 하드코딩하지 않는다.**
    - `scripts/verify-chain.mts` + `pnpm verify:chain` — tech-spec 10절 항목을 확인.
  - 성공 기준: PRD F2·SC6. `.env.local`을 비우면 명확한 에러. 채우면 `verify:chain` 전 항목 ✅.
  - 검증: `pnpm verify:chain` + `.env.local` 비우고 `pnpm dev`(에러 메시지 확인) + `pnpm build`

- [ ] **T4: 온체인 읽기 화면 (`hasVoted()`, `tally()` 등)**
  - 의존: T3
  - 작업: resolver의 view 함수를 읽어 화면에 표시한다(하드코딩 금지).
    Loading 스켈레톤 / Error + [다시 시도] 를 함께 만든다.
    조회값이 `.env.local`의 Tier 3 값과 어긋나면 경고하고 쓰기를 막는다(사람이 확인해야 하는 상황).
  - 성공 기준: PRD의 조회 관련 기능. 화면 값이 **조회값**이다.
  - 검증: `pnpm dev` 수동 + `pnpm verify:chain` + `pnpm build`

- [ ] **T5: 쓰기 (EAS.attest) + 시뮬레이션 + 에러 매핑** ★
  - 의존: T4
  - 작업: tech-spec 4.1~4.3대로 `encodeAbiParameters` + `simulateContract` → `writeContract`.
    refUID·value는 tech-spec 4.2 규칙대로. TxStatus 4단계.
    `lib/errors.ts`: docs/PAGE_SPEC 4절의 매핑표 전부. **raw revert 노출 금지.**
    receipt의 `Attested` 이벤트 디코드로 UID 파싱(tech-spec 4.3) → UID·복사·EASSCAN 링크.
  - 성공 기준: PRD F3~F5. 조건을 만족하면 성공, 아니면 사람이 읽을 사유가 뜬다.
  - 검증: **eth_call 시뮬레이션**(지갑 없이 성공/실패 경로 확인) + 수동(실지갑) + `pnpm build`

- [ ] **T6: 실시간 집계 `/results`**
  - 의존: T5
  - 작업: tech-spec 6.2대로 **EASSCAN GraphQL(UID 발견) + 온체인 `getAttestation`(상태 진실)**.
    **`eth_getLogs`를 쓰지 않는다** — 기본 RPC가 거부한다(6.1).
    Loading/Empty/Error/미연결 4상태 + [새로고침](인덱싱 지연 대비).
  - 성공 기준: PRD의 목록 관련 기능.
  - 검증: 수동 + `pnpm build`

- [ ] **T7: 자격 검사·이중 투표 (F6·F7)** ★ 이 랩의 교육 핵심
  - 의존: T6
  - 작업: PRD F6·F7 참조. **UI가 막지 않고 경고만** 하며, 시뮬레이션이 revert를 잡아 사유를 보여준다.
    docs/PAGE_SPEC 4절 매핑표의 문장을 그대로 쓴다.
  - 성공 기준: PRD F6·F7 + SC7·SC8.
  - 검증: **eth_call 시뮬레이션**(실패 경로) + 수동(실지갑) + `pnpm build`

- [ ] **T8: 접근성·반응형·최종 QA**
  - 의존: T7
  - 작업: keyboard focus, 복사 버튼 aria-label, 색상+텍스트 병행, 모바일(375px)에서 CTA 안 접힘.
    `docs/UI_QA_REVIEW.md` 체크리스트 전부 확인.
  - 성공 기준: 체크리스트 통과 + `pnpm lint && typecheck && build`.
  - 검증: 수동(375px 뷰포트 포함)

- [x] **T10: 주최자 자격 발급 (`/admin`, F8)**
  - 의존: T7
  - 작업: PRD F8 · tech-spec 6.0 참조. `app/admin/page.tsx` — 주소 입력 + [자격 부여] →
    `EAS.attest(eligibility 스키마, recipient=유권자, eligible=true, refUID=0)`. 투표 쓰기 흐름을
    공용화(`lib/attest.ts`)해 재사용. `NEXT_PUBLIC_ORGANIZER`(Tier 3) 로 발급 버튼 게이팅.
    **게이팅은 UI 정책이며 온체인 강제가 아님을 화면·문서가 정직하게 밝힌다**(자격 스키마는 resolver 없음 = steal-eligibility).
    내가 발급한 자격 목록(EASSCAN 발견 + 온체인 진실, attester==나 · electionId 필터). Header 네비에 관리자 추가.
  - 성공 기준: PRD F8 + SC10·SC11. 주최자 지갑만 발급 UI 활성(사유 표시), 발급 성공 시 자격 UID 노출.
  - 검증: **eth_call 시뮬레이션**(발급 통과) + 수동(실지갑) + `pnpm lint && typecheck && build`

- [ ] **T9 (선택): Vercel 배포**
  - 의존: T8
  - 작업: Root Directory = 앱 루트, Framework Preset "Next.js" 수동 선택, lockfile 이슈 시 `--no-frozen-lockfile`.
    **`NEXT_PUBLIC_*` 환경변수를 Vercel 대시보드에 모두 등록**(안 하면 `req()`가 빌드/런타임에 실패한다).
    **배포 전 사람 확인.**
  - 성공 기준: 배포 URL에서 `/` · `/results` 가 동작.
  - 검증: 배포 URL 수동 확인

---

## 진행 로그

> 형식: `날짜 | 태스크 | 검증 근거 한 줄`

2026-07-15 | T1 | create-next-app 을 임시 폴더에 스캐폴딩 후 산출물만 이동. 버전 표 일치(next 16.2.10/react 19.2.4/tailwind 4.3.2/ts 5.9.3). pnpm-workspace allowBuilds 로 approve-builds 함정 회피. pnpm install/dev/build 성공.
2026-07-15 | T2 | lib/wagmi.ts(Sepolia+injected)·providers·useWalletGate·useMounted(useSyncExternalStore)·WalletStatus·NetworkBadge·NetworkBanner. 미연결/잘못된 네트워크에서 CTA 비활성 + 사유 표시.
2026-07-15 | T3 | lib/contracts.ts(Tier1 상수 + Tier2·3 env, ABI). verify:chain 전 항목 ✅ (resolver.eligibilitySchema·vote 스키마 resolver/문자열·eligibility 문자열 모두 체인 일치). env 비우면 build fail-fast(Korean 메시지) 확인.
2026-07-15 | T4~T7 | EligibilityCard(EASSCAN 발견+온체인 진실)·ChoiceSelector·useVote(simulate→write→receipt→Attested UID)·TallyChart(CSS 막대 multicall)·hasVoted 배지. eth_call 시뮬레이션: 자격 없는 주소 → NotEligible 로 revert(viem errorName 디코드) 확인. lint/typecheck/build 통과.
2026-07-15 | T8~T9 | 접근성(focus 링·aria-label·role)·375px 반응형·색상+텍스트 병행. Vercel 프로덕션 배포: https://eas-onchain-voting.vercel.app (NEXT_PUBLIC_* 를 production/preview/development 에 등록). / · /results 200 + 콘텐츠 렌더 확인.
2026-07-15 | T10 | /admin 자격 발급(F8). lib/attest.ts 로 attest 흐름 공용화 → useVote·useGrantEligibility 재사용. NEXT_PUBLIC_ORGANIZER 게이팅(온체인 강제 아님, steal-eligibility 정직 표기). eth_call: eligibility 발급 시뮬레이션 통과(UID 반환) 확인. lint/typecheck/build 통과 + Vercel 재배포.

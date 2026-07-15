<!--
이 문서는 minimal 스타터의 PRD/tech-spec/tasks/AGENTS 규칙과 호환되도록 작성되었다.
대상은 Hardhat 실습에서 내가 직접 배포한 resolver + 스키마다(주소·UID 는 .env.local).
컨트랙트 권한·조건·보안 규칙은 specs/PRD.md, specs/tech-spec.md, AGENTS.md가 우선한다.
-->
# UI 구현 태스크 (Phase 단위) — EAS 온체인 투표 (minimal)

> 단계별 UI 구현 지시서.
> `specs/tasks.md`를 대체하지 않는다. 프론트엔드 UI 완성도에만 적용한다.

---

## 실행 규칙

```text
1. AGENTS.md → specs/PRD.md → specs/tech-spec.md → specs/tasks.md → docs/*.md 순서로 읽는다.
2. 한 번에 한 Phase만 구현한다.
3. 컨트랙트는 이미 배포됨 — 주소·UID 는 .env.local 에서 읽는다. 코드에 하드코딩하지 않는다.
4. 범위 밖 기능(offchain, 다른 스키마, 자체 인덱서)을 추가하지 않는다.
5. ABI·이벤트 시그니처를 추측하지 않는다 — eas-contracts 원본과 상위 contracts/*.sol 에서 확인한다.
6. 구현 전 계획을 먼저 정리한다.
7. 구현 후 변경 파일·검증 명령·확인할 화면을 기록한다.
```

---

## Phase UI-0 — 현재 UI 분석
```text
- 프레임워크·라우팅·스타일링 방식 확인
- lib/contracts.ts 의 상수·env·ABI 가 tech-spec 3~5절과 일치하는지 확인
  ★ 주소·UID 가 상수로 박혀 있으면 즉시 지적 (.env.local 로 가야 한다)
- PRD F1~F7 중 구현된 항목 표시
- 부족한 상태: loading / empty / error / disabled / env 미설정 확인
출력: 현재 구조 요약 + 개선 우선순위 TOP 10 (변경 없이 보고만)
```

## Phase UI-1 — Minimal Design System 적용
```text
- 전역 컬러/타이포/spacing 정리 (DESIGN_SYSTEM 토큰을 Tailwind @theme 로)
- Button(Primary/Secondary/Ghost/Danger) / TxStatus / Input 정리
- Page container(560~640px 중앙) 정리
성공 기준: 모든 화면이 같은 visual language, 버튼/입력 중복 구현 없음, 모바일 padding 정상.
```

## Phase UI-2 — App Shell / Wallet UX
```text
- Header / Navigation / WalletStatus / NetworkBadge / NetworkBanner
- Sepolia 아님 → Switch 안내 배너 + 쓰기 버튼 비활성 (+ 이유 표시)
- 주소 복사 UX
- 하이드레이션: useSyncExternalStore 로 mounted 판별 (effect 안 setState 금지 — lint 가 막는다)
- env 미설정 화면 (PAGE_SPEC 1절)
성공 기준: 연결 전/후 상태 명확, 잘못된 네트워크에서 비활성 + 사유, 복사 동작, env 비면 명확한 안내.
```

## Phase UI-3 — 자격 증명 화면
```text
EligibilityCard(EASSCAN 발견 + 온체인 진실), Loading/없음/취소됨 3상태
성공 기준: 위 내용이 화면에서 확인된다 + pnpm lint && typecheck && build.
```

## Phase UI-4 — 투표 (F3·F6)
```text
ChoiceSelector + [투표하기]. refUID 자동 주입. 자격 없어도 막지 않고 경고만 → NotEligible 을 시뮬레이션이 잡는다
성공 기준: 위 내용이 화면에서 확인된다 + pnpm lint && typecheck && build.
```

## Phase UI-5 — 실시간 집계 (F5)
```text
`/results` tally multicall + CSS 막대. 지갑 없이 열림
성공 기준: 위 내용이 화면에서 확인된다 + pnpm lint && typecheck && build.
```

## Phase UI-6 — 이중 투표 표시 (F7)
```text
hasVoted 조회 → "이미 투표함" 배지. 버튼은 막지 않는다
성공 기준: 위 내용이 화면에서 확인된다 + pnpm lint && typecheck && build.
```

## Phase UI-6.5 — 주최자 자격 발급 (/admin, F8)
```text
- app/admin/page.tsx: 주소 입력 + [자격 부여] → EAS.attest(eligibility, recipient=유권자, eligible=true)
- 주최자 확인 카드: NEXT_PUBLIC_ORGANIZER 게이팅(주최자/비주최자/미설정). 게이팅은 UI 정책임을 각주로 밝힌다.
- 투표 쓰기와 같은 흐름 재사용(simulate→write→receipt→Attested UID). TxStatus 카피만 발급용으로.
- 내가 발급한 자격 목록: discoverBySchema + getAttestation, attester==나 · electionId 필터.
- Header 네비에 관리자(/admin) 추가.
성공 기준: 주최자 지갑만 발급 UI 활성(사유 표시), 발급 성공 시 자격 UID 노출 + pnpm lint && typecheck && build.
```

## Phase UI-7 — 접근성·반응형·최종 정리
```text
- keyboard focus / aria-label(복사) / 색상+텍스트 병행 / role=status·alert
- 모바일(375px)에서 CTA 접힘 없음, 가로 스크롤 없음
성공 기준: docs/UI_QA_REVIEW 체크리스트 통과 + pnpm lint && typecheck && build.
```

---

## 지갑 없이 검증하는 법 (강력 권장)

실지갑·ETH 없이도 `eth_call` 시뮬레이션으로 대부분을 확인할 수 있다:

```text
- 정상 경로   : simulateContract(attest, 올바른 조건) → 성공하며 UID 를 반환한다
- 실패 경로   : simulateContract(attest, 조건 위반) → 이 랩의 커스텀 에러로 revert
- NotEligibl : simulateContract → `NotEligible` 로 revert
- WrongEligi : simulateContract → `WrongEligibilitySchema` 로 revert
- Eligibilit : simulateContract → `EligibilityRevoked` 로 revert
- UI 렌더     : 헤드리스 브라우저 + wagmi mock 커넥터로 "연결된 상태" 화면 확인
- 읽기 화면   : resolver view 함수는 지갑 없이도 그냥 읽힌다
```

상태를 바꾸지 않으므로 ETH가 소모되지 않는다. 실지갑 서명은 마지막에 사람이 한 번만 하면 된다.

<!--
이 문서는 minimal 스타터의 PRD/tech-spec/tasks/AGENTS 규칙과 호환되도록 작성되었다.
대상은 Hardhat 실습에서 내가 직접 배포한 resolver + 스키마다(주소·UID 는 .env.local).
컨트랙트 권한·조건·보안 규칙은 specs/PRD.md, specs/tech-spec.md, AGENTS.md가 우선한다.
-->
# Page Spec — EAS 온체인 투표 (minimal)

> tech-spec의 프론트엔드 경로와 호환되는 페이지별 UI 명세.

---

## 1. 전역 App Shell

모든 페이지 공통.

### Header
```text
- Logo/제목: EAS 온체인 투표
- Navigation: 투표(/) · 결과(/results) · 관리자(/admin)   ← 현재 페이지에 aria-current="page"
- WalletStatus (연결/주소/복사/해제)
- NetworkBadge (Sepolia 여부)
```

### Footer
```text
"Sepolia 테스트넷 · 조건은 내가 배포한 resolver 컨트랙트가 강제합니다."
```

Mobile: Logo + WalletStatus 우선, Navigation은 줄바꿈 허용. **가로 스크롤이 생기면 안 된다.**

### env 미설정 화면 (앱 전역)
```text
`lib/contracts.ts` 의 req() 가 던지면, 흰 화면 대신 안내를 보여준다:
  "환경변수 NEXT_PUBLIC_XXX 가 비어 있습니다.
   Hardhat 실습(EAS_실습01_온체인투표_Voting.md)에서 배포·등록한 값을 .env.local 에 채운 뒤 다시 시작하세요."
  + .env.example 의 키 목록을 함께 표시
```

---

## 2. `/` 투표 (메인)

### 목적
자격 확인 → 후보 선택 → 투표

### 섹션
```text
1. Hero Summary (제품 설명 + 선거 ID)
2. NetworkBanner (Sepolia 아닐 때만)
3. EligibilityCard (내 자격 증명 상태)
4. ChoiceSelector + VoteButton
5. TxStatus / 결과(UID·EASSCAN)
```

### EligibilityCard
```text
Loading : "자격 증명을 확인하는 중..." 스켈레톤
있음     : ● 투표 자격 있음 (success)
           자격 UID 0x26a1...01a1 (monospace) + [복사]  ·  발급자 0x…  ·  발급 시각
없음     : ⚠ 투표 자격 증명이 없습니다 (warning)
           "주최자가 이 지갑(recipient)으로 자격을 발급해야 투표할 수 있습니다."
           → 그래도 [투표하기] 는 눌린다 (F6)
취소됨   : ⚠ 자격 증명이 취소되었습니다 (warning) + 취소 시각
```

### ChoiceSelector
```text
NEXT_PUBLIC_CHOICES 를 파싱해 라디오로 (예: "0:기호1 후보,1:기호2 후보")
필수. 미선택 시 → "후보를 선택하세요." (UI 가 막는 유일한 것)
```

### CTA
```text
[투표하기]
비활성 사유(항상 함께 표시):
  - "투표하려면 먼저 지갑을 연결하세요."
  - "Sepolia 네트워크로 전환하세요."
경고(비활성 아님 — F6):
  - "자격 증명이 없어 컨트랙트가 거절할 수 있습니다. 그래도 시도할 수 있습니다."
  - "이미 투표한 지갑입니다(hasVoted). 다시 시도하면 AlreadyVoted 로 거절됩니다."
활성 시 안내: "지갑에서 가스만 청구됩니다(투표는 무료)."
```

### 발급 후 추천 다음 행동
```text
[결과 보기] [처음으로]
```

---

## 3. `/results` 실시간 집계 (지갑 불필요)

### 목적
`VotingResolver.tally(choice)` 를 읽어 후보별 득표를 보여준다. **지갑 없이 열린다.**

### 데이터 소스
```text
VotingResolver.tally(0), tally(1), ... ← NEXT_PUBLIC_CHOICES 의 choice 수만큼 multicall 1회
(EASSCAN 불필요 — 집계는 resolver 상태에 있다)
```

### TallyChart
```text
기호1 후보  ■■■■■■■■■■■■  12표 (60%)
기호2 후보  ■■■■■■■■        8표 (40%)
────────────────────────────────
총 20표                       [새로고침]

- 막대는 CSS 만으로 (차트 라이브러리 금지 — 번들 낭비)
- 색: Accent. 색만으로 구분하지 말고 숫자·퍼센트를 함께 쓴다.
- 총 0표면 Empty: "아직 투표가 없습니다." + [투표하러 가기]
```

### 상태 화면
```text
Loading : 막대 스켈레톤 (animate-pulse, aria-busy)
Error   : "집계를 불러오지 못했습니다." + 원인 + [다시 시도]
```

---

## 3.5 `/admin` 주최자 · 자격 발급 (F8)

### 목적
주최자가 특정 지갑 주소에 투표 자격 증명을 발급한다. `EAS.attest(eligibility 스키마, recipient = 유권자, eligible=true, refUID=0)`.

### 섹션
```text
1. Hero (제목 + 관리자 배지 + 선거 ID)
2. NetworkBanner (Sepolia 아닐 때만)
3. 주최자 확인 카드 (아래)
4. 발급 폼 (주소 입력 + [자격 부여])
5. TxStatus (발급 결과: 자격 UID·복사·EASSCAN)
6. 내가 발급한 자격 목록 (이 선거, 온체인 진실)
```

### 주최자 확인 카드
```text
NEXT_PUBLIC_ORGANIZER 미설정 : ⚠ "주최자 주소가 설정되지 않았습니다" — 연결된 지갑으로 발급 시도 가능
연결 지갑 == 주최자          : ● 주최자로 확인됨 (success) + 등록된 주최자 주소 축약
연결 지갑 != 주최자          : ⚠ "이 지갑은 주최자로 등록된 주소가 아닙니다" — [자격 부여] 비활성 + 사유
항상 함께 표시 (교육 정직성)  : "자격 스키마는 resolver 가 없어 발급자 신원을 체인이 강제하지 않는다.
                              위 게이트는 UI 정책이다(steal-eligibility)."
```

### 발급 폼
```text
Label: 자격을 부여할 지갑 주소 (필수)
Input: 0x... (monospace). 형식 검증(isAddress)이 UI 가 막는 유일한 것.
CTA:   [자격 부여]
비활성 사유(항상 함께 표시):
  - "투표하려면 먼저 지갑을 연결하세요." / "Sepolia 네트워크로 전환하세요."
  - "주최자 지갑(0x…)으로 로그인하세요." (NEXT_PUBLIC_ORGANIZER 설정 & 불일치 시)
활성 시 안내: "지갑에서 가스만 청구됩니다(발급은 무료)."
성공: TxStatus → "자격 증명이 발급되었습니다" + 자격 UID·복사·EASSCAN·[계속 발급]
```

### 내가 발급한 자격 목록
```text
discoverBySchema(ELIGIBILITY_SCHEMA_UID) → getAttestation multicall → attester==나 · electionId==이 선거 로 필터
행: recipient 축약(EASSCAN 링크) · 상태 배지(유효/취소됨) · 발급 시각 · [복사]·[EASSCAN ↗]
Empty : "아직 이 지갑으로 발급한 자격이 없습니다." + (인덱싱 지연 안내 [새로고침])
```

---

## 4. 오류 메시지 매핑

raw revert 문자열은 **절대** 노출하지 않는다(원본은 개발 모드 콘솔에만).
viem이 커스텀 에러를 **이름으로** 디코드하려면 ABI에 `error` 항목을 함께 넣어야 한다(tech-spec 4.1).

| Contract/상황 | UI Message |
|---|---|
| NotEligible | 투표 자격 증명이 없습니다. 주최자에게 자격 발급을 요청하세요. |
| WrongEligibilitySchema | 참조한 증명이 이 선거의 자격 스키마가 아닙니다. |
| EligibilityRevoked | 자격 증명이 취소되었습니다. 주최자에게 문의하세요. |
| AlreadyVoted | 이미 투표하셨습니다. 1인 1표만 가능합니다. |
| InvalidSchema | 스키마를 찾을 수 없습니다. `.env.local` 의 스키마 UID를 확인하세요. |
| InvalidAttestation | 발급 조건을 충족하지 않아 거절되었습니다. |
| NotPayable | 이 스키마는 결제형 발급을 지원하지 않습니다. |
| InsufficientValue | 트랜잭션에 실린 금액이 부족합니다. |
| AccessDenied (취소) | 권한이 없습니다. 발급한 지갑(attester)만 취소할 수 있습니다. |
| AlreadyRevoked | 이미 취소된 attestation입니다. |
| Irrevocable | 취소할 수 없는 attestation입니다(발급 시 revocable=false로 기록됨). |
| NotFound | 해당 attestation을 찾을 수 없습니다. UID를 확인하세요. |
| 사용자 서명 거절 (UserRejectedRequestError / EIP-1193 code 4001) | 지갑에서 서명을 취소했습니다. |
| 잔액 부족 | 잔액이 부족합니다. 가스를 낼 Sepolia ETH가 필요합니다. |
| 잘못된 네트워크 (ChainMismatchError) | Sepolia 네트워크로 전환하세요. |
| 지갑 미설치 (ConnectorNotFound / ProviderNotFound) | MetaMask 등 지갑이 필요합니다. |
| 이름 모르는 revert | 컨트랙트가 트랜잭션을 거절했습니다. 입력값과 네트워크를 확인한 뒤 다시 시도하세요. |
| RPC/조회 실패 (기본값) | 네트워크 또는 RPC 상태를 확인한 뒤 다시 시도하세요. |
| env 미설정 | 환경변수가 비어 있습니다. Hardhat 실습에서 배포한 값을 `.env.local` 에 채우세요. |

## 5. 수동 QA 시나리오

```text
1. 지갑 미연결에서 대표 CTA → 비활성 + "지갑 연결 필요"
2. 다른 네트워크에서 → "Sepolia 전환" 안내 + CTA 비활성
3. `.env.local` 의 한 값을 지우고 실행 → 명확한 에러 메시지(무음 실패 없음)
4. 정상 경로 실행 → 지갑 서명 → UID 표시
5. UID의 EASSCAN 링크 클릭 → attestation 조회됨
6. 조건 불충족 상태에서 CTA 클릭 → 시뮬레이션이 사유를 먼저 보여줌(지갑 팝업 없음)
7. 형식 오류(빈 값·숫자 아님) → UI 가 막고 안내. 고치면 즉시 사라짐
8. 목록 화면 → 방금 만든 항목이 보임 (안 보이면 [새로고침])
9. 375px 모바일 뷰포트에서 가로 스크롤 없음, CTA 접히지 않음
```

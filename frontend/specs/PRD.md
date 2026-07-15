# PRD — EAS 온체인 투표 프론트엔드

> 이 문서는 "무엇을, 누구를 위해, 왜 만드는가"를 정의한다.
> 어떻게 만드는가 → `specs/tech-spec.md`, 어떤 순서로 → `specs/tasks.md`.

---

## 1. 한 줄 정의

**Hardhat 실습(`EAS_실습01_온체인투표_Voting.md`)에서 내가 직접 Sepolia에 배포한** resolver + 스키마를 사용해,
자격 증명을 가진 유권자가 1인 1표로 투표하고, 실시간 집계를 확인하는 웹앱.

## 2. 배경과 문제

- EASSCAN의 노코드 화면으로는 이 랩의 흐름을 제대로 보여줄 수 없다. refUID 참조·resolver 조회·역할 판별 같은
  것을 사람이 손으로 UID를 복사해 가며 해야 해서, **무엇이 왜 거절되는지**가 드러나지 않는다.
- refUID로 자격 증명을 참조해 투표한다. 자격 검사·이중 투표 차단·집계는 VotingResolver가 한다.
  이 보장은 서버가 아니라 **컨트랙트**가 준다. 프론트는 이를 표현·안내할 뿐이다.
- 이 앱은 교육용이다. 학습자가 "**UI가 아니라 컨트랙트가 판정한다**"를 머리가 아니라 손으로 겪게 하는 것이 목표다.
- **대상 컨트랙트는 수강생마다 다르다.** 각자 Hardhat 실습에서 배포했기 때문이다.
  그래서 주소·UID는 코드 상수가 아니라 `.env.local` 에서 온다(AGENTS.md Tier 2).

## 3. 사용자

| 사용자 | 설명 | 핵심 목표 |
|---|---|---|
| 실습자 | Hardhat 실습을 끝내고 자기 컨트랙트를 화면으로 다루는 사람 | 배포한 것이 실제로 동작함을 눈으로 확인 |
| 학습자 | wagmi/viem·EAS 흐름을 배우는 사람 | 왜 거절되는지(revert 사유)를 직접 겪기 |
| 주최자 | 자격 증명을 발급하는 관리자(투표를 여는 사람) | 특정 지갑에 자격을 발급해 유권자를 지정 |
| 관찰자 | 결과만 확인하는 사람 | EASSCAN 링크·공개 페이지로 즉시 확인 |

## 4. 사용자 흐름

```text
방문
  └─ 지갑 연결 (Sepolia 확인)
      └─ 내 자격 증명 조회 (EASSCAN 발견 → 온체인 진실)
          ├─ 있음 → 후보 선택 → [투표하기] (refUID 자동)
          └─ 없음 → 경고 표시, 그래도 [투표하기] 는 눌린다 → NotEligible
      └─ /results  (지갑 없이도 열림)
          └─ tally(0..N) multicall → 막대 그래프

주최자 흐름 (/admin)
  └─ 주최자 지갑 연결 (Sepolia, NEXT_PUBLIC_ORGANIZER 게이팅)
      └─ 유권자 주소 입력 → [자격 부여]
          └─ EAS.attest(eligibility, recipient=유권자, eligible=true) → 자격 UID
      └─ 발급 목록 조회 (온체인 진실)
```

## 5. 기능 요구사항

핵심 규칙(권한·조건)은 **온체인에서 강제**된다. 프론트 검증은 UX일 뿐이다.

### F1. 지갑 연결 (Must)

인젝티드 지갑 연결·해제, Sepolia 아니면 전환 안내 + 쓰기 버튼 비활성.

### F2. 내 자격 증명 조회 (Must)

EASSCAN GraphQL 로 `ELIGIBILITY_SCHEMA_UID` + `recipient = 내 주소` 인 증명을 찾고, 온체인 `getAttestation` 으로 유효성(취소 여부)을 확인해 표시한다. 없으면 "자격 증명이 없습니다".

### F3. 투표 (Must)

후보를 고르고 [투표하기] → `EAS.attest(vote, refUID = 자격 UID, value 0)`. refUID 는 F2 에서 찾은 자격 UID 를 **UI 가 자동으로** 넣는다(사용자가 UID 를 타이핑하지 않는다).

### F4. 투표 결과 표시 (Must)

receipt 의 `Attested` 이벤트에서 UID 파싱 → UID(monospace)·복사·EASSCAN 링크.

### F5. 실시간 집계 (Must)

`VotingResolver.tally(choice)` 를 후보 수만큼 multicall 로 읽어 막대로 표시. `/results` 는 지갑 없이도 열린다.

### F6. 자격 없이도 시도 가능 (교육 핵심) (Must)

자격이 없거나 이미 투표했어도 **UI 는 [투표하기] 를 막지 않는다**. 경고만 띄우고, `simulateContract` 가 `NotEligible`·`AlreadyVoted` 를 지갑 팝업 전에 잡아 사람이 읽을 사유로 보여준다. UI 가 막는 것은 형식 오류(후보 미선택)뿐.

### F7. 이중 투표 상태 표시 (Must)

`hasVoted(내 주소)` 를 조회해 "이미 투표함" 배지를 보여준다. 단 버튼을 비활성화하지는 않는다(F6).

### F8. 주최자의 자격 증명 발급 (`/admin`) (Must)

주최자가 특정 지갑 주소(recipient)에 투표 자격을 발급한다: `EAS.attest(eligibility 스키마, recipient = 유권자, data = (electionId, eligible=true), refUID = 0)`. 주최자 지갑으로 서명한다.

- **주최자 게이팅은 UI 정책이다.** `NEXT_PUBLIC_ORGANIZER` 가 설정돼 있으면 그 지갑만 발급 UI를 쓴다(다른 지갑은 버튼 비활성 + 사유). 비어 있으면 연결된 지갑으로 발급을 시도할 수 있다.
- **온체인 강제가 아니다.** eligibility 스키마는 resolver 가 없어(공용) 발급자 신원을 체인이 검증하지 않는다. 즉 누구나 자기 자격을 위조해 투표를 통과시킬 수 있다 — 이것이 이 랩의 **steal-eligibility** 교육 포인트다. 이 한계를 화면과 문서가 정직하게 드러낸다.
- 발급 성공 시 receipt 의 `Attested` 이벤트에서 자격 UID 를 파싱해 표시(UID·복사·EASSCAN). 주최자가 이 선거에서 발급한 자격 목록을 온체인 조회로 함께 보여준다.

## 6. 성공 기준

| # | 기준 | 검증 방법 |
|---|---|---|
| SC1 | 지갑 연결 → 자격 확인 → 후보 선택 → 투표 가 UI만으로 완결된다 | 수동(실제 지갑, Sepolia) |
| SC2 | 잘못된 네트워크/미연결에서 쓰기 버튼이 비활성화되고 이유가 표시된다 | 수동 |
| SC3 | `pnpm lint && pnpm typecheck && pnpm build` 통과 | 로컬/CI |
| SC4 | 발급된 UID가 EASSCAN(Sepolia)에서 조회된다 | 수동 |
| SC5 | 처음 보는 사용자가 README 없이 UI만으로 주요 흐름을 5분 내 완료한다 | 수동 |
| SC6 | `.env.local` 이 비면 앱이 명확한 에러로 알려준다(무음 실패 없음) | 수동(값 비우고 실행) |
| SC7 | 자격 없는 지갑이 투표를 시도하면 `NotEligible` 안내가 뜬다 | eth_call 시뮬레이션 |
| SC8 | 같은 지갑이 두 번 투표하면 `AlreadyVoted` 안내가 뜬다 | eth_call 시뮬레이션 |
| SC9 | `/results` 의 득표수가 온체인 `tally` 와 일치한다 | 수동 + `pnpm verify:chain` |
| SC10 | `/admin` 에서 주최자가 발급한 자격으로 그 지갑이 투표를 통과한다 | 수동(실지갑) + eth_call 시뮬레이션 |
| SC11 | `NEXT_PUBLIC_ORGANIZER` 가 아닌 지갑은 `/admin` 발급 버튼이 비활성 + 사유 표시 | 수동 |

## 7. 범위 밖 (v1에서 하지 않는 것)

- 컨트랙트 배포·수정, 스키마 재등록 — Hardhat 실습에서 이미 함(주소·UID는 `.env.local` 로 받는다)
- offchain 서명·검증·timestamp, 다른 스키마/다른 resolver
- **자체** 인덱서(The Graph)·백엔드 DB — 프론트는 체인/EASSCAN에서 **직접** 읽는다
  (EASSCAN GraphQL 조회는 "직접 읽기"에 해당하므로 허용. 우리가 인덱서를 운영하지 않는다는 뜻이다.)
- Sepolia 외 체인, 메인넷, 다중 지갑 커넥터 고도화(WalletConnect 등은 v2 후보)
- 대량 목록 페이지네이션·필터 — 최근 50건만 보여주고 나머지는 EASSCAN을 canonical로 안내

## 8. 가정

- 사용자는 인젝티드 지갑을 쓸 수 있고, Sepolia ETH(가스)를 보유한다.
- 대상 체인은 Sepolia(11155111)뿐이다.
- **`.env.local` 에 내가 배포한 resolver 주소·스키마 UID가 채워져 있다.** 비어 있으면 앱은 시작 시 명확히 실패한다.
- 투표는 무료다. `value: 0n` — VotingResolver 는 payable 이 아니다.

## 9. 열린 질문

| 질문 | 임시 결정 |
|---|---|
| 지갑 커넥터 범위 | v1 인젝티드만, WalletConnect는 v2 |
| EASSCAN 장애 시 목록 | 에러 + [다시 시도] + EASSCAN 링크 폴백. 쓰기 흐름은 영향 없음 |
| Vercel 배포 포함 여부 | 선택 태스크로 유지. `NEXT_PUBLIC_*` 를 대시보드에 등록. **배포 전 사람 확인** |

## 10. 페이지

| 경로 | 이름 | 목적 |
|---|---|---|
| `/` | 투표 | 자격 확인 → 후보 선택 → 투표 |
| `/results` | 결과 | tally 실시간 집계 (지갑 불필요) |
| `/admin` | 관리자 | 주최자가 특정 주소에 자격 증명 발급 (F8) |

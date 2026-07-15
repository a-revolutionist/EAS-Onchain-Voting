# frontend-spec — 구현 직전 스펙 세트 (EAS 온체인 투표 프론트엔드)

이 폴더는 **코드가 하나도 없는 스펙 세트**다.
여기 있는 문서만으로 `../frontend/`와 **기능적으로 동일한 앱**을 처음부터 만들 수 있어야 한다.

> 이 앱은 **Hardhat 실습(`EAS_실습01_온체인투표_Voting.md`)에서 내가 직접 배포한** resolver·스키마를 대상으로 한다.
> 그래서 `../frontend/` 에도 코드가 없고, 두 폴더의 문서 내용은 **완전히 같다**.
> 작업은 `../frontend/` 에서 하고, 이 폴더는 원본 스펙으로 남겨 둔다(비교·재시작용).

## 무엇이 들어 있나

```text
frontend-spec/
├── AGENTS.md          # 실행 규칙 · 대상 컨트랙트(.env) · 스택 · 알려진 함정
├── specs/
│   ├── PRD.md         # 무엇을 왜 만드는가 (F1~F7, SC1~SC9)
│   ├── tech-spec.md   # 어떻게 만드는가 (ABI 전문, 데이터 소스, 위험)
│   └── tasks.md       # 어떤 순서로 (T1~T9, 전부 미완료 상태)
└── docs/
    ├── README.md          # UI/UX 문서 인덱스
    ├── UI_UX_BRIEF.md     # 톤 · UX 원칙(P1~P6)
    ├── DESIGN_SYSTEM.md   # 컬러 토큰 · 컴포넌트 규격
    ├── PAGE_SPEC.md       # 페이지별 명세 + 오류 메시지 매핑표
    ├── UX_FLOW.md         # 흐름과 상태 전이
    ├── UI_AGENT_TASKS.md  # Phase 단위 UI 지시서
    └── UI_QA_REVIEW.md    # 최종 QA 체크리스트
```

## 쓰는 법

### 0. 먼저 Hardhat 실습을 끝낸다 (필수)

이 앱은 **내가 배포한 컨트랙트**를 대상으로 한다. `EAS_실습01_온체인투표_Voting.md` 의 PART 4까지 끝내면
`.env` 에 아래 값들이 채워져 있어야 한다:

```text
VOTING_RESOLVER=0x…   # VotingResolver 배포 주소
ELIGIBILITY_SCHEMA_UID=0x…   # 자격 증명 스키마 (주최자가 발급, resolver 없음)
VOTE_SCHEMA_UID=0x…   # 투표 스키마 (resolver = VotingResolver)
```

### 1. 작업 폴더로 이동

```bash
cd ../frontend          # 이 폴더(frontend-spec)는 원본으로 남긴다
cp .env.example .env.local
# .env.local 을 열어 Hardhat 실습 .env 의 값을 NEXT_PUBLIC_* 로 옮겨 적는다
```

### 2. 구현 시작

`AGENTS.md → specs/PRD.md → specs/tech-spec.md → specs/tasks.md → docs/의 UI/UX 문서` 순서로 읽고,
`.env.local` 의 resolver·스키마 UID 와 상호작용하는 Next.js 앱을 `tasks.md` 의 작업 순서(T1~)대로 만든다.

### 3. T1 → T9 를 하나씩 진행한다

---

## 이 스펙 세트에 이미 반영된 것

`EAS-Paid-Attest` 구현에서 실제로 부딪힌 함정과, 이 랩의 구조적 차이를 처음부터 반영했다.

| 실제로 겪은 문제 / 차이 | 어디에 반영됐나 |
|---|---|
| **resolver·스키마 UID는 사람마다 다르다**(내가 배포한 값) | AGENTS Tier 2, tech-spec 3절, `.env.example` |
| Sepolia 기본 public RPC가 `eth_getLogs`를 **거부**한다 | tech-spec 6.1·6.2 (EASSCAN + getAttestation), AGENTS 함정 |
| `create-next-app`이 비어 있지 않은 폴더를 거부 | AGENTS 함정, tasks T1 |
| `pnpm approve-builds` 빈 Enter → 빌드 스크립트 false 고정 | AGENTS 함정, tasks T1 (`allowBuilds` 명시) |
| `next build` 후 `next dev`가 500 (`.next` 매니페스트 충돌) | AGENTS 함정 |
| BigInt 리터럴을 쓰려면 `target: ES2020` 필요 | tech-spec 7, tasks T1 |
| effect 안 setState → React 19 lint 에러 | tech-spec 6.3, tasks T2 |
| wagmi 3에서 `useAccount`는 별칭, `writeContract`는 deprecated | AGENTS 스택 표 |
| 커스텀 에러를 ABI에 넣지 않으면 revert를 이름으로 못 읽음 | tech-spec 4.2, PAGE_SPEC 4절 |
| `NEXT_PUBLIC_*` 는 빌드 타임 인라인 — 동적 접근 불가 | AGENTS 함정, tech-spec 3절 |

## 교육적 핵심 (이 랩이 손으로 겪게 하려는 것)

```text
자격이 없어도 [투표하기]를 누를 수 있다. UI는 경고만 하고, VotingResolver가 NotEligible로 거절한다.
```

`pnpm verify:chain` 으로 `.env.local` 값이 체인과 맞는지 언제든 확인할 수 있다.

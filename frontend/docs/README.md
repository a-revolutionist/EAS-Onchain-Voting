# UI/UX Docs Index — EAS 온체인 투표 (minimal)

UI/UX 제품 명세 세트.
대상: Sepolia 의 resolver + 스키마와 상호작용하는 프론트엔드.

## 문서 목록

| 문서 | 역할 |
|---|---|
| `UI_UX_BRIEF.md` | 제품 톤, 사용자, UX 원칙 |
| `DESIGN_SYSTEM.md` | 색상, 타이포그래피, 레이아웃, 컴포넌트 기준 |
| `PAGE_SPEC.md` | 페이지별 상세 UI 명세 + 오류 메시지 매핑 |
| `UX_FLOW.md` | 사용자 흐름과 상태 전이 |
| `UI_AGENT_TASKS.md` | 단계별 UI 작업 (Phase) |
| `UI_QA_REVIEW.md` | 최종 검토·QA 체크리스트 |

## 읽는 순서

```text
AGENTS.md
→ specs/PRD.md → specs/tech-spec.md → specs/tasks.md
→ docs/UI_UX_BRIEF.md → docs/DESIGN_SYSTEM.md → docs/PAGE_SPEC.md
→ docs/UX_FLOW.md → docs/UI_AGENT_TASKS.md → docs/UI_QA_REVIEW.md
```

## 이 앱이 하는 일 (한 줄)

자격 증명을 가진 유권자가 1인 1표로 투표하고, 실시간 집계를 확인하는 웹앱.

페이지:

- `/` — 자격 확인 → 후보 선택 → 투표
- `/results` — tally 실시간 집계 (지갑 불필요)
- `/admin` — 주최자가 특정 주소에 자격 증명 발급

## 범위 주의

컨트랙트 배포·수정, offchain, 다른 스키마, **자체** 인덱서/백엔드 DB는 범위 밖(PRD 7절).
단, **EASSCAN GraphQL 직접 조회는 허용**된다 — 목록 화면이 이것 없이는 만들어지지 않는다(tech-spec 6절).

## 핵심

```text
자격이 없어도 [투표하기]를 누를 수 있다. UI는 경고만 하고, VotingResolver가 NotEligible로 거절한다.
```

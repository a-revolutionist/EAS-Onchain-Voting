<!--
이 문서는 minimal 스타터의 PRD/tech-spec/tasks/AGENTS 규칙과 호환되도록 작성되었다.
대상은 Hardhat 실습에서 내가 직접 배포한 resolver + 스키마다(주소·UID 는 .env.local).
컨트랙트 권한·조건·보안 규칙은 specs/PRD.md, specs/tech-spec.md, AGENTS.md가 우선한다.
-->
# UI QA Review — EAS 온체인 투표 (minimal)

> 배포·시연 전 최종 점검 체크리스트. 각 항목은 실제 화면/트랜잭션으로 확인한다.
> 실지갑이 필요한 항목은 `(지갑)`으로 표시했다. 나머지는 헤드리스 브라우저 + eth_call 시뮬레이션으로 확인할 수 있다.

---

## 1. 환경변수 (이 랩의 핵심 — 먼저 확인) ★
```text
[ ] resolver 주소·스키마 UID 가 코드에 하드코딩돼 있지 않다 (코드 확인)
[ ] 모든 주소·UID 가 lib/contracts.ts 의 process.env.NEXT_PUBLIC_* 에서 온다 (코드 확인)
[ ] .env.local 의 값을 하나 지우면 명확한 에러가 뜬다 (무음 실패 없음)
[ ] .env.example 에 필요한 키가 모두 있다
[ ] .env.local 이 .gitignore 에 있고 커밋되지 않았다
[ ] .env.local 에 개인키·니모닉이 없다 (NEXT_PUBLIC_* 는 브라우저에 노출된다)
[ ] pnpm verify:chain 전 항목 ✅:
[ ] `VotingResolver.eligibilitySchema()` == `.env` 의 `NEXT_PUBLIC_ELIGIBILITY_SCHEMA_UID`
[ ] vote 스키마의 resolver == `NEXT_PUBLIC_VOTING_RESOLVER`
[ ] vote 스키마 문자열 == `string electionId,uint8 choice`
[ ] eligibility 스키마 문자열 == `string electionId,bool eligible`
```

## 2. 지갑·네트워크
```text
[ ] 미연결에서 쓰기 버튼 비활성 + 이유 표시
[ ] Sepolia 아님 → Switch 안내 배너 + 쓰기 버튼 비활성 (지갑)
[ ] 연결 후 주소 축약 표시 + 복사 동작 (지갑)
[ ] 네트워크 배지가 현재 체인을 정확히 표시 (지갑)
[ ] 지갑 미설치 환경에서 "MetaMask 등 지갑이 필요합니다." 표시
[ ] 읽기 전용 페이지는 지갑 없이 열린다
```

## 3. 온체인 조회값 표시
```text
[ ] resolver 의 정책값이 **조회값**으로 표시된다(하드코딩 아님) — 코드 확인
[ ] 조회 중 스켈레톤 / 실패 시 [다시 시도] 노출
[ ] 조회값이 .env.local 의 정책값과 다르면 경고 + 쓰기 차단
```

## 4. 쓰기 흐름
```text
[ ] 폼 필수값 미입력 시 안내 (UI 가 막는 유일한 것)
[ ] 조건 불충족이어도 CTA 를 막지 않는다 (P5·F6) — 경고만
[ ] CTA 클릭 → 시뮬레이션이 지갑 팝업 전에 revert 사유를 보여준다
[ ] 성공 시 TxStatus 가 Idle→Confirm→Pending→Success 로 진행 (지갑)
[ ] 성공 시 UID(monospace) + [복사] + EASSCAN 링크 노출
[ ] EASSCAN 링크에서 attestation 이 실제 조회됨 (지갑)
[ ] 지갑 거절 → "지갑에서 서명을 취소했습니다." (지갑)
[ ] raw revert 문자열이 사용자에게 그대로 노출되지 않음
```

## 5. 이 랩의 오류 매핑 (시뮬레이션으로 확인 가능)
```text
[ ] NotEligible → "투표 자격 증명이 없습니다. 주최자에게 자격 발급을 요청하세요."
[ ] WrongEligibilitySchema → "참조한 증명이 이 선거의 자격 스키마가 아닙니다."
[ ] EligibilityRevoked → "자격 증명이 취소되었습니다. 주최자에게 문의하세요."
[ ] AlreadyVoted → "이미 투표하셨습니다. 1인 1표만 가능합니다."
```

## 6. 목록·읽기 화면
```text
[ ] eth_getLogs 를 쓰지 않는다 (EASSCAN + getAttestation 으로 구현 — 코드 확인)
[ ] 상태를 온체인 getAttestation 에서 확인 (인덱서 값을 믿지 않는다 — 코드 확인)
[ ] Loading/Empty/Error/미연결 4상태 존재
[ ] [새로고침] 버튼 존재 (EASSCAN 인덱싱 지연 대비)
```

## 6.5 주최자 자격 발급 (/admin, F8)
```text
[ ] NEXT_PUBLIC_ORGANIZER 설정 & 다른 지갑 → [자격 부여] 비활성 + "주최자 지갑으로 로그인하세요"
[ ] NEXT_PUBLIC_ORGANIZER 설정 & 주최자 지갑 → 발급 폼 활성 + "주최자로 확인됨"
[ ] NEXT_PUBLIC_ORGANIZER 미설정 → 경고 + 연결된 지갑으로 발급 시도 가능
[ ] 주소 형식 오류 → UI 가 막고 안내(isAddress). 고치면 즉시 사라짐
[ ] 자격 스키마가 resolver 없음(발급자 강제 안 됨)을 화면이 정직하게 밝힌다 (steal-eligibility)
[ ] 발급 성공 → 자격 UID(monospace) + [복사] + EASSCAN 링크 (지갑)
[ ] 발급한 자격이 목록에 뜬다(온체인 getAttestation, [새로고침]) — 코드 확인
[ ] 발급받은 지갑으로 투표 시 통과된다 (지갑 / eth_call 시뮬레이션)
```

## 7. 접근성·반응형·품질
```text
[ ] 모든 버튼 keyboard focus / 복사 버튼 aria-label
[ ] 색상만으로 상태 구분하지 않음(아이콘·텍스트 병행)
[ ] 로딩 영역에 aria-busy / 상태 알림에 role=status·alert
[ ] 모바일(375px)에서 CTA·폼이 접히거나 깨지지 않음, 가로 스크롤 없음
[ ] 콘솔 에러 0건
[ ] pnpm lint / typecheck / build 통과
```

## 8. 범위 준수
```text
[ ] 컨트랙트 배포·수정·스키마 재등록을 하지 않았다
[ ] offchain/다른 스키마/자체 인덱서를 추가하지 않았다
[ ] Sepolia 외 체인·메인넷을 추가하지 않았다
[ ] 상위 저장소의 .env(PRIVATE_KEY 포함)를 읽거나 복사하지 않았다
```

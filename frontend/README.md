# EAS 온체인 투표 프론트엔드

Sepolia에 배포된 EAS 스키마와 `VotingResolver`를 대상으로, 자격 증명을 가진 유권자가 1인 1표로
투표하고 실시간 집계를 확인하는 웹앱. 판정(자격·이중투표)은 UI가 아니라 온체인 resolver가 강제한다.

## 스택

Next.js 16 (App Router) · React 19 · TypeScript · wagmi 3 / viem 2 · @tanstack/react-query ·
Tailwind CSS 4 · pnpm. EAS ABI는 viem으로 직접 호출한다(eas-sdk 미사용).

## 페이지

| 경로 | 설명 |
|---|---|
| `/` | 자격 확인 → 후보 선택 → 투표 (`EAS.attest(vote, refUID=자격UID)`) |
| `/results` | `tally` 실시간 집계 (지갑 불필요) |
| `/admin` | 주최자가 특정 주소에 자격 증명 발급 (`EAS.attest(eligibility)`) |

## 시작하기

```bash
cp .env.example .env.local   # 값은 이미 채워져 있다(공개 값). 필요 시 수정.
pnpm install
pnpm dev                     # http://localhost:3000
```

## 환경변수 (`NEXT_PUBLIC_*`)

모두 공개 값이다. **개인키·니모닉·RPC API 키는 절대 넣지 않는다**(브라우저에 노출된다).
`.env.local`은 커밋하지 않는다 — 커밋 가능한 기본값은 `.env.example`에 있다.

| 변수 | 설명 |
|---|---|
| `NEXT_PUBLIC_SEPOLIA_RPC_URL` | (선택) Sepolia RPC. 비우면 viem 기본 public RPC |
| `NEXT_PUBLIC_VOTING_RESOLVER` | VotingResolver 주소 |
| `NEXT_PUBLIC_ELIGIBILITY_SCHEMA_UID` | 자격 증명 스키마 UID (resolver 없음) |
| `NEXT_PUBLIC_VOTE_SCHEMA_UID` | 투표 스키마 UID (resolver = VotingResolver) |
| `NEXT_PUBLIC_ELECTION_ID` | 선거 ID |
| `NEXT_PUBLIC_CHOICES` | 후보 목록 — `choice값:표시명` 쉼표 구분 |
| `NEXT_PUBLIC_ORGANIZER` | (선택) 주최자 주소 — `/admin` 발급 UI 게이팅용 |

> `NEXT_PUBLIC_ORGANIZER` 게이팅은 UI 정책이다. 자격 스키마는 resolver가 없어 온체인에서
> 발급자 신원을 강제하지 않는다.

## 명령

```bash
pnpm dev            # 개발 서버
pnpm build          # 프로덕션 빌드
pnpm lint           # ESLint
pnpm typecheck      # tsc --noEmit
pnpm verify:chain   # .env.local 값이 체인과 맞는지 대조
```

## 배포 (Vercel)

Root Directory를 이 폴더로, Framework Preset을 Next.js로 지정한다.
`NEXT_PUBLIC_*` 환경변수를 Vercel 대시보드에도 등록해야 한다(빌드 타임에 인라인됨).

## 문서

`specs/`(PRD·tech-spec·tasks), `docs/`(UI/UX·디자인·페이지 명세) 참조.

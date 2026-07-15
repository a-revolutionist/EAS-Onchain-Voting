<!--
이 문서는 minimal 스타터의 PRD/tech-spec/tasks/AGENTS 규칙과 호환되도록 작성되었다.
대상은 Hardhat 실습에서 내가 직접 배포한 resolver + 스키마다(주소·UID 는 .env.local).
컨트랙트 권한·조건·보안 규칙은 specs/PRD.md, specs/tech-spec.md, AGENTS.md가 우선한다.
-->
# Design System — EAS 온체인 투표 (minimal)

> 목표: 적은 컴포넌트로도 완성도 있어 보이게 하는 최소 디자인 시스템. 밝은 배경 + 선명한 포인트 컬러.
> 다크 모드는 만들지 않는다(범위 축소).

---

## 1. 컬러 토큰

```text
Background / Page:      #F8FAFC
Background / Surface:   #FFFFFF
Background / Muted:     #F1F5F9
Border / Default:       #E2E8F0
Text / Primary:         #0F172A
Text / Secondary:       #475569
Text / Muted:           #94A3B8
Accent / Primary:       #2563EB
Accent / Primary Hover: #1D4ED8
Success:                #16A34A
Warning:                #D97706
Error:                  #DC2626
```

Tailwind v4를 쓴다면 `app/globals.css`에서 `@theme`로 선언한다:

```css
@import "tailwindcss";

@theme {
  --color-page: #f8fafc;
  --color-surface: #ffffff;
  --color-muted: #f1f5f9;
  --color-line: #e2e8f0;
  --color-ink: #0f172a;
  --color-ink-secondary: #475569;
  --color-ink-muted: #94a3b8;
  --color-accent: #2563eb;
  --color-accent-hover: #1d4ed8;
  --color-success: #16a34a;
  --color-warning: #d97706;
  --color-danger: #dc2626;
  --font-sans: var(--font-inter), ui-sans-serif, system-ui, sans-serif;
  --font-mono: var(--font-geist-mono), ui-monospace, monospace;
}
```

사용 규칙:

```text
- Primary Accent 는 대표 CTA 와 활성 상태에만.
- 온체인 조회값(정책·수수료·역할)은 Accent 로 강조.
- Warning(주황) = "이대로 하면 실패한다"는 예고 (조건 불충족, 네트워크 전환 필요).
- Error(빨강)  = 이미 실패했거나 형식이 틀렸다.
- 에러는 색상만으로 구분하지 말고 아이콘·텍스트를 함께 쓴다.
```

## 2. 타이포그래피

```text
font-family: Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif
UID·주소·해시·금액 입력은 monospace
```

| 용도 | 크기 | 굵기 |
|---|---:|---:|
| Page Title | 32px | 700 |
| Section Title | 24px | 700 |
| Label / Card Title | 16px | 600 |
| Body | 14~16px | 400 |
| Metadata / UID | 12~13px | 500 (monospace) |
| Button | 14px | 600 |

## 3. 레이아웃

```text
Max Width: 560~640px (단일 폼 중심, max-w-xl)
Page Padding Desktop: 32px / Mobile: 16px
Section Gap: 24px / Field Gap: 12px
```

폼 중심 앱이므로 좌우 여백을 넉넉히 두고 중앙 정렬한다.

## 4. 컴포넌트

### Button
```text
Variants: Primary(주요 액션) / Secondary(이동·복사·새로고침) / Ghost(링크·아니오) / Danger(취소 revoke)
States:   Default / Hover / Disabled / Loading
Loading 문구: "지갑 확인 대기..." / "트랜잭션 처리 중..." / "취소 처리 중..."

Danger 스타일: 배경은 흰색(surface), 테두리·글자는 Error 색.
  → 빨간 덩어리 버튼으로 만들지 않는다. "눈에 띄되 유혹적이지 않게".
    반드시 2단계 확인과 함께 쓴다.
```

### WalletStatus
```text
- 미연결: [지갑 연결] 버튼. 지갑이 없으면 "MetaMask 등 지갑이 필요합니다."
- 연결됨: NetworkBadge + 주소 축약(0x1234...abcd, monospace) + [복사] + [연결 해제]
- NetworkBadge: ● Sepolia (success) / ⚠ 지원하지 않는 네트워크 (warning)
- 하이드레이션 중에는 자리표시자를 두어 레이아웃 점프를 막는다.
```

### NetworkBanner
```text
Sepolia 가 아닐 때만 노출. Warning 배너 + [Sepolia로 전환] 버튼.
"이 앱은 Sepolia(11155111)에서만 동작합니다."
```

### TxStatus
```text
Idle       : 아무것도 그리지 않는다
Confirming : 🔑 "지갑에서 트랜잭션을 확인하세요"
Pending    : ⏳ "트랜잭션 처리 중..." + tx 해시 축약
Success    : ✓ 완료 + UID(monospace)·[복사]·[EASSCAN에서 보기 ↗] + 다음 행동 버튼
Error      : ⚠ 실패 + 사람이 읽을 사유 + [다시 시도]
```

---

이 랩 고유 컴포넌트:

### EligibilityCard
```text
내 자격 증명 상태 — 있음(UID·발급자·유효) / 없음 / 취소됨
```

### ChoiceSelector
```text
후보 라디오 목록 (NEXT_PUBLIC_CHOICES 파싱)
```

### TallyChart
```text
후보별 득표 막대 + 총 투표수 (CSS만, 차트 라이브러리 금지)
```

### VoteButton
```text
Primary CTA. 자격 없어도 누를 수 있다(P5) — 경고만 표시
```

### AdminGrantForm (/admin)
```text
주소 입력(monospace) + [자격 부여](Primary). 주최자 확인 카드(주최자/비주최자/미설정 3상태).
주최자 게이팅은 UI 정책임을 카드 하단 각주로 항상 밝힌다(steal-eligibility).
```

### GrantList (/admin)
```text
주최자가 이 선거에서 발급한 자격 목록. recipient·상태 배지(유효/취소됨)·시각·[복사]·[EASSCAN].
온체인 getAttestation 이 진실. Loading/Empty/Error + [새로고침].
```

## 5. 입력 폼 구조

```text
Label (필수/선택 뱃지)
Helper Text
Input
Error Message
Primary Button
```

오류는 raw revert를 노출하지 말고 변환한다.

```text
Bad:  execution reverted: 0x1234abcd
Good: (PAGE_SPEC 4절 매핑표의 한국어 문장)
```

## 6. Empty / Loading / Error

```text
Loading(조회 중) : 스켈레톤 + aria-busy + sr-only 설명
Loading(목록)    : 카드 스켈레톤 2개 (animate-pulse)
Error(RPC/조회)  : "네트워크 또는 RPC 상태를 확인한 뒤 다시 시도하세요. [다시 시도]"
Error(목록)      : + [EASSCAN에서 보기 ↗] 폴백
Empty            : 무엇을 하면 채워지는지 + 그 행동 버튼
미연결            : "지갑이 연결되지 않았습니다."
env 미설정        : "환경변수 NEXT_PUBLIC_… 가 비어 있습니다. Hardhat 실습에서 배포한 값을 .env.local 에 채우세요."
```

## 7. 접근성

```text
- 모든 버튼은 keyboard focus 상태를 가진다 (:focus-visible 전역 링).
- UID·주소·해시 복사 버튼에 aria-label ("UID 복사", "지갑 주소 복사").
- 색상만으로 상태를 구분하지 않는다(아이콘·텍스트 병행).
- 상태 알림에 role="status" / role="alert" 를 적절히 부여한다.
- 로딩 스켈레톤에 aria-busy 와 sr-only 설명을 둔다.
```

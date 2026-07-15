'use client';

const REQUIRED_KEYS = [
  'NEXT_PUBLIC_VOTING_RESOLVER',
  'NEXT_PUBLIC_ELIGIBILITY_SCHEMA_UID',
  'NEXT_PUBLIC_VOTE_SCHEMA_UID',
  'NEXT_PUBLIC_ELECTION_ID',
  'NEXT_PUBLIC_CHOICES',
];

/** env 미설정 화면. */
export function EnvErrorScreen({ message }: { message?: string }) {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-xl flex-col justify-center gap-5 px-4 py-10">
      <div className="rounded-xl border border-danger/40 bg-danger/5 p-6">
        <h1 className="flex items-center gap-2 text-xl font-bold text-ink">
          <span aria-hidden>⚠</span> 환경변수가 비어 있습니다
        </h1>
        <p className="mt-3 text-sm text-ink-secondary">
          {message ??
            'Hardhat 실습(EAS_실습01_온체인투표_Voting.md)에서 배포·등록한 값을 .env.local 에 채운 뒤 다시 시작하세요.'}
        </p>
        <div className="mt-4 rounded-lg bg-muted p-4">
          <p className="text-xs font-semibold text-ink-secondary">필요한 키</p>
          <ul className="mt-2 space-y-1 font-mono text-[13px] text-ink">
            {REQUIRED_KEYS.map((k) => (
              <li key={k}>{k}</li>
            ))}
          </ul>
        </div>
        <p className="mt-4 text-xs text-ink-muted">
          <code className="font-mono">cp .env.example .env.local</code> 로 복사한 뒤 값을 채우고
          개발 서버를 재시작하세요. .env.local 은 커밋하지 않으며 NEXT_PUBLIC_* (공개 값)만 넣습니다.
        </p>
      </div>
    </main>
  );
}

/** 에러 메시지가 env 미설정(req() 던짐)에서 온 것인지 판별 */
export function isEnvError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('.env.local') || msg.includes('가 비어 있습니다');
}

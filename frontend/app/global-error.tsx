'use client';

import { EnvErrorScreen, isEnvError } from '@/components/EnvErrorScreen';

// 루트 레이아웃(Providers → wagmi → contracts)에서 env 미설정이 던져지면 여기가 잡는다.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="ko">
      <body>
        {isEnvError(error) ? (
          <EnvErrorScreen />
        ) : (
          <main className="mx-auto flex min-h-[70vh] max-w-xl flex-col justify-center gap-4 px-4 py-10">
            <h1 className="text-xl font-bold">문제가 발생했습니다</h1>
            <p className="text-sm text-ink-secondary">
              네트워크 또는 RPC 상태를 확인한 뒤 다시 시도하세요.
            </p>
            <button
              onClick={reset}
              className="w-fit rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover"
            >
              다시 시도
            </button>
          </main>
        )}
      </body>
    </html>
  );
}

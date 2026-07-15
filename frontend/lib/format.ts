/** 주소·UID·해시 축약, 시각 포맷 등 표시 전용 헬퍼. */

/** 0x1234...abcd 형태로 축약 (기본 앞 6, 뒤 4) */
export function shorten(value: string, head = 6, tail = 4): string {
  if (!value) return '';
  if (value.length <= head + tail + 2) return value;
  return `${value.slice(0, head)}...${value.slice(-tail)}`;
}

/** uint64 초 단위 timestamp → 로컬 시각 문자열. 0 이면 '-' */
export function formatTime(sec: bigint | number | undefined): string {
  if (sec === undefined) return '-';
  const n = typeof sec === 'bigint' ? Number(sec) : sec;
  if (!n) return '-';
  return new Date(n * 1000).toLocaleString('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** 클립보드 복사 (실패해도 조용히 false) */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

'use client';

import {
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
  type HTMLAttributes,
} from 'react';
import { copyToClipboard } from '@/lib/format';

// ── Button ──
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

const VARIANT_CLASS: Record<Variant, string> = {
  primary:
    'bg-accent text-white hover:bg-accent-hover disabled:bg-ink-muted disabled:cursor-not-allowed',
  secondary:
    'bg-surface text-ink border border-line hover:bg-muted disabled:text-ink-muted disabled:cursor-not-allowed',
  ghost:
    'bg-transparent text-ink-secondary hover:text-ink hover:bg-muted disabled:text-ink-muted disabled:cursor-not-allowed',
  // Danger: 빨간 덩어리 금지 — 흰 배경 + 빨간 테두리·글자
  danger:
    'bg-surface text-danger border border-danger hover:bg-danger/5 disabled:opacity-50 disabled:cursor-not-allowed',
};

export function Button({
  variant = 'primary',
  loading = false,
  loadingText,
  children,
  className = '',
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  loading?: boolean;
  loadingText?: string;
}) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${VARIANT_CLASS[variant]} ${className}`}
    >
      {loading ? (
        <>
          <Spinner />
          {loadingText ?? children}
        </>
      ) : (
        children
      )}
    </button>
  );
}

function Spinner() {
  return (
    <span
      aria-hidden
      className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
    />
  );
}

// ── Card / Surface ──
export function Card({
  children,
  className = '',
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...props}
      className={`rounded-xl border border-line bg-surface p-5 ${className}`}
    >
      {children}
    </div>
  );
}

// ── Badge (상태 뱃지) ──
type Tone = 'success' | 'warning' | 'danger' | 'muted' | 'accent';
const TONE_CLASS: Record<Tone, string> = {
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-warning',
  danger: 'bg-danger/10 text-danger',
  muted: 'bg-muted text-ink-secondary',
  accent: 'bg-accent/10 text-accent',
};

export function Badge({
  tone = 'muted',
  children,
}: {
  tone?: Tone;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${TONE_CLASS[tone]}`}
    >
      {children}
    </span>
  );
}

// ── Mono (UID·주소·해시) ──
export function Mono({ children }: { children: ReactNode }) {
  return (
    <span className="font-mono text-[13px] text-ink-secondary break-all">
      {children}
    </span>
  );
}

// ── CopyButton (aria-label 필수) ──
export function CopyButton({
  value,
  label,
}: {
  value: string;
  label: string; // 예: "UID 복사", "지갑 주소 복사"
}) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      aria-label={label}
      onClick={async () => {
        const ok = await copyToClipboard(value);
        if (ok) {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1500);
        }
      }}
      className="inline-flex items-center rounded-md border border-line bg-surface px-2 py-1 text-xs font-medium text-ink-secondary hover:bg-muted"
    >
      {copied ? '복사됨 ✓' : '복사'}
    </button>
  );
}

// ── Alert (안내·경고·에러; 색상+아이콘+텍스트 병행) ──
export function Alert({
  tone,
  children,
  role = 'status',
}: {
  tone: 'warning' | 'danger' | 'accent' | 'success';
  children: ReactNode;
  role?: 'status' | 'alert';
}) {
  const cls: Record<string, string> = {
    warning: 'border-warning/40 bg-warning/5 text-warning',
    danger: 'border-danger/40 bg-danger/5 text-danger',
    accent: 'border-accent/40 bg-accent/5 text-accent',
    success: 'border-success/40 bg-success/5 text-success',
  };
  const icon: Record<string, string> = {
    warning: '⚠',
    danger: '⚠',
    accent: 'ℹ',
    success: '✓',
  };
  return (
    <div
      role={role}
      className={`flex gap-2 rounded-lg border px-3.5 py-3 text-sm ${cls[tone]}`}
    >
      <span aria-hidden className="mt-0.5 shrink-0">
        {icon[tone]}
      </span>
      <div className="text-ink">{children}</div>
    </div>
  );
}

/**
 * revert / 지갑 거절 / RPC 오류를 사람이 읽을 한국어 메시지로 바꾼다.
 * raw revert 문자열은 사용자에게 노출하지 않는다(원본은 콘솔에만).
 */
import { BaseError } from 'viem';

/** 커스텀 에러 이름 → UI 메시지 */
const CONTRACT_ERROR_MESSAGES: Record<string, string> = {
  NotEligible: '투표 자격 증명이 없습니다. 주최자에게 자격 발급을 요청하세요.',
  WrongEligibilitySchema: '참조한 증명이 이 선거의 자격 스키마가 아닙니다.',
  EligibilityRevoked: '자격 증명이 취소되었습니다. 주최자에게 문의하세요.',
  AlreadyVoted: '이미 투표하셨습니다. 1인 1표만 가능합니다.',
  InvalidSchema: '스키마를 찾을 수 없습니다. .env.local 의 스키마 UID를 확인하세요.',
  InvalidAttestation: '발급 조건을 충족하지 않아 거절되었습니다.',
  InvalidExpirationTime: '만료 시각이 올바르지 않습니다.',
  NotPayable: '이 스키마는 결제형 발급을 지원하지 않습니다.',
  InsufficientValue: '트랜잭션에 실린 금액이 부족합니다.',
  AccessDenied: '권한이 없습니다. 발급한 지갑(attester)만 취소할 수 있습니다.',
  AlreadyRevoked: '이미 취소된 attestation 입니다.',
  Irrevocable: '취소할 수 없는 attestation 입니다(발급 시 revocable=false 로 기록됨).',
  NotFound: '해당 attestation 을 찾을 수 없습니다. UID 를 확인하세요.',
};

const FALLBACK = '컨트랙트가 트랜잭션을 거절했습니다. 입력값과 네트워크를 확인한 뒤 다시 시도하세요.';
const RPC_FALLBACK = '네트워크 또는 RPC 상태를 확인한 뒤 다시 시도하세요.';

/**
 * viem 에러(BaseError) 또는 일반 Error 를 받아 사람이 읽을 메시지로 반환한다.
 * 매칭 순서: 사용자 거절 → 커스텀/EAS 에러 이름 → 잔액/네트워크/지갑 → 폴백.
 */
export function toUserMessage(err: unknown): string {
  // 개발 모드에서만 원본을 콘솔에 남긴다.
  if (process.env.NODE_ENV !== 'production') {
    console.error('[toUserMessage] raw error:', err);
  }

  if (err instanceof BaseError) {
    // 사용자 서명 거절 (EIP-1193 code 4001 / UserRejectedRequestError)
    const walked = err.walk();
    const name = (walked as { name?: string })?.name ?? '';
    const code = (walked as { code?: number })?.code;
    if (name === 'UserRejectedRequestError' || code === 4001) {
      return '지갑에서 서명을 취소했습니다.';
    }
    if (name === 'ChainMismatchError') {
      return 'Sepolia 네트워크로 전환하세요.';
    }
    if (name === 'ConnectorNotFoundError' || name === 'ProviderNotFoundError') {
      return 'MetaMask 등 지갑이 필요합니다.';
    }

    // 커스텀/EAS 에러 이름을 찾는다 (ContractFunctionRevertedError.data.errorName).
    const errorName = findContractErrorName(err);
    if (errorName && CONTRACT_ERROR_MESSAGES[errorName]) {
      return CONTRACT_ERROR_MESSAGES[errorName];
    }

    // 잔액 부족
    const msg = err.message.toLowerCase();
    if (
      msg.includes('insufficient funds') ||
      msg.includes('insufficient balance') ||
      name === 'InsufficientFundsError'
    ) {
      return '잔액이 부족합니다. 가스를 낼 Sepolia ETH 가 필요합니다.';
    }
    // revert 는 났지만 이름을 모를 때
    if (msg.includes('revert')) return FALLBACK;
    return RPC_FALLBACK;
  }

  if (err instanceof Error) {
    // 사용자 거절이 BaseError 로 안 감싸진 경우 대비
    const code = (err as { code?: number }).code;
    if (code === 4001) return '지갑에서 서명을 취소했습니다.';
    return RPC_FALLBACK;
  }

  return RPC_FALLBACK;
}

/** viem 에러 트리를 훑어 커스텀 에러 이름(errorName)을 찾는다. */
function findContractErrorName(err: BaseError): string | undefined {
  const revert = err.walk(
    (e) => (e as { name?: string })?.name === 'ContractFunctionRevertedError',
  ) as { data?: { errorName?: string } } | null;
  return revert?.data?.errorName;
}

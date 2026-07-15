'use client';

import { useState, useCallback } from 'react';
import { useConfig } from 'wagmi';
import { encodeAbiParameters } from 'viem';
import {
  ELIGIBILITY_SCHEMA_UID,
  ELIGIBILITY_PARAMS,
  ELECTION_ID,
} from './contracts';
import { runAttest, IDLE_TX, type TxState } from './attest';

/**
 * 특정 주소(voter)에게 자격 증명을 발급한다.
 *   EAS.attest(eligibility 스키마, recipient = voter, data = (electionId, eligible=true), refUID = 0)
 * eligibility 스키마는 resolver 가 없어 온체인에서 발급자를 강제하지 않는다.
 * "주최자만 발급"은 UI 게이팅(정책)이며 체인 강제가 아니다.
 */
export function useGrantEligibility() {
  const config = useConfig();
  const [state, setState] = useState<TxState>(IDLE_TX);

  const reset = useCallback(() => setState(IDLE_TX), []);

  const grant = useCallback(
    async (params: { organizer: `0x${string}`; voter: `0x${string}` }) => {
      const { organizer, voter } = params;
      const data = encodeAbiParameters(ELIGIBILITY_PARAMS, [ELECTION_ID, true]);
      return runAttest(
        config,
        {
          schema: ELIGIBILITY_SCHEMA_UID,
          recipient: voter, // 자격은 유권자(voter)에게 발급
          data,
          account: organizer, // 발급자(주최자)가 서명
        },
        setState,
      );
    },
    [config],
  );

  return { state, grant, reset };
}

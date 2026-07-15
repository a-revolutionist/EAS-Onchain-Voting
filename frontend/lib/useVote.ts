'use client';

import { useState, useCallback } from 'react';
import { useConfig } from 'wagmi';
import { encodeAbiParameters } from 'viem';
import { VOTE_SCHEMA_UID, VOTE_PARAMS, ELECTION_ID } from './contracts';
import { runAttest, IDLE_TX, type TxState } from './attest';

export type VotePhase = TxState['phase'];
export type VoteState = TxState;

/**
 * 투표 쓰기 흐름: vote 데이터 인코딩 → 공용 attest 흐름.
 * refUID 는 자격 UID(있으면) 또는 ZERO. 자격이 없으면 simulate 가 NotEligible 로 잡아 사유를 보여준다.
 */
export function useVote() {
  const config = useConfig();
  const [state, setState] = useState<TxState>(IDLE_TX);

  const reset = useCallback(() => setState(IDLE_TX), []);

  const vote = useCallback(
    async (params: {
      recipient: `0x${string}`;
      choice: number;
      refUID?: `0x${string}`;
    }) => {
      const { recipient, choice, refUID } = params;
      const data = encodeAbiParameters(VOTE_PARAMS, [ELECTION_ID, choice]);
      return runAttest(
        config,
        { schema: VOTE_SCHEMA_UID, recipient, data, refUID, account: recipient },
        setState,
      );
    },
    [config],
  );

  return { state, vote, reset };
}

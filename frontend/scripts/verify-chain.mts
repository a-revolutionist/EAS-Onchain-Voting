/**
 * pnpm verify:chain — .env.local 값이 체인과 맞는지 대조한다.
 *   - VotingResolver.eligibilitySchema() == NEXT_PUBLIC_ELIGIBILITY_SCHEMA_UID
 *   - vote 스키마의 resolver == NEXT_PUBLIC_VOTING_RESOLVER
 *   - vote 스키마 문자열 == 'string electionId,uint8 choice'
 *   - eligibility 스키마 문자열 == 'string electionId,bool eligible'
 *
 * 실행: node --env-file-if-exists=.env.local scripts/verify-chain.mts
 * (Node 가 .env.local 을 process.env 로 읽는다. 브라우저용 인라인과는 별개.)
 */
import { createPublicClient, http, getAddress } from 'viem';
import { sepolia } from 'viem/chains';
import {
  VOTING_RESOLVER,
  ELIGIBILITY_SCHEMA_UID,
  VOTE_SCHEMA_UID,
  ELIGIBILITY_SCHEMA_STR,
  VOTE_SCHEMA_STR,
  SCHEMA_REGISTRY,
  SCHEMA_REGISTRY_ABI,
  VOTING_RESOLVER_ABI,
  SEPOLIA_RPC_URL,
} from '../lib/contracts.ts';

const client = createPublicClient({ chain: sepolia, transport: http(SEPOLIA_RPC_URL) });

let failed = 0;
function check(label: string, ok: boolean, detail: string) {
  const mark = ok ? '✅' : '❌';
  if (!ok) failed++;
  console.log(`${mark} ${label}\n     ${detail}`);
}

function eqAddr(a: string, b: string): boolean {
  try {
    return getAddress(a) === getAddress(b);
  } catch {
    return a.toLowerCase() === b.toLowerCase();
  }
}

async function main() {
  console.log('대상 컨트랙트 재확인 (.env.local ↔ 체인)\n');
  console.log(`  VOTING_RESOLVER            = ${VOTING_RESOLVER}`);
  console.log(`  ELIGIBILITY_SCHEMA_UID     = ${ELIGIBILITY_SCHEMA_UID}`);
  console.log(`  VOTE_SCHEMA_UID            = ${VOTE_SCHEMA_UID}\n`);

  // 1) resolver.eligibilitySchema() == ELIGIBILITY_SCHEMA_UID
  const onchainEligUid = (await client.readContract({
    address: VOTING_RESOLVER,
    abi: VOTING_RESOLVER_ABI,
    functionName: 'eligibilitySchema',
  })) as string;
  check(
    'VotingResolver.eligibilitySchema() == NEXT_PUBLIC_ELIGIBILITY_SCHEMA_UID',
    onchainEligUid.toLowerCase() === ELIGIBILITY_SCHEMA_UID.toLowerCase(),
    `onchain=${onchainEligUid}`,
  );

  // 2) vote 스키마 조회 → resolver / 문자열 대조
  const voteSchema = (await client.readContract({
    address: SCHEMA_REGISTRY,
    abi: SCHEMA_REGISTRY_ABI,
    functionName: 'getSchema',
    args: [VOTE_SCHEMA_UID],
  })) as { uid: string; resolver: string; revocable: boolean; schema: string };

  check(
    'vote 스키마가 SchemaRegistry 에 등록되어 있다',
    voteSchema.uid.toLowerCase() === VOTE_SCHEMA_UID.toLowerCase(),
    `registry.uid=${voteSchema.uid}`,
  );
  check(
    'vote 스키마의 resolver == NEXT_PUBLIC_VOTING_RESOLVER',
    eqAddr(voteSchema.resolver, VOTING_RESOLVER),
    `onchain resolver=${voteSchema.resolver}`,
  );
  check(
    `vote 스키마 문자열 == '${VOTE_SCHEMA_STR}'`,
    voteSchema.schema === VOTE_SCHEMA_STR,
    `onchain='${voteSchema.schema}'`,
  );

  // 3) eligibility 스키마 조회 → 문자열 대조
  const eligSchema = (await client.readContract({
    address: SCHEMA_REGISTRY,
    abi: SCHEMA_REGISTRY_ABI,
    functionName: 'getSchema',
    args: [ELIGIBILITY_SCHEMA_UID],
  })) as { uid: string; resolver: string; revocable: boolean; schema: string };

  check(
    'eligibility 스키마가 SchemaRegistry 에 등록되어 있다',
    eligSchema.uid.toLowerCase() === ELIGIBILITY_SCHEMA_UID.toLowerCase(),
    `registry.uid=${eligSchema.uid}`,
  );
  check(
    `eligibility 스키마 문자열 == '${ELIGIBILITY_SCHEMA_STR}'`,
    eligSchema.schema === ELIGIBILITY_SCHEMA_STR,
    `onchain='${eligSchema.schema}'`,
  );

  console.log('');
  if (failed > 0) {
    console.error(`❌ ${failed}개 항목이 어긋납니다. .env.local 값을 확인하세요 (화면 만들기 전에 잡을 것).`);
    process.exit(1);
  }
  console.log('✅ 모든 항목 통과 — .env.local 값이 체인과 일치합니다.');
}

main().catch((e) => {
  console.error('verify:chain 실패:', e);
  process.exit(1);
});

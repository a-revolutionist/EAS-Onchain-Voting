import 'dotenv/config';
import { ethers } from 'ethers';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { EAS, SchemaEncoder, NO_EXPIRATION } = require('@ethereum-attestation-service/eas-sdk');

const ZERO = '0x' + '0'.repeat(64);
const provider = new ethers.JsonRpcProvider(process.env.SEPOLIA_RPC_URL);
const voter = new ethers.Wallet(process.env.VOTER_PRIVATE_KEY, provider);   // 유권자 본인
const me = await voter.getAddress();
const eas = new EAS(process.env.EAS_ADDRESS); eas.connect(voter);

// ★ resolver 에러 + EAS 자체 에러를 '둘 다' 등록해야 이름이 나온다
const iface = new ethers.Interface([
  'error NotEligible()', 'error WrongEligibilitySchema()',
  'error EligibilityRevoked()', 'error AlreadyVoted()',
  'error NotFound()',                        // ← EAS 가 내는 에러 (resolver 아님)
]);
const REASON = {
  NotEligible:            'resolver: 자격을 참조하지 않았거나 내 자격이 아니다',
  WrongEligibilitySchema: 'resolver: 참조한 증명이 자격 스키마가 아니다',
  EligibilityRevoked:     'resolver: 자격 증명이 취소되었다',
  AlreadyVoted:           'resolver: 이미 투표했다 (1인 1표)',
  NotFound:               'EAS: 그 refUID 의 증명이 아예 없다 → resolver 를 부르지도 않는다',
};

const enc = new SchemaEncoder('string electionId,uint8 choice');
const payload = enc.encodeData([
  { name: 'electionId', value: process.env.ELECTION_ID, type: 'string' },
  { name: 'choice',     value: 1,                        type: 'uint8'  },
]);

async function tryVote(label, refUID) {
  try {
    const tx = await eas.attest({
      schema: process.env.VOTE_SCHEMA_UID,
      data: { recipient: me, expirationTime: NO_EXPIRATION, revocable: true, refUID, data: payload },
    });
    await tx.wait();
    console.log(`${label}\n  ※ 예상과 달리 성공 — 설정을 확인하세요\n`);
  } catch (e) {
    const d = e?.info?.error?.data ?? e?.data;
    let name = null; try { name = iface.parseError(d)?.name; } catch {}
    console.log(`${label}`);
    console.log(`  거부됨 ✅  ${d}  →  ${name ?? e.shortMessage}`);
    if (name && REASON[name]) console.log(`  → ${REASON[name]}\n`);
  }
}

console.log('투표자:', me, '\n');

// ① 자격을 아예 참조하지 않음 → resolver 의 첫 검사에서 걸린다
await tryVote('① refUID = 0 (자격 미참조)', ZERO);

// ② 존재하지 않는 UID → EAS 가 resolver 를 부르기 '전에' 막는다
await tryVote('② refUID = 존재하지 않는 UID', '0x' + '11'.repeat(32));

// ③ 존재하지만 자격이 아닌 증명 → resolver 의 스키마 검사에서 걸린다
if (process.env.NOT_ELIGIBILITY_UID) {
  await tryVote('③ refUID = 자격이 아닌 증명 UID', process.env.NOT_ELIGIBILITY_UID);
} else {
  console.log('③ 건너뜀 — STEP 4-2 에서 나온 vote UID 를 .env 의 NOT_ELIGIBILITY_UID 에 넣으면 실행됩니다.');
}
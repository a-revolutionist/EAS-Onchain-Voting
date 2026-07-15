import 'dotenv/config';
import { ethers } from 'ethers';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { EAS, SchemaEncoder, NO_EXPIRATION } = require('@ethereum-attestation-service/eas-sdk');

const EAS_ADDRESS = process.env.EAS_ADDRESS;
const provider = new ethers.JsonRpcProvider(process.env.SEPOLIA_RPC_URL);

const voterWallet = new ethers.Wallet(process.env.VOTER_PRIVATE_KEY, provider);  // ★ 유권자
const voter = await voterWallet.getAddress();
const eas = new EAS(EAS_ADDRESS); eas.connect(voterWallet);
console.log('투표자:', voter);

// VotingResolver의 커스텀 에러를 알려줘야 사유가 '이름'으로 읽힌다 (없으면 raw hex)
const iface = new ethers.Interface([
  'error NotEligible()', 'error WrongEligibilitySchema()',
  'error EligibilityRevoked()', 'error AlreadyVoted()',
]);
const REASON = {
  NotEligible: '자격 증명이 없거나 내 것이 아닙니다 (관리자에게 자격 발급 요청)',
  WrongEligibilitySchema: '참조한 증명이 이 선거의 자격 스키마가 아닙니다',
  EligibilityRevoked: '자격 증명이 취소되었습니다',
  AlreadyVoted: '이미 투표했습니다 — 1인 1표 (다른 유권자 지갑으로 시도하세요)',
};

// ① 투표 (refUID = 관리자가 준 자격 UID). choice=1
const enc = new SchemaEncoder('string electionId,uint8 choice');
try {
  const tx = await eas.attest({
    schema: process.env.VOTE_SCHEMA_UID,
    data: {
      recipient: voter, expirationTime: NO_EXPIRATION, revocable: true,
      refUID: process.env.ELIGIBILITY_UID,          // ★ 관리자가 발급한 내 자격
      data: enc.encodeData([
        { name: 'electionId', value: process.env.ELECTION_ID, type: 'string' },
        { name: 'choice',     value: 1,                        type: 'uint8'  },
      ]),
    },
  });
  console.log('vote UID =', await tx.wait(), '(투표 성공)');
} catch (e) {
  const data = e?.info?.error?.data ?? e?.data;      // 예: 0x7c9a1cf9
  let name = null;
  try { name = iface.parseError(data)?.name; } catch {}
  console.error('투표 실패:', name ?? e.shortMessage ?? e.message);
  if (name) console.error('  →', REASON[name]);
  process.exit(1);
}

// ② 집계 조회 (VotingResolver를 직접 읽음 — 서명 불필요)
const resolver = new ethers.Contract(process.env.VOTING_RESOLVER, [
  'function tally(uint8) view returns (uint256)',
  'function hasVoted(address) view returns (bool)',
], provider);
console.log('choice=1 득표:', (await resolver.tally(1)).toString());
console.log('내가 투표함?:', await resolver.hasVoted(voter));
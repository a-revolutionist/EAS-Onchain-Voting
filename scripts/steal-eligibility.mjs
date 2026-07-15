// scripts/steal-eligibility.mjs — 남의 자격으로 투표 시도 (반드시 막혀야 한다)
import 'dotenv/config';
import { ethers } from 'ethers';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { EAS, SchemaEncoder, NO_EXPIRATION } = require('@ethereum-attestation-service/eas-sdk');

const provider = new ethers.JsonRpcProvider(process.env.SEPOLIA_RPC_URL);
const attacker = new ethers.Wallet(process.env.ADMIN_PRIVATE_KEY, provider);  // 유권자가 아닌 지갑
const eas = new EAS(process.env.EAS_ADDRESS); eas.connect(attacker);
const iface = new ethers.Interface(['error NotEligible()']);

const enc = new SchemaEncoder('string electionId,uint8 choice');
try {
  const tx = await eas.attest({
    schema: process.env.VOTE_SCHEMA_UID,
    data: {
      recipient: await attacker.getAddress(),
      expirationTime: NO_EXPIRATION, revocable: true,
      refUID: process.env.ELIGIBILITY_UID,   // ★ 유권자 A에게 발급된 자격을 도용
      data: enc.encodeData([
        { name: 'electionId', value: process.env.ELECTION_ID, type: 'string' },
        { name: 'choice',     value: 0,                        type: 'uint8'  },
      ]),
    },
  });
  await tx.wait();
  console.log('※ 예상과 달리 성공 — 설정을 확인하세요');
} catch (e) {
  const data = e?.info?.error?.data ?? e?.data;
  let name = null; try { name = iface.parseError(data)?.name; } catch {}
  console.log('예상대로 거부됨 ✅ 사유:', name ?? e.shortMessage);
  console.log('  → 자격의 recipient(유권자 A) 와 투표자(공격자)가 다르다');
}
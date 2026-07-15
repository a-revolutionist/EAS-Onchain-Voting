import 'dotenv/config';
import { ethers } from 'ethers';
import { createRequire } from 'module';                 // ★ eas-sdk CJS 로드 (lodash 우회) [R5]
const require = createRequire(import.meta.url);
const { EAS, SchemaEncoder, NO_EXPIRATION } = require('@ethereum-attestation-service/eas-sdk');

const EAS_ADDRESS = process.env.EAS_ADDRESS;            // .env에서 읽음
const ZERO = '0x0000000000000000000000000000000000000000000000000000000000000000';
const provider = new ethers.JsonRpcProvider(process.env.SEPOLIA_RPC_URL);

const admin = new ethers.Wallet(process.env.ADMIN_PRIVATE_KEY, provider);   // ★ 관리자
const voter = process.env.VOTER_ADDRESS;                                    // ★ 주소만 사용
const eas = new EAS(EAS_ADDRESS); eas.connect(admin);

console.log('관리자:', await admin.getAddress());
console.log('유권자:', voter, '(주소만 있으면 된다)');

// 관리자가 '이 주소는 이 선거의 유권자다'를 발급 — recipient = 유권자
const enc = new SchemaEncoder('string electionId,bool eligible');
const tx = await eas.attest({
  schema: process.env.ELIGIBILITY_SCHEMA_UID,
  data: {
    recipient: voter,                       // ★ 자격의 주인 = 유권자
    expirationTime: NO_EXPIRATION, revocable: true, refUID: ZERO,
    data: enc.encodeData([
      { name: 'electionId', value: process.env.ELECTION_ID, type: 'string' },
      { name: 'eligible',   value: true,                    type: 'bool'  },
    ]),
  },
});
console.log('ELIGIBILITY_UID =', await tx.wait(), '→ .env의 ELIGIBILITY_UID= 에 붙여넣기');
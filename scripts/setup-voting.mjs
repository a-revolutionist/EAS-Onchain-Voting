import 'dotenv/config';
import { ethers } from 'ethers';
import { createRequire } from 'module';                 // ★ eas-sdk를 CJS 빌드로 로드 (lodash ESM 이슈 우회) [R5]
const require = createRequire(import.meta.url);
const { SchemaRegistry } = require('@ethereum-attestation-service/eas-sdk');

const REGISTRY = process.env.SCHEMA_REGISTRY;         // .env에서 읽음
const ZERO_ADDR = '0x0000000000000000000000000000000000000000';
const ZERO_UID = '0x' + '0'.repeat(64);

const provider = new ethers.JsonRpcProvider(process.env.SEPOLIA_RPC_URL);
const admin = new ethers.Wallet(process.env.ADMIN_PRIVATE_KEY, provider);   // 스키마 등록 = 관리자
const reg = new SchemaRegistry(REGISTRY); reg.connect(admin);

// 조회 전용 — 서명 불필요
const registryRead = new ethers.Contract(REGISTRY, [
  'function getSchema(bytes32 uid) view returns (tuple(bytes32 uid, address resolver, bool revocable, string schema))',
], provider);

// ★ UID = keccak256(abi.encodePacked(스키마문자열, resolver주소, revocable)) — 결정적이라 미리 계산할 수 있다
const uidOf = (schema, resolver, revocable) =>
  ethers.solidityPackedKeccak256(['string', 'address', 'bool'], [schema, resolver, revocable]);

// 이미 있으면 건너뛰고, 없으면 등록 (몇 번을 실행해도 결과가 같다 = 멱등)
async function ensureSchema(label, schema, resolver, revocable = true) {
  const uid = uidOf(schema, resolver, revocable);
  const rec = await registryRead.getSchema(uid);
  if (rec.uid !== ZERO_UID) {
    console.log(`${label} = ${uid}  (이미 등록됨 — 건너뜀)`);
    return uid;
  }
  const tx = await reg.register({ schema, resolverAddress: resolver, revocable });
  console.log(`${label} = ${await tx.wait()}  (새로 등록)`);
  return uid;
}

// ① eligibility (resolver 없음) — 먼저 등록
//    ★ resolver=0 이라 UID 가 '스키마 문자열 + revocable' 로만 정해진다
//      → 같은 강의를 듣는 모든 사람의 UID 가 동일 → 첫 사람만 등록되고 나머지는 '건너뜀'이 정상
await ensureSchema('ELIGIBILITY_SCHEMA_UID', 'string electionId,bool eligible', ZERO_ADDR);

// ② vote 스키마 등록 — VOTING_RESOLVER가 채워진 뒤(=배포 후)에만 실행됨 (STEP 3-3)
//    ★ resolver 주소가 UID 재료에 들어가므로 이 UID 는 '내 배포'에만 해당한다 (사람마다 다름)
if (process.env.VOTING_RESOLVER) {
  await ensureSchema('VOTE_SCHEMA_UID', 'string electionId,uint8 choice', process.env.VOTING_RESOLVER);
} else {
  console.log('※ VOTING_RESOLVER 미설정 — 지금은 eligibility만 등록됨. resolver 배포(STEP 3-2) 후 다시 실행하세요(STEP 3-3).');
}
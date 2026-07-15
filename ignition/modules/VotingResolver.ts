import "dotenv/config";                                            // .env 로드
import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

const EAS_SEPOLIA = process.env.EAS_ADDRESS!;                     // .env에서 읽음

export default buildModule("VotingResolverModule", (m) => {
  // 자격 스키마 UID를 .env에서 직접 읽음 (4-1에서 채운 값) → 배포 시 --parameters 불필요
  const eligibilitySchema = process.env.ELIGIBILITY_SCHEMA_UID!;
  const resolver = m.contract("VotingResolver", [EAS_SEPOLIA, eligibilitySchema]);
  return { resolver };
});
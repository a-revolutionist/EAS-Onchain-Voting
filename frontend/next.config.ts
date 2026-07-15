import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 상위 저장소(Hardhat)의 lockfile 때문에 워크스페이스 루트가 잘못 추론된다.
  // 이 앱 폴더를 turbopack 루트로 고정한다.
  turbopack: { root: import.meta.dirname },
};

export default nextConfig;

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import { SchemaResolver } from "@ethereum-attestation-service/eas-contracts/contracts/resolver/SchemaResolver.sol";
import { IEAS, Attestation } from "@ethereum-attestation-service/eas-contracts/contracts/IEAS.sol";

/// @title VotingResolver
/// @notice 자격 증명을 가진 유권자만, 1인 1표로 투표하게 하고 표를 집계하는 resolver.
contract VotingResolver is SchemaResolver {
    error NotEligible();
    error WrongEligibilitySchema();
    error EligibilityRevoked();
    error AlreadyVoted();

    bytes32 public immutable eligibilitySchema;   // 인정할 자격 스키마 UID
    mapping(address => bool) public hasVoted;     // 투표자 → 투표 여부
    mapping(uint8 => uint256) public tally;       // 후보(choice) → 득표수

    constructor(IEAS eas, bytes32 _eligibilitySchema) SchemaResolver(eas) {
        eligibilitySchema = _eligibilitySchema;
    }

    // ※ view 아님 — hasVoted·tally에 '쓰기' 때문
    function onAttest(Attestation calldata attestation, uint256 /*value*/)
        internal
        override
        returns (bool)
    {
        // ① 자격 증명 참조 필수 + 유효성
        bytes32 ref = attestation.refUID;
        if (ref == bytes32(0)) revert NotEligible();
        Attestation memory elig = _eas.getAttestation(ref);
        if (elig.schema != eligibilitySchema) revert WrongEligibilitySchema();
        if (elig.revocationTime != 0) revert EligibilityRevoked();
        if (elig.recipient != attestation.attester) revert NotEligible(); // 자격은 투표자 본인 것

        // ② 중복 투표 차단
        if (hasVoted[attestation.attester]) revert AlreadyVoted();
        hasVoted[attestation.attester] = true;

        // ③ 집계 (vote.data = "string electionId,uint8 choice")
        (, uint8 choice) = abi.decode(attestation.data, (string, uint8));
        tally[choice] += 1;

        return true;
    }

    function onRevoke(Attestation calldata, uint256) internal pure override returns (bool) {
        return true;   // 취소는 항상 허용(집계 롤백은 이 랩 범위 밖)
    }
}
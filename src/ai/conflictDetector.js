export function detectConflict({ factCheck, openaiTotal, anthropicTotal }) {
    const totalHallucinations =
        factCheck.openai.hallucinations.length + factCheck.anthropic.hallucinations.length;
    const totalMismatches =
        factCheck.openai.mismatches.length + factCheck.anthropic.mismatches.length;
    const scoreDiff = Math.abs(openaiTotal - anthropicTotal);

    // 우선순위: 할루시네이션 > 검색 불일치 > AI 간 불일치
    if (totalHallucinations > 0) {
        return {
            hasConflict: true,
            conflictType: "HALLUCINATION",
            severity: "HIGH",
            userMessage: "AI 답변에서 사실과 다른 내용이 감지됐습니다. 이 답변을 그대로 사용하지 마세요.",
            actionRequired: true,
        };
    }

    if (totalMismatches > 0) {
        return {
            hasConflict: true,
            conflictType: "SEARCH_MISMATCH",
            severity: "MEDIUM",
            userMessage: "검색 결과와 AI 답변 사이에 불일치가 발견됐습니다. 출처를 직접 확인해보세요.",
            actionRequired: true,
        };
    }

    if (scoreDiff >= 10) {
        return {
            hasConflict: true,
            conflictType: "AI_DISAGREEMENT",
            severity: "LOW",
            userMessage: "두 AI가 서로 다른 답변을 제시했습니다. 중요한 의사결정에 사용하기 전에 추가 확인을 권장합니다.",
            actionRequired: false,
        };
    }

    return {
        hasConflict: false,
        conflictType: "NONE",
        severity: "NONE",
        userMessage: null,
        actionRequired: false,
    };
}

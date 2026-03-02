export function calculateTrustScore({ factCheck, searchResults, openaiAnswer, anthropicAnswer }) {
    let score = 50;
    const reasons = [];

    // 1. 검색 결과 일치 여부 (+30)
    if (searchResults && searchResults.length > 0) {
        const openaiVerified = factCheck.openai.verified.length > 0;
        const anthropicVerified = factCheck.anthropic.verified.length > 0;

        if (openaiVerified && anthropicVerified) {
            score += 30;
            reasons.push("두 AI 모두 검색 결과와 일치 (+30)");
        } else if (openaiVerified || anthropicVerified) {
            score += 15;
            reasons.push("한 AI만 검색 결과와 일치 (+15)");
        } else {
            reasons.push("검색 결과와 일치하는 AI 없음 (+0)");
        }
    } else {
        reasons.push("검색 결과 없음 (+0)");
    }

    // 2. 두 AI 답변 일치 여부 (+20)
    const shorter = openaiAnswer.length < anthropicAnswer.length ? openaiAnswer : anthropicAnswer;
    const longer = openaiAnswer.length >= anthropicAnswer.length ? openaiAnswer : anthropicAnswer;
    const similarity = shorter.length / longer.length;

    if (similarity > 0.5) {
        score += 20;
        reasons.push("두 AI 답변이 유사함 (+20)");
    } else {
        reasons.push("두 AI 답변이 다름 (+0)");
    }

    // 3. 할루시네이션 감점
    const totalHallucinations =
        factCheck.openai.hallucinations.length + factCheck.anthropic.hallucinations.length;
    const totalMismatches =
        factCheck.openai.mismatches.length + factCheck.anthropic.mismatches.length;

    if (totalHallucinations > 0) {
        score -= 20;
        reasons.push(`할루시네이션 감지 (-20, ${totalHallucinations}건)`);
    }
    if (totalMismatches > 0) {
        score -= 10;
        reasons.push(`검색 결과 불일치 (-10, ${totalMismatches}건)`);
    }

    score = Math.max(0, Math.min(100, score));

    let level;
    if (score >= 80) level = "높음";
    else if (score >= 60) level = "보통";
    else level = "낮음";

    return { score, level, reason: reasons.join(" | ") };
}
import { askBoth } from "./ai/orchestrator.js";
import { calculateTrustScore } from "./ai/trustScore.js";
import { detectConflict } from "./ai/conflictDetector.js";

const questions = [
    "삼성전자의 2024년 영업이익은 얼마인가요?",
    "GPT-4o는 언제 출시됐나요?",
];

for (const question of questions) {
    console.log(`\n${"=".repeat(50)}`);
    console.log(`질문: ${question}`);
    console.log("=".repeat(50));

    const { type, openai, anthropic, analysisLog, winner, finalAnswer } = await askBoth(question);

    console.log(`\n=== 질문 유형: ${type === "realtime" ? "실시간 정보" : "일반 지식"} ===`);
    console.log("\n=== [내부 로그] 비교 분석 ===");
    console.log(analysisLog);
    console.log("\n=== 판정 결과 ===");
    console.log(`승자: ${winner === "openai" ? "OpenAI" : "Anthropic"}`);
    const trust = calculateTrustScore({
        factCheck: analysisLog.factCheck,
        searchResults: analysisLog.searchResults,
        openaiAnswer: openai,
        anthropicAnswer: anthropic,
    });
    const emoji = trust.level === "높음" ? "✅" : trust.level === "보통" ? "⚠️" : "❌";
    console.log(`\n=== 신뢰도 ===`);
    console.log(`${emoji} ${trust.level} (${trust.score}%) — ${trust.reason}`);
    const conflict = detectConflict({
        factCheck: analysisLog.factCheck,
        openaiTotal: analysisLog.openaiTotal,
        anthropicTotal: analysisLog.anthropicTotal,
    });
    if (conflict.conflictType !== "NONE") {
        const severityEmoji = conflict.severity === "HIGH" ? "🚨" : conflict.severity === "MEDIUM" ? "⚠️" : "💡";
        console.log(`\n=== ${severityEmoji} 주의 알림 ===`);
        console.log(conflict.userMessage);
        console.log(`추가 확인 권장: ${conflict.actionRequired ? "예" : "아니오"}`);
    }
    console.log("\n=== 최종 답변 (사용자에게 전달) ===");
    console.log(finalAnswer);
}
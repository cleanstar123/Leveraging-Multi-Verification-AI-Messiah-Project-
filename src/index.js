import { askBoth } from "./ai/orchestrator.js";
import { calculateTrustScore } from "./ai/trustScore.js";
import { detectConflict } from "./ai/conflictDetector.js";

const questions = [
    "1부터 10까지의 합을 구하는 함수를 작성해줘",
    "피보나치 수열의 n번째 값을 반환하는 함수를 작성해줘. 성능을 고려해서.",
];

for (const question of questions) {
    console.log(`\n${"=".repeat(50)}`);
    console.log(`질문: ${question}`);
    console.log("=".repeat(50));

    const result = await askBoth(question);

    const typeLabel = result.type === "realtime" ? "실시간 정보" : result.type === "coding" ? "코딩" : "일반 지식";
    console.log(`\n=== 질문 유형: ${typeLabel} ===`);

    if (result.type === "coding") {
        const { codingResult } = result;
        const verdictMessages = {
            MATCH: "두 코드 실행 결과 일치 — 신뢰도 높음",
            MISMATCH: "두 코드 실행 결과 불일치 — 추가 확인 필요",
            OPENAI_ONLY: "OpenAI 코드만 실행 성공",
            ANTHROPIC_ONLY: "Anthropic 코드만 실행 성공",
            BOTH_FAILED: "두 코드 모두 실행 실패",
        };

        console.log("\n=== 코드 실행 결과 ===");
        console.log("[OpenAI]");
        console.log(`실행 결과: ${codingResult.openai.output.trim() || codingResult.openai.code}`);
        console.log(`실행 시간: ${codingResult.openai.executionTime}ms ${codingResult.openai.success ? "✅" : "❌"}`);
        console.log("\n[Anthropic]");
        console.log(`실행 결과: ${codingResult.anthropic.output.trim() || codingResult.anthropic.code}`);
        console.log(`실행 시간: ${codingResult.anthropic.executionTime}ms ${codingResult.anthropic.success ? "✅" : "❌"}`);
        console.log(`\n판정: ${verdictMessages[codingResult.verdict]}`);

        if (codingResult.finalCode) {
            console.log("\n=== 최종 선택 코드 ===");
            console.log(codingResult.finalCode);
        }
    } else {
        const { openai, anthropic, analysisLog, winner, finalAnswer } = result;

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
}
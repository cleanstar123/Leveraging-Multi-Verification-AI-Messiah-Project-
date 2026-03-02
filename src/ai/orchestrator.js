import { askOpenAI } from "./openai.js";
import { askAnthropic } from "./anthropic.js";
import { compareResponses } from "./comparator.js";
import { classifyQuestion } from "./classifier.js";
import { askBothWithSearch } from "./ragOrchestrator.js";
import { askBothCoding } from "./codingOrchestrator.js";

export async function askBoth(question) {
    const type = await classifyQuestion(question);

    if (type === "coding") {
        const codingResult = await askBothCoding(question);
        return { type, codingResult };
    }

    let openai, anthropic;

    if (type === "realtime") {
        const result = await askBothWithSearch(question);
        openai = result.openai;
        anthropic = result.anthropic;
    } else {
        [openai, anthropic] = await Promise.all([
            askOpenAI(question),
            askAnthropic(question),
        ]);
    }

    const { analysisLog, winner, finalAnswer } = await compareResponses(question, openai, anthropic);

    return { type, openai, anthropic, analysisLog, winner, finalAnswer };
}
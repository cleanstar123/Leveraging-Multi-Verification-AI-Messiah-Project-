import dotenv from "dotenv";
dotenv.config({ override: true });
import OpenAI from "openai";
import Anthropic from "@anthropic-ai/sdk";
import { executeCode } from "./codeExecutor.js";

const openaiClient = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const anthropicClient = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

function extractCode(text) {
    const match = text.match(/```(?:\w*)\n([\s\S]*?)```/);
    return match ? match[1].trim() : text.trim();
}

function detectLanguage(code) {
    return /\b(def\s+\w+|import\s+\w)/.test(code) ? "python" : "javascript";
}

function extractFunction(code) {
    const lang = detectLanguage(code);

    let nameMatch;
    if (lang === "python") {
        nameMatch = code.match(/def\s+(\w+)\s*\(([^)]*)\)/);
    } else {
        nameMatch = code.match(/function\s+(\w+)\s*\(([^)]*)\)/)
            || code.match(/const\s+(\w+)\s*=\s*(?:\(([^)]*)\)|(\w+))\s*=>/);
    }
    if (!nameMatch) return null;

    const name = nameMatch[1];
    const params = (nameMatch[2] || "").split(",").filter((p) => p.trim()).length;

    return { name, params, lang };
}

function generateTestCall(code) {
    const func = extractFunction(code);
    if (!func) return null;

    const defaultArgs = ["", "10", "10, 5"];
    const args = defaultArgs[Math.min(func.params, 2)];

    if (func.lang === "python") {
        return `print(${func.name}(${args}))`;
    }
    return `console.log(${func.name}(${args}));`;
}

function needsTestCall(code) {
    const hasFunc = /function\s+\w+\s*\(|const\s+\w+\s*=|def\s+\w+\s*\(/.test(code);
    const hasOutput = /console\.log|print\s*\(/.test(code);
    return hasFunc && !hasOutput;
}

function isValidOutput(output, code) {
    if (!output || output.trim() === "") return false;
    if (output.trim() === code.trim()) return false;
    return true;
}

export async function askBothCoding(question) {
    const prompt = `코드만 반환해줘. 설명 없이 실행 가능한 코드만.\n\n${question}`;

    const [openaiRes, anthropicRes] = await Promise.all([
        openaiClient.chat.completions.create({
            model: "gpt-4o",
            messages: [{ role: "user", content: prompt }],
        }),
        anthropicClient.messages.create({
            model: "claude-sonnet-4-20250514",
            max_tokens: 1024,
            messages: [{ role: "user", content: prompt }],
        }),
    ]);

    const openaiRaw = extractCode(openaiRes.choices[0].message.content);
    const anthropicRaw = extractCode(anthropicRes.content[0].text);

    // 함수 정의만 있으면 호출 코드를 자동 생성해서 추가
    const openaiCall = needsTestCall(openaiRaw) ? generateTestCall(openaiRaw) : null;
    const anthropicCall = needsTestCall(anthropicRaw) ? generateTestCall(anthropicRaw) : null;

    const openaiCode = openaiCall ? `${openaiRaw}\n${openaiCall}` : openaiRaw;
    const anthropicCode = anthropicCall ? `${anthropicRaw}\n${anthropicCall}` : anthropicRaw;

    const [openaiExec, anthropicExec] = await Promise.all([
        executeCode(openaiCode),
        executeCode(anthropicCode),
    ]);

    // 출력이 비어있거나 코드 자체가 출력되면 실패 처리
    const openaiValid = openaiExec.success && isValidOutput(openaiExec.output, openaiRaw);
    const anthropicValid = anthropicExec.success && isValidOutput(anthropicExec.output, anthropicRaw);

    let verdict, winner, finalCode;

    const openaiOutput = openaiExec.output.trim();
    const anthropicOutput = anthropicExec.output.trim();

    if (openaiValid && anthropicValid) {
        if (openaiOutput === anthropicOutput) {
            verdict = "MATCH";
            winner = "tie";
            finalCode = openaiRaw;
        } else {
            verdict = "MISMATCH";
            winner = openaiExec.executionTime <= anthropicExec.executionTime ? "openai" : "anthropic";
            finalCode = winner === "openai" ? openaiRaw : anthropicRaw;
        }
    } else if (openaiValid) {
        verdict = "OPENAI_ONLY";
        winner = "openai";
        finalCode = openaiRaw;
    } else if (anthropicValid) {
        verdict = "ANTHROPIC_ONLY";
        winner = "anthropic";
        finalCode = anthropicRaw;
    } else {
        verdict = "BOTH_FAILED";
        winner = "none";
        finalCode = null;
    }

    return {
        openai: {
            code: openaiRaw,
            output: openaiValid ? openaiOutput : (openaiExec.error || "출력 없음"),
            success: openaiValid,
            executionTime: openaiExec.executionTime,
        },
        anthropic: {
            code: anthropicRaw,
            output: anthropicValid ? anthropicOutput : (anthropicExec.error || "출력 없음"),
            success: anthropicValid,
            executionTime: anthropicExec.executionTime,
        },
        verdict,
        winner,
        finalCode,
    };
}
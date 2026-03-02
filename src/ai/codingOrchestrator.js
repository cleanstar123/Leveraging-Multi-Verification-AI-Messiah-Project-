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

function hasFunctionOnly(code) {
    const hasFunc = /function\s+\w+\s*\(|const\s+\w+\s*=|def\s+\w+\s*\(/.test(code);
    const hasOutput = /console\.log|print\s*\(/.test(code);
    return hasFunc && !hasOutput;
}

async function generateTestCall(code) {
    const response = await openaiClient.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
            {
                role: "system",
                content: `아래 코드의 함수를 테스트하는 호출 코드 한 줄만 작성해줘.
print() 또는 console.log()로 결과를 출력하게 해줘.
코드만 반환하고 설명은 쓰지 마.`,
            },
            { role: "user", content: code },
        ],
    });
    return extractCode(response.choices[0].message.content);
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

    // 함수 정의만 있으면 판단자에게 호출 코드 생성 요청
    const [openaiCall, anthropicCall] = await Promise.all([
        hasFunctionOnly(openaiRaw) ? generateTestCall(openaiRaw) : null,
        hasFunctionOnly(anthropicRaw) ? generateTestCall(anthropicRaw) : null,
    ]);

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
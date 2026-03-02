import dotenv from "dotenv";
dotenv.config({ override: true });
import OpenAI from "openai";
import Anthropic from "@anthropic-ai/sdk";
import { search } from "../search/webSearch.js";

const openaiClient = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const anthropicClient = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export async function askBothWithSearch(question) {
    const searchResults = await search(question);
    const searchText = searchResults
        .map((r, i) => `${i + 1}. [${r.title}]\n   ${r.content}`)
        .join("\n\n");

    const prompt = `아래 검색 결과를 참고해서 질문에 답변해줘.
검색 결과에 있는 정보는 반드시 활용하고,
검색 결과에 없는 내용은 추측하지 말아줘.

[검색 결과]
${searchText}

[질문]
${question}`;

    const [openai, anthropic] = await Promise.all([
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

    return {
        searchResults,
        openai: openai.choices[0].message.content,
        anthropic: anthropic.content[0].text,
    };
}
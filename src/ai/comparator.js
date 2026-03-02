import dotenv from "dotenv";
dotenv.config({ override: true });
import OpenAI from "openai";
import { search } from "../search/webSearch.js";

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function compareResponses(question, openaiResponse, anthropicResponse) {
    const searchResults = await search(question);
    const searchText = searchResults
        .map((r, i) => `${i + 1}. [${r.title}]\n   ${r.content}`)
        .join("\n\n");

    const prompt = `너는 두 AI 답변의 사실 정확성을 웹 검색 결과와 크로스체크하는 팩트체커야.
절대로 답변을 직접 새로 작성하지 마.

아래 절차를 반드시 따라:

1단계: 각 AI 답변에서 사실적 주장(factual claim)을 추출해.
2단계: 각 주장을 웹 검색 결과와 대조해서 일치/불일치/확인불가로 분류해.
3단계: 검색 결과와 불일치하거나 검색 결과에서 확인할 수 없는 내용은 할루시네이션 의심으로 표시해.
4단계: 각 답변을 아래 기준으로 1~10점 채점해.
5단계: 검색 결과 기반으로 더 사실에 가까운 답변을 선택해.

평가 기준:
- 정확성: 검색 결과와 대조했을 때 사실적 주장의 일치도
- 완성도: 질문에 대한 답변의 충분함과 빠짐없는 정도
- 실용성: 실제로 활용할 수 있는 유용한 정보인지
- 가독성: 문장 구성, 포맷, 읽기 쉬운 정도

[질문]
${question}

[웹 검색 결과]
${searchText}

[OpenAI 답변]
${openaiResponse}

[Anthropic 답변]
${anthropicResponse}

반드시 아래 JSON 형식으로만 응답해줘 (JSON 외의 텍스트 없이):
{
  "openai": {
    "claims": [
      { "claim": "추출한 사실적 주장", "verdict": "일치|불일치|확인불가", "evidence": "판단 근거" }
    ],
    "정확성": { "score": 0, "reason": "" },
    "완성도": { "score": 0, "reason": "" },
    "실용성": { "score": 0, "reason": "" },
    "가독성": { "score": 0, "reason": "" }
  },
  "anthropic": {
    "claims": [
      { "claim": "추출한 사실적 주장", "verdict": "일치|불일치|확인불가", "evidence": "판단 근거" }
    ],
    "정확성": { "score": 0, "reason": "" },
    "완성도": { "score": 0, "reason": "" },
    "실용성": { "score": 0, "reason": "" },
    "가독성": { "score": 0, "reason": "" }
  },
  "selectionReason": "검색 결과 기반 최종 선택 근거"
}`;

    const response = await client.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: prompt }],
    });

    const text = response.choices[0].message.content;

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    const scores = JSON.parse(jsonMatch[0]);

    const criteria = ["정확성", "완성도", "실용성", "가독성"];
    const openaiTotal = criteria.reduce((sum, c) => sum + scores.openai[c].score, 0);
    const anthropicTotal = criteria.reduce((sum, c) => sum + scores.anthropic[c].score, 0);

    const winner = openaiTotal >= anthropicTotal ? "openai" : "anthropic";

    const scoreTable = criteria.map((c) => ({
        항목: c,
        openai: scores.openai[c].score,
        anthropic: scores.anthropic[c].score,
        openai_reason: scores.openai[c].reason,
        anthropic_reason: scores.anthropic[c].reason,
    }));

    const filterClaims = (claims, verdict) =>
        claims.filter((c) => c.verdict === verdict);

    return {
        analysisLog: {
            searchResults,
            factCheck: {
                openai: {
                    mismatches: filterClaims(scores.openai.claims, "불일치"),
                    hallucinations: filterClaims(scores.openai.claims, "확인불가"),
                    verified: filterClaims(scores.openai.claims, "일치"),
                },
                anthropic: {
                    mismatches: filterClaims(scores.anthropic.claims, "불일치"),
                    hallucinations: filterClaims(scores.anthropic.claims, "확인불가"),
                    verified: filterClaims(scores.anthropic.claims, "일치"),
                },
            },
            scoreTable,
            openaiTotal,
            anthropicTotal,
            selectionReason: scores.selectionReason,
        },
        winner,
        finalAnswer: winner === "openai" ? openaiResponse : anthropicResponse,
    };
}
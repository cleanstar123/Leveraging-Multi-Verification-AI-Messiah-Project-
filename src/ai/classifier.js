import dotenv from "dotenv";
dotenv.config({ override: true });
import OpenAI from "openai";

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function classifyQuestion(question) {
    const response = await client.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
            {
                role: "system",
                content: `사용자 질문을 아래 세 유형 중 하나로 분류해.
반드시 "realtime", "coding", "general" 중 하나만 응답해. 다른 텍스트는 절대 포함하지 마.

- realtime: 최신 정보, 구체적 수치, 날짜, 뉴스, 기업 실적, 인물 근황, 시세, 통계 등 검색이 필요한 질문
- coding: 함수 작성, 알고리즘 구현, 코드 최적화, 코드 작성 요청. "작성해줘", "구현해줘", "코드로", "함수" 등의 키워드나 특정 언어(파이썬, 자바스크립트 등)가 명시된 질문
- general: 개념 설명, 이론 등 검색이나 코드 작성 없이 답변 가능한 질문`,
            },
            { role: "user", content: question },
        ],
    });

    const result = response.choices[0].message.content.trim().toLowerCase();
    if (result === "realtime") return "realtime";
    if (result === "coding") return "coding";
    return "general";
}
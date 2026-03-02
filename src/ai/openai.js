import dotenv from "dotenv";
dotenv.config({ override: true });
import OpenAI from "openai";

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function askOpenAI(question) {
    const response = await client.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: question }],
    });

    return response.choices[0].message.content;
}
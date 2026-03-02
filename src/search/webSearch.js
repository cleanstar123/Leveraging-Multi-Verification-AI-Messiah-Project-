import dotenv from "dotenv";
dotenv.config({ override: true });

import { tavily } from "@tavily/core";

const client = tavily({ apiKey: process.env.TAVILY_API_KEY });

export async function search(query) {
    const response = await client.search(query, { maxResults: 5 });

    return response.results.map((item) => ({
        title: item.title,
        content: item.content,
    }));
}
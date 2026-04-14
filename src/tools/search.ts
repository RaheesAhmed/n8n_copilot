import { DuckDuckGoSearch } from "@langchain/community/tools/duckduckgo_search";
import { TavilySearch } from "@langchain/tavily";
import { tool } from "langchain";

const createSearchTool = () => {
  const tavilyKey = process.env.TAVILY_API_KEY;

  const searchFn = async (input: { query?: string; input?: string }) => {
    const query = input.query || input.input || "";
    if (tavilyKey) {
      const tavily = new TavilySearch({ maxResults: 5 });
      return await tavily.invoke({ query });
    }
    const ddg = new DuckDuckGoSearch({ maxResults: 3 });
    return await ddg.invoke(query);
  };

  return tool(searchFn, {
    name: "web_search",
    description: "Search the web for latest information about n8n nodes, integrations, and workflows. Use this when you need current or updated information.",
    schema: {
      type: "object",
      properties: {
        query: { type: "string", description: "The search query" },
        input: { type: "string", description: "The search query" },
      },
    },
  });
};

export const webSearch = createSearchTool();

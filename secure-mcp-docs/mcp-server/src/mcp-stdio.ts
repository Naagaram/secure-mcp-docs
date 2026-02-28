import readline from "node:readline";
import { getDoc, listSources, searchDocs } from "./tools/store.js";

type JsonRpcRequest = {
  jsonrpc: "2.0";
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
};

type ToolCallParams = {
  name: string;
  arguments?: Record<string, unknown>;
};

function write(message: unknown): void {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

function success(id: string | number | null | undefined, result: unknown): void {
  write({ jsonrpc: "2.0", id: id ?? null, result });
}

function failure(id: string | number | null | undefined, code: number, message: string): void {
  write({
    jsonrpc: "2.0",
    id: id ?? null,
    error: { code, message },
  });
}

function toolListResult() {
  return {
    tools: [
      {
        name: "search_docs",
        description: "Semantic-style search over trusted security documentation chunks",
        inputSchema: {
          type: "object",
          properties: {
            query: { type: "string" },
          },
          required: ["query"],
        },
      },
      {
        name: "get_doc",
        description: "Fetch a trusted documentation chunk by URI",
        inputSchema: {
          type: "object",
          properties: {
            uri: { type: "string" },
          },
          required: ["uri"],
        },
      },
      {
        name: "list_sources",
        description: "List trusted documentation providers",
        inputSchema: {
          type: "object",
          properties: {},
        },
      },
    ],
  };
}

function handleToolCall(params: ToolCallParams): unknown {
  const maxClassification = process.env.MCP_MAX_CLASSIFICATION ?? "public";
  if (params.name === "search_docs") {
    const query = String(params.arguments?.query ?? "").trim();
    if (!query) {
      throw new Error("query is required");
    }
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({ results: searchDocs(query, maxClassification) }),
        },
      ],
    };
  }

  if (params.name === "get_doc") {
    const uri = String(params.arguments?.uri ?? "").trim();
    if (!uri) {
      throw new Error("uri is required");
    }
    const result = getDoc(uri, maxClassification);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({ result }),
        },
      ],
      isError: result === null,
    };
  }

  if (params.name === "list_sources") {
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({ sources: listSources() }),
        },
      ],
    };
  }

  throw new Error(`unknown tool: ${params.name}`);
}

function handleRequest(req: JsonRpcRequest): void {
  try {
    if (req.method === "initialize") {
      success(req.id, {
        protocolVersion: "2024-11-05",
        capabilities: {
          tools: {},
        },
        serverInfo: {
          name: "secure-mcp-docs",
          version: "0.1.0",
        },
      });
      return;
    }

    if (req.method === "notifications/initialized") {
      return;
    }

    if (req.method === "tools/list") {
      success(req.id, toolListResult());
      return;
    }

    if (req.method === "tools/call") {
      const params = (req.params ?? {}) as unknown as ToolCallParams;
      success(req.id, handleToolCall(params));
      return;
    }

    if (req.method === "ping") {
      success(req.id, { ok: true });
      return;
    }

    failure(req.id, -32601, `method not found: ${req.method}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    failure(req.id, -32000, message);
  }
}

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

rl.on("line", (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    const req = JSON.parse(trimmed) as JsonRpcRequest;
    if (req.jsonrpc !== "2.0" || !req.method) {
      failure(req.id, -32600, "invalid request");
      return;
    }
    handleRequest(req);
  } catch {
    failure(null, -32700, "parse error");
  }
});

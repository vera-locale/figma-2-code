import Anthropic from "@anthropic-ai/sdk";
import { buildSystemPrompt, buildUserPrompt } from "./prompts.js";
import type { FigmaNode } from "../figma/types.js";
import type { DesignRules } from "../config/types.js";

export interface GeneratedComponent {
  componentName: string;
  fileName: string;
  code: string;
  dependencies: string[];
  notes: string;
}

const DEFAULT_MODEL = "claude-sonnet-4-6";
const DEFAULT_MAX_TOKENS = 8192;
const FIGMA_MCP_URL = "http://localhost:3845/sse";

export class ClaudeClient {
  private client: Anthropic;
  private model: string;
  private maxTokens: number;
  private systemPrompt: string;

  constructor(
    apiKey: string,
    model = DEFAULT_MODEL,
    maxTokens = DEFAULT_MAX_TOKENS,
    rules?: DesignRules
  ) {
    this.client = new Anthropic({ apiKey });
    this.model = model;
    this.maxTokens = maxTokens;
    this.systemPrompt = buildSystemPrompt(rules);
  }

  async generateComponent(
    node: FigmaNode,
    imageUrl?: string | null
  ): Promise<GeneratedComponent> {
    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: this.maxTokens,
      system: [
        {
          type: "text",
          text: this.systemPrompt,
          cache_control: { type: "ephemeral" },
        },
      ],
      messages: [
        {
          role: "user",
          content: buildUserPrompt(node, imageUrl),
        },
      ],
    });

    const textBlock = response.content.find((b) => b.type === "text");
    if (!textBlock || textBlock.type !== "text") {
      throw new Error("No text response from Claude");
    }

    try {
      const raw = textBlock.text
        .replace(/^```(?:json)?\n?/, "")
        .replace(/\n?```$/, "")
        .trim();
      return JSON.parse(raw) as GeneratedComponent;
    } catch {
      throw new Error(`Failed to parse Claude response as JSON:\n${textBlock.text}`);
    }
  }

  async generateComponentViaMCP(
    nodeId: string,
    fileId: string,
    mcpServerUrl = FIGMA_MCP_URL
  ): Promise<GeneratedComponent> {
    const userPrompt = `You have access to Figma design data through the connected MCP server.

Retrieve the design for:
- Figma File ID: ${fileId}
- Node ID: ${nodeId}

Use the available Figma MCP tools to get the component's layout, colors, typography, and variant states.
Then generate a production-ready React TypeScript Tailwind CVA component.

Return ONLY the JSON object (no markdown fences, no extra text):
{
  "componentName": "PascalCase",
  "fileName": "kebab-case.tsx",
  "code": "full TSX content as a string",
  "dependencies": ["class-variance-authority", "clsx", "tailwind-merge"],
  "notes": "brief implementation notes"
}`;

    // mcp_servers is a beta feature not yet reflected in SDK types
    const response = await (this.client.beta.messages.create as (
      ...args: unknown[]
    ) => Promise<{ content: Array<{ type: string; text?: string }> }>)({
      model: this.model,
      max_tokens: this.maxTokens,
      betas: ["mcp-client-2025-04-04"],
      mcp_servers: [{ type: "url", url: mcpServerUrl, name: "figma" }],
      system: [
        {
          type: "text",
          text: this.systemPrompt,
          cache_control: { type: "ephemeral" },
        },
      ],
      messages: [{ role: "user", content: userPrompt }],
    });

    const textBlock = response.content.find((b) => b.type === "text");
    if (!textBlock || !textBlock.text) {
      throw new Error("No text response from Claude MCP session");
    }

    const raw = textBlock.text
      .replace(/^```(?:json)?\n?/, "")
      .replace(/\n?```$/, "")
      .trim();

    try {
      return JSON.parse(raw) as GeneratedComponent;
    } catch {
      throw new Error(`Failed to parse Claude MCP response as JSON:\n${textBlock.text}`);
    }
  }

  async refineComponent(
    previousCode: string,
    feedback: string
  ): Promise<GeneratedComponent> {
    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: this.maxTokens,
      system: [
        {
          type: "text",
          text: this.systemPrompt,
          cache_control: { type: "ephemeral" },
        },
      ],
      messages: [
        {
          role: "user",
          content: `Here is the previously generated component:\n\`\`\`tsx\n${previousCode}\n\`\`\`\n\nUser feedback: ${feedback}\n\nRefine the component based on this feedback and return the updated JSON.`,
        },
      ],
    });

    const textBlock = response.content.find((b) => b.type === "text");
    if (!textBlock || textBlock.type !== "text") {
      throw new Error("No text response from Claude");
    }

    try {
      const raw = textBlock.text
        .replace(/^```(?:json)?\n?/, "")
        .replace(/\n?```$/, "")
        .trim();
      return JSON.parse(raw) as GeneratedComponent;
    } catch {
      throw new Error(`Failed to parse Claude response as JSON:\n${textBlock.text}`);
    }
  }
}

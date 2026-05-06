import type { FigmaNode, FigmaNodeResponse } from "./types.js";
import { logger } from "../utils/logger.js";

const FIGMA_BASE_URL = "https://api.figma.com/v1";

// Figma URLs encode node IDs with "-" but the API returns them with ":"
function normalizeNodeId(id: string): string {
  return id.replace(/-/g, ":");
}

export class FigmaClient {
  private token: string;

  constructor(token: string) {
    this.token = token;
  }

  private async request<T>(path: string, retries = 3): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30_000);

    let response: Response;
    try {
      response = await fetch(`${FIGMA_BASE_URL}${path}`, {
        headers: { "X-Figma-Token": this.token },
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
    }

    if (response.status === 429 && retries > 0) {
      const retryAfter = Math.min(Number(response.headers.get("Retry-After") ?? 20), 60);
      logger.warn(`Figma rate limit hit — retrying in ${retryAfter}s (${retries} attempt${retries > 1 ? "s" : ""} left)…`);
      await new Promise((r) => setTimeout(r, retryAfter * 1000));
      return this.request<T>(path, retries - 1);
    }

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Figma API error ${response.status}: ${body}`);
    }

    return response.json() as Promise<T>;
  }

  async getNode(fileId: string, nodeId: string): Promise<FigmaNode> {
    const canonical = normalizeNodeId(nodeId);
    const encodedId = encodeURIComponent(canonical);
    const data = await this.request<FigmaNodeResponse>(
      `/files/${fileId}/nodes?ids=${encodedId}&geometry=paths`
    );

    const node = data.nodes[canonical];
    if (!node) {
      throw new Error(`Node ${nodeId} not found in file ${fileId}`);
    }

    return node.document;
  }

  async getNodes(fileId: string, nodeIds: string[]): Promise<FigmaNode[]> {
    const canonicals = nodeIds.map(normalizeNodeId);
    const encoded = canonicals.map(encodeURIComponent).join(",");
    const data = await this.request<FigmaNodeResponse>(
      `/files/${fileId}/nodes?ids=${encoded}&geometry=paths`
    );

    return canonicals.map((id) => {
      const node = data.nodes[id];
      if (!node) throw new Error(`Node ${id} not found in file ${fileId}`);
      return node.document;
    });
  }

  async getNodeImageUrl(fileId: string, nodeId: string): Promise<string | null> {
    try {
      const canonical = normalizeNodeId(nodeId);
      const encodedId = encodeURIComponent(canonical);
      const data = await this.request<{ images: Record<string, string> }>(
        `/images/${fileId}?ids=${encodedId}&format=png&scale=2`
      );
      return data.images[canonical] ?? null;
    } catch {
      return null;
    }
  }
}

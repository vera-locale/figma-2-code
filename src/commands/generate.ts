import ora from "ora";
import { FigmaClient } from "../figma/client.js";
import { ClaudeClient } from "../claude/client.js";
import { loadConfig, validateConfig } from "../config/loader.js";
import { writeComponent, printComponentSummary } from "../utils/writer.js";
import { logger } from "../utils/logger.js";
import type { Figma2CodeConfig } from "../config/types.js";

interface GenerateOptions {
  nodeId?: string;
  config?: string;
  output?: string;
  fetchImage?: boolean;
  /** true = use default Figma MCP URL, string = custom MCP server URL */
  mcp?: boolean | string;
}

function resolveApiKey(): string {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY environment variable is not set");
  return key;
}

async function resolveConfig(opts: GenerateOptions, cwd: string): Promise<Figma2CodeConfig> {
  const cfg = await loadConfig(cwd);
  if (!cfg) {
    throw new Error(
      "No f2c.config.json found. Run `f2c init` or pass --node-id and set FIGMA_TOKEN."
    );
  }

  if (!opts.mcp) {
    const errors = validateConfig(cfg);
    if (errors.length) throw new Error(`Config errors:\n  ${errors.join("\n  ")}`);
  }

  if (opts.output) cfg.output.dir = opts.output;

  return cfg;
}

async function generateViaMCP(
  opts: GenerateOptions,
  cfg: Figma2CodeConfig,
  claudeClient: ClaudeClient,
  nodeIds: string[],
  cwd: string
): Promise<void> {
  const mcpServerUrl =
    typeof opts.mcp === "string" ? opts.mcp : (cfg.mcp?.serverUrl ?? undefined);

  logger.info(
    `Generating ${nodeIds.length} component(s) from Figma file ${cfg.figma.fileId} via MCP`
  );

  for (const nodeId of nodeIds) {
    const spinner = ora(`Fetching node ${nodeId} via Figma MCP...`).start();
    try {
      const component = await claudeClient.generateComponentViaMCP(
        nodeId,
        cfg.figma.fileId,
        mcpServerUrl
      );
      spinner.succeed(`"${nodeId}" → ${component.componentName}`);
      const filePath = await writeComponent(component, cfg.output.dir, cwd);
      printComponentSummary(component, filePath);
    } catch (err) {
      spinner.fail(`Failed to process node ${nodeId} via MCP`);
      logger.error(err instanceof Error ? err.message : String(err));
    }
  }
}

async function generateViaRestApi(
  opts: GenerateOptions,
  cfg: Figma2CodeConfig,
  claudeClient: ClaudeClient,
  nodeIds: string[],
  cwd: string
): Promise<void> {
  const figmaToken = process.env.FIGMA_TOKEN ?? cfg.figma.token;
  if (!figmaToken)
    throw new Error("Figma token not found. Set FIGMA_TOKEN or add figma.token to config.");
  const figmaClient = new FigmaClient(figmaToken);

  logger.info(`Generating ${nodeIds.length} component(s) from Figma file ${cfg.figma.fileId}`);

  for (const nodeId of nodeIds) {
    const spinner = ora(`Fetching node ${nodeId}...`).start();
    try {
      const node = await figmaClient.getNode(cfg.figma.fileId, nodeId);
      spinner.text = `Generating component for "${node.name}"...`;

      let imageUrl: string | null = null;
      if (opts.fetchImage !== false) {
        imageUrl = await figmaClient.getNodeImageUrl(cfg.figma.fileId, nodeId);
      }

      const component = await claudeClient.generateComponent(node, imageUrl);
      spinner.succeed(`"${node.name}" → ${component.componentName}`);

      const filePath = await writeComponent(component, cfg.output.dir, cwd);
      printComponentSummary(component, filePath);
    } catch (err) {
      spinner.fail(`Failed to process node ${nodeId}`);
      logger.error(err instanceof Error ? err.message : String(err));
    }
  }
}

export async function generateCommand(opts: GenerateOptions, cwd = process.cwd()): Promise<void> {
  const apiKey = resolveApiKey();
  const cfg = await resolveConfig(opts, cwd);

  const claudeClient = new ClaudeClient(
    apiKey,
    cfg.llm?.model,
    cfg.llm?.maxTokens,
    cfg.rules
  );

  const nodeIds = opts.nodeId ? [opts.nodeId] : (cfg.figma.nodeIds ?? []);
  if (nodeIds.length === 0) {
    throw new Error("No nodeIds specified. Add them to config or pass --node-id <id>");
  }

  if (opts.mcp) {
    await generateViaMCP(opts, cfg, claudeClient, nodeIds, cwd);
  } else {
    await generateViaRestApi(opts, cfg, claudeClient, nodeIds, cwd);
  }
}

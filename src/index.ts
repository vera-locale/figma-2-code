#!/usr/bin/env node
import { program } from "commander";
import { initCommand } from "./commands/init.js";
import { generateCommand } from "./commands/generate.js";
import { agentCommand } from "./commands/agent.js";
import { logger } from "./utils/logger.js";

program
  .name("f2c")
  .description("Convert Figma components to React/TypeScript/Tailwind/CVA using Claude")
  .version("1.0.0");

program
  .command("init")
  .description("Create a f2c.config.json in the current directory")
  .action(async () => {
    try {
      await initCommand();
    } catch (err) {
      logger.error(err instanceof Error ? err.message : String(err));
      process.exit(1);
    }
  });

program
  .command("generate")
  .description("Generate component(s) from Figma using config file or options")
  .option("-n, --node-id <id>", "Figma node ID to convert (overrides config nodeIds)")
  .option("-o, --output <dir>", "Output directory (overrides config output.dir)")
  .option("--no-image", "Skip fetching rendered PNG from Figma (REST API mode only)")
  .option(
    "--mcp [url]",
    "Use Figma MCP server instead of REST API (requires Figma desktop app running). Optionally pass a custom server URL (default: http://localhost:3845/sse)"
  )
  .action(async (opts: { nodeId?: string; output?: string; image: boolean; mcp?: boolean | string }) => {
    try {
      await generateCommand({
        nodeId: opts.nodeId,
        output: opts.output,
        fetchImage: opts.image,
        mcp: opts.mcp,
      });
    } catch (err) {
      logger.error(err instanceof Error ? err.message : String(err));
      process.exit(1);
    }
  });

program
  .command("agent")
  .description("Interactive agent mode — convert components one by one with refinement loop")
  .action(async () => {
    try {
      await agentCommand();
    } catch (err) {
      logger.error(err instanceof Error ? err.message : String(err));
      process.exit(1);
    }
  });

program.parse();

import inquirer from "inquirer";
import ora from "ora";
import chalk from "chalk";
import { FigmaClient } from "../figma/client.js";
import { ClaudeClient } from "../claude/client.js";
import { loadConfig, validateConfig } from "../config/loader.js";
import { writeComponent, printComponentSummary } from "../utils/writer.js";
import { logger } from "../utils/logger.js";
import type { GeneratedComponent } from "../claude/client.js";
import dotenv from "dotenv"

dotenv.config()

function resolveApiKey(): string {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY environment variable is not set");
  return key;
}

async function interactiveNodeInput(): Promise<{ fileId: string; nodeId: string; outputDir: string }> {
  return inquirer.prompt([
    {
      type: "input",
      name: "fileId",
      message: "Figma file ID:",
      validate: (v: string) => v.trim().length > 0 || "Required",
    },
    {
      type: "input",
      name: "nodeId",
      message: "Node ID to convert:",
      validate: (v: string) => v.trim().length > 0 || "Required",
    },
    {
      type: "input",
      name: "outputDir",
      message: "Output directory:",
      default: "src/components",
    },
  ]);
}

async function refinementLoop(
  claudeClient: ClaudeClient,
  component: GeneratedComponent,
  outputDir: string,
  cwd: string
): Promise<void> {
  let current = component;

  while (true) {
    const { action } = await inquirer.prompt([
      {
        type: "list",
        name: "action",
        message: `What do you want to do with ${chalk.cyan(current.componentName)}?`,
        choices: [
          { name: "Accept and save", value: "save" },
          { name: "Refine with feedback", value: "refine" },
          { name: "Show code", value: "show" },
          { name: "Discard", value: "discard" },
        ],
      },
    ]);

    if (action === "save") {
      const filePath = await writeComponent(current, outputDir, cwd);
      printComponentSummary(current, filePath);
      break;
    }

    if (action === "show") {
      console.log("\n" + chalk.dim("─".repeat(60)));
      console.log(current.code);
      console.log(chalk.dim("─".repeat(60)) + "\n");
      continue;
    }

    if (action === "discard") {
      logger.warn("Component discarded.");
      break;
    }

    if (action === "refine") {
      const { feedback } = await inquirer.prompt([
        {
          type: "input",
          name: "feedback",
          message: "Describe what to change:",
          validate: (v: string) => v.trim().length > 0 || "Required",
        },
      ]);

      const spinner = ora("Refining component...").start();
      try {
        current = await claudeClient.refineComponent(current.code, feedback.trim());
        spinner.succeed(`Refined: ${current.componentName}`);
      } catch (err) {
        spinner.fail("Refinement failed");
        logger.error(err instanceof Error ? err.message : String(err));
      }
    }
  }
}

async function agentSession(
  figmaClient: FigmaClient,
  claudeClient: ClaudeClient,
  fileId: string,
  outputDir: string,
  cwd: string
): Promise<void> {
  while (true) {
    const { nodeId } = await inquirer.prompt([
      {
        type: "input",
        name: "nodeId",
        message: "Node ID to convert (or leave empty to exit):",
      },
    ]);

    if (!nodeId.trim()) {
      logger.info("Exiting agent mode.");
      break;
    }

    const spinner = ora(`Fetching node ${nodeId}...`).start();

    try {
      const node = await figmaClient.getNode(fileId, nodeId.trim());
      spinner.text = `Generating "${node.name}"...`;

      const imageUrl = await figmaClient.getNodeImageUrl(fileId, nodeId.trim());
      const component = await claudeClient.generateComponent(node, imageUrl);
      spinner.succeed(`Generated: ${component.componentName}`);

      await refinementLoop(claudeClient, component, outputDir, cwd);
    } catch (err) {
      spinner.fail("Failed");
      logger.error(err instanceof Error ? err.message : String(err));
    }

    const { continueSession } = await inquirer.prompt([
      {
        type: "confirm",
        name: "continueSession",
        message: "Convert another component?",
        default: true,
      },
    ]);

    if (!continueSession) {
      logger.info("Exiting agent mode.");
      break;
    }
  }
}

export async function agentCommand(cwd = process.cwd()): Promise<void> {
  const apiKey = resolveApiKey();
  const cfg = await loadConfig(cwd);
  const claudeClient = new ClaudeClient(
    apiKey,
    undefined,
    undefined,
    cfg && validateConfig(cfg).length === 0 ? cfg.rules : undefined
  );

  console.log(chalk.bold.magenta("\n  f2c agent\n"));
  logger.info("Interactive mode — convert Figma components one by one with refinement loop.\n");

  let fileId: string;
  let outputDir: string;

  if (cfg && validateConfig(cfg).length === 0) {
    const { useConfig } = await inquirer.prompt([
      {
        type: "confirm",
        name: "useConfig",
        message: `Found f2c.config.json (file: ${cfg.figma.fileId}). Use it?`,
        default: true,
      },
    ]);

    if (useConfig) {
      fileId = cfg.figma.fileId;
      outputDir = cfg.output.dir;

      const figmaToken = process.env.FIGMA_TOKEN ?? cfg.figma.token;
      if (!figmaToken) throw new Error("Figma token not found. Set FIGMA_TOKEN or add figma.token to config.");
      const figmaClient = new FigmaClient(figmaToken);
      await agentSession(figmaClient, claudeClient, fileId, outputDir, cwd);
      return;
    }
  }

  const answers = await interactiveNodeInput();
  fileId = answers.fileId.trim();
  outputDir = answers.outputDir.trim();

  const figmaToken = process.env.FIGMA_TOKEN ?? "";
  if (!figmaToken) throw new Error("FIGMA_TOKEN environment variable is not set");

  const figmaClient = new FigmaClient(figmaToken);
  await agentSession(figmaClient, claudeClient, fileId, outputDir, cwd);
}

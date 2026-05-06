import { writeFile, access } from "fs/promises";
import { join } from "path";
import inquirer from "inquirer";
import { logger } from "../utils/logger.js";
import type { DesignRules } from "../config/types.js";

function parseColorEntries(raw: string): Record<string, string> {
  const colors: Record<string, string> = {};
  for (const entry of raw.split(",")) {
    const [name, ...rest] = entry.trim().split("=");
    if (name && rest.length > 0) colors[name.trim()] = rest.join("=").trim();
  }
  return colors;
}

function buildConfig(
  figmaToken: string,
  fileId: string,
  outputDir: string,
  rules?: DesignRules
) {
  return JSON.stringify(
    {
      figma: { token: figmaToken, fileId, nodeIds: [] },
      output: { dir: outputDir, framework: "react-ts-tailwind-cva" },
      llm: { model: "claude-sonnet-4-6", maxTokens: 8192 },
      ...(rules ? { rules } : {}),
    },
    null,
    2
  );
}

export async function initCommand(cwd = process.cwd()): Promise<void> {
  const configPath = join(cwd, "f2c.config.json");

  try {
    await access(configPath);
    const { overwrite } = await inquirer.prompt([
      {
        type: "confirm",
        name: "overwrite",
        message: "f2c.config.json already exists. Overwrite?",
        default: false,
      },
    ]);
    if (!overwrite) {
      logger.info("Aborted.");
      return;
    }
  } catch {
    // file doesn't exist, continue
  }

  const base = await inquirer.prompt([
    {
      type: "input",
      name: "figmaToken",
      message: "Figma personal access token:",
      validate: (v: string) => v.trim().length > 0 || "Required",
    },
    {
      type: "input",
      name: "fileId",
      message: "Figma file ID (from the URL: figma.com/file/<FILE_ID>/...):",
      validate: (v: string) => v.trim().length > 0 || "Required",
    },
    {
      type: "input",
      name: "outputDir",
      message: "Output directory for generated components:",
      default: "src/components",
    },
    {
      type: "confirm",
      name: "addRules",
      message: "Configure design rules (colors, spacing, typography)?",
      default: false,
    },
  ]);

  let rules: DesignRules | undefined;

  if (base.addRules) {
    const rulesAnswers = await inquirer.prompt([
      {
        type: "input",
        name: "colors",
        message:
          'Color palette (e.g. primary=blue-600, secondary=violet-500, danger=red-500):',
      },
      {
        type: "input",
        name: "spacing",
        message: "Spacing convention (e.g. 4px base grid — p-1=4px, p-2=8px, p-4=16px):",
      },
      {
        type: "input",
        name: "borderRadius",
        message:
          "Border radius convention (e.g. rounded-lg for cards, rounded-full for badges):",
      },
      {
        type: "input",
        name: "custom",
        message:
          "Additional rules, comma-separated (e.g. always use dark: variants, prefer flex over grid):",
      },
    ]);

    rules = {};

    if (rulesAnswers.colors.trim()) {
      rules.colors = parseColorEntries(rulesAnswers.colors);
    }
    if (rulesAnswers.spacing.trim()) {
      rules.spacing = rulesAnswers.spacing.trim();
    }
    if (rulesAnswers.borderRadius.trim()) {
      rules.borderRadius = rulesAnswers.borderRadius.trim();
    }
    if (rulesAnswers.custom.trim()) {
      rules.custom = rulesAnswers.custom
        .split(",")
        .map((s: string) => s.trim())
        .filter(Boolean);
    }

    if (Object.keys(rules).length === 0) rules = undefined;
  }

  const config = buildConfig(
    base.figmaToken.trim(),
    base.fileId.trim(),
    base.outputDir.trim(),
    rules
  );

  await writeFile(configPath, config, "utf-8");
  logger.success(`Created f2c.config.json`);
  logger.dim(`Edit nodeIds in the config to specify which components to generate.`);
  logger.dim(`Set ANTHROPIC_API_KEY in your environment before running generate.`);
}

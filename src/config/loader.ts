import { cosmiconfig } from "cosmiconfig";
import type { Figma2CodeConfig } from "./types.js";

const explorer = cosmiconfig("f2c", {
  searchPlaces: [
    "f2c.config.json",
    "f2c.config.yaml",
    "f2c.config.yml",
    ".f2crc",
    ".f2crc.json",
    ".f2crc.yaml",
  ],
});

export async function loadConfig(cwd = process.cwd()): Promise<Figma2CodeConfig | null> {
  const result = await explorer.search(cwd);
  if (!result || result.isEmpty) return null;
  return result.config as Figma2CodeConfig;
}

export function validateConfig(config: Figma2CodeConfig): string[] {
  const errors: string[] = [];
  if (!config.figma?.token && !process.env.FIGMA_TOKEN) {
    errors.push("figma.token is required (or set FIGMA_TOKEN environment variable)");
  }
  if (!config.figma?.fileId) errors.push("figma.fileId is required");
  if (!config.output?.dir) errors.push("output.dir is required");
  return errors;
}

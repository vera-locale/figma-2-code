import { mkdir, writeFile } from "fs/promises";
import { join, resolve } from "path";
import type { GeneratedComponent } from "../claude/client.js";
import { logger } from "./logger.js";

export async function writeComponent(
  component: GeneratedComponent,
  outputDir: string,
  cwd = process.cwd()
): Promise<string> {
  const absoluteDir = resolve(cwd, outputDir);
  await mkdir(absoluteDir, { recursive: true });

  const filePath = join(absoluteDir, component.fileName);
  await writeFile(filePath, component.code, "utf-8");

  return filePath;
}

export function printComponentSummary(component: GeneratedComponent, filePath: string): void {
  logger.success(`Generated: ${component.componentName}`);
  logger.dim(`  → ${filePath}`);

  if (component.dependencies.length > 0) {
    logger.dim(`  deps: ${component.dependencies.join(", ")}`);
  }

  if (component.notes) {
    logger.dim(`  notes: ${component.notes}`);
  }
}

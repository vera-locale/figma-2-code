import { validateConfig } from "./loader.js";
import type { Figma2CodeConfig } from "./types.js";

const validConfig: Figma2CodeConfig = {
  figma: { token: "fig-token", fileId: "file-123" },
  output: { dir: "src/components" },
};

describe("validateConfig", () => {
  it("returns no errors for a valid config", () => {
    expect(validateConfig(validConfig)).toEqual([]);
  });

  it("requires figma.token when FIGMA_TOKEN env var is not set", () => {
    const prev = process.env.FIGMA_TOKEN;
    delete process.env.FIGMA_TOKEN;
    const cfg = { ...validConfig, figma: { ...validConfig.figma, token: "" } };
    expect(validateConfig(cfg)).toContain(
      "figma.token is required (or set FIGMA_TOKEN environment variable)"
    );
    if (prev !== undefined) process.env.FIGMA_TOKEN = prev;
  });

  it("accepts config without figma.token when FIGMA_TOKEN env var is set", () => {
    process.env.FIGMA_TOKEN = "figd_test";
    const cfg = { ...validConfig, figma: { ...validConfig.figma, token: "" } };
    expect(validateConfig(cfg)).not.toContain(
      "figma.token is required (or set FIGMA_TOKEN environment variable)"
    );
    delete process.env.FIGMA_TOKEN;
  });

  it("requires figma.fileId", () => {
    const cfg = { ...validConfig, figma: { ...validConfig.figma, fileId: "" } };
    expect(validateConfig(cfg)).toContain("figma.fileId is required");
  });

  it("requires output.dir", () => {
    const cfg = { ...validConfig, output: { ...validConfig.output, dir: "" } };
    expect(validateConfig(cfg)).toContain("output.dir is required");
  });

  it("returns multiple errors when several fields are missing", () => {
    const cfg: Figma2CodeConfig = {
      figma: { token: "", fileId: "" },
      output: { dir: "" },
    };
    const errors = validateConfig(cfg);
    expect(errors).toHaveLength(3);
  });
});

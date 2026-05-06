import { jest } from "@jest/globals";
import type { GeneratedComponent } from "../claude/client.js";

jest.unstable_mockModule("fs/promises", () => ({
  mkdir: jest.fn(),
  writeFile: jest.fn(),
}));

jest.unstable_mockModule("./logger.js", () => ({
  logger: { success: jest.fn(), dim: jest.fn() },
}));

const { writeComponent, printComponentSummary } = await import("./writer.js");
const { logger } = await import("./logger.js");
const { mkdir, writeFile } = await import("fs/promises");

const component: GeneratedComponent = {
  componentName: "Button",
  fileName: "Button.tsx",
  code: "export const Button = () => <button />;",
  dependencies: ["clsx"],
  notes: "Uses CVA for variants",
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(mkdir).mockResolvedValue(undefined);
  jest.mocked(writeFile).mockResolvedValue(undefined);
});

describe("writeComponent", () => {
  it("creates the output directory and writes the file", async () => {
    const path = await writeComponent(component, "out", "/project");

    expect(mkdir).toHaveBeenCalledWith("/project/out", { recursive: true });
    expect(writeFile).toHaveBeenCalledWith(
      expect.stringContaining("Button.tsx"),
      component.code,
      "utf-8"
    );
    expect(path).toContain("Button.tsx");
  });

  it("resolves output dir relative to cwd", async () => {
    const path = await writeComponent(component, "src/components", "/project");
    expect(path).toContain("/project/src/components/Button.tsx");
  });
});

describe("printComponentSummary", () => {
  it("logs component name and file path", () => {
    printComponentSummary(component, "/out/Button.tsx");

    expect(logger.success).toHaveBeenCalledWith("Generated: Button");
    expect(logger.dim).toHaveBeenCalledWith("  → /out/Button.tsx");
  });

  it("logs dependencies when present", () => {
    printComponentSummary(component, "/out/Button.tsx");
    expect(logger.dim).toHaveBeenCalledWith("  deps: clsx");
  });

  it("logs notes when present", () => {
    printComponentSummary(component, "/out/Button.tsx");
    expect(logger.dim).toHaveBeenCalledWith("  notes: Uses CVA for variants");
  });

  it("skips deps line when dependencies array is empty", () => {
    const noDepComponent = { ...component, dependencies: [], notes: "" };
    printComponentSummary(noDepComponent, "/out/Button.tsx");

    const dimCalls = jest.mocked(logger.dim).mock.calls.map((c) => c[0] as string);
    expect(dimCalls.some((msg) => msg.startsWith("  deps:"))).toBe(false);
  });
});

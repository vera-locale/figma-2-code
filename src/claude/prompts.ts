import type { FigmaNode } from "../figma/types.js";
import type { DesignRules } from "../config/types.js";

const BASE_SYSTEM_PROMPT = `You are an expert React developer specializing in converting Figma designs to production-ready React components.

Your output must follow these strict rules:
1. Use React with TypeScript (.tsx)
2. Use Tailwind CSS for all styling — no inline styles, no CSS modules
3. Use Class Variance Authority (CVA) for component variants
4. Export a typed \`Props\` interface and the component as default export
5. Use semantic HTML elements where appropriate
6. Make components accessible (aria attributes, roles)
7. Extract all meaningful design tokens (colors, spacing, typography) as Tailwind classes
8. If the component has clear variants (size, intent/color, disabled state), model them as CVA variants
9. Do NOT import external icon libraries — use SVG inline if icons are present
10. Do NOT add placeholder lorem ipsum content — keep the component generic with props

Output format — respond ONLY with a JSON object, no markdown fences:
{
  "componentName": "PascalCase name",
  "fileName": "kebab-case-name.tsx",
  "code": "full TSX file content as a string",
  "dependencies": ["class-variance-authority", "clsx", "tailwind-merge"],
  "notes": "brief explanation of design decisions"
}`;

function buildRulesSection(rules: DesignRules): string {
  const lines: string[] = [
    "\n\nProject-specific design rules — these take priority over your defaults:",
  ];

  if (rules.colors && Object.keys(rules.colors).length > 0) {
    lines.push("\nColor palette:");
    for (const [name, value] of Object.entries(rules.colors)) {
      lines.push(`  - ${name}: ${value}`);
    }
  }

  if (rules.spacing) {
    lines.push(`\nSpacing: ${rules.spacing}`);
  }

  if (rules.typography) {
    if (typeof rules.typography === "string") {
      lines.push(`\nTypography: ${rules.typography}`);
    } else if (Object.keys(rules.typography).length > 0) {
      lines.push("\nTypography scale:");
      for (const [name, value] of Object.entries(rules.typography)) {
        lines.push(`  - ${name}: ${value}`);
      }
    }
  }

  if (rules.borderRadius) {
    lines.push(`\nBorder radius: ${rules.borderRadius}`);
  }

  if (rules.custom && rules.custom.length > 0) {
    lines.push("\nAdditional rules:");
    for (const rule of rules.custom) {
      lines.push(`  - ${rule}`);
    }
  }

  return lines.join("\n");
}

export function buildSystemPrompt(rules?: DesignRules): string {
  if (!rules) return BASE_SYSTEM_PROMPT;
  const hasContent =
    (rules.colors && Object.keys(rules.colors).length > 0) ||
    rules.spacing ||
    rules.typography ||
    rules.borderRadius ||
    (rules.custom && rules.custom.length > 0);
  return hasContent ? BASE_SYSTEM_PROMPT + buildRulesSection(rules) : BASE_SYSTEM_PROMPT;
}

export function buildUserPrompt(node: FigmaNode, imageUrl?: string | null): string {
  const nodeJson = JSON.stringify(node, null, 2);

  const imageSection = imageUrl
    ? `\nA rendered PNG of the component is available at: ${imageUrl}\n`
    : "";

  return `Convert the following Figma node to a React TypeScript component with Tailwind CSS and CVA.
${imageSection}
Figma node data:
\`\`\`json
${nodeJson}
\`\`\`

Generate a production-ready component. Infer variants from the component structure and naming conventions.`;
}

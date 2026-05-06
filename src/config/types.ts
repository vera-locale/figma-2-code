export interface FigmaConfig {
  token?: string;
  fileId: string;
  nodeIds?: string[];
}

export interface OutputConfig {
  dir: string;
  framework?: "react-ts-tailwind-cva";
  namePrefix?: string;
}

export interface LLMConfig {
  model?: string;
  maxTokens?: number;
}

export interface DesignRules {
  colors?: Record<string, string>;
  spacing?: string;
  typography?: Record<string, string> | string;
  borderRadius?: string;
  custom?: string[];
}

export interface MCPConfig {
  serverUrl?: string;
}

export interface Figma2CodeConfig {
  figma: FigmaConfig;
  output: OutputConfig;
  llm?: LLMConfig;
  rules?: DesignRules;
  mcp?: MCPConfig;
}

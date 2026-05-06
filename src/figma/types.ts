export interface FigmaNode {
  id: string;
  name: string;
  type: string;
  children?: FigmaNode[];
  absoluteBoundingBox?: { x: number; y: number; width: number; height: number };
  fills?: FigmaFill[];
  strokes?: FigmaStroke[];
  strokeWeight?: number;
  cornerRadius?: number;
  rectangleCornerRadii?: number[];
  opacity?: number;
  blendMode?: string;
  effects?: FigmaEffect[];
  style?: FigmaStyle;
  characters?: string;
  fontSize?: number;
  fontName?: { family: string; style: string };
  textAlignHorizontal?: string;
  textAlignVertical?: string;
  layoutMode?: "NONE" | "HORIZONTAL" | "VERTICAL";
  primaryAxisAlignItems?: string;
  counterAxisAlignItems?: string;
  paddingLeft?: number;
  paddingRight?: number;
  paddingTop?: number;
  paddingBottom?: number;
  itemSpacing?: number;
  constraints?: { vertical: string; horizontal: string };
  componentId?: string;
  componentProperties?: Record<string, { value: string | boolean; type: string }>;
}

export interface FigmaFill {
  type: string;
  color?: { r: number; g: number; b: number; a: number };
  gradientStops?: Array<{ color: { r: number; g: number; b: number; a: number }; position: number }>;
  imageRef?: string;
  opacity?: number;
}

export interface FigmaStroke {
  type: string;
  color?: { r: number; g: number; b: number; a: number };
}

export interface FigmaEffect {
  type: string;
  visible: boolean;
  radius?: number;
  color?: { r: number; g: number; b: number; a: number };
  offset?: { x: number; y: number };
  spread?: number;
}

export interface FigmaStyle {
  fontFamily?: string;
  fontPostScriptName?: string;
  fontWeight?: number;
  fontSize?: number;
  textAlignHorizontal?: string;
  letterSpacing?: number;
  lineHeightPx?: number;
}

export interface FigmaFileResponse {
  document: FigmaNode;
  components: Record<string, { name: string; description: string }>;
  styles: Record<string, unknown>;
}

export interface FigmaNodeResponse {
  nodes: Record<string, { document: FigmaNode; components: Record<string, unknown> }>;
}

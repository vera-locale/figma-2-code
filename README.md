# f2c

Convert Figma components to production-ready React/TypeScript/Tailwind/CVA code using Claude.

## How it works

`f2c` fetches a Figma node's JSON structure (and optionally a rendered PNG), sends it to Claude, and writes a `.tsx` file to your output directory. The generated component uses TypeScript, Tailwind CSS for styling, and [Class Variance Authority](https://cva.style) for variants.

## Requirements

- Node.js 18+
- A [Figma personal access token](https://www.figma.com/developers/api#access-tokens)
- An [Anthropic API key](https://console.anthropic.com/)

## Installation

```bash
npm install -g figma-2-code
```

Or run without installing:

```bash
npx figma-2-code <command>
```

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `ANTHROPIC_API_KEY` | Yes | Anthropic API key used to call Claude |
| `FIGMA_TOKEN` | No | Overrides `figma.token` from the config file |

## Commands

### `f2c init`

Interactively creates an `f2c.config.json` in the current directory.

```bash
f2c init
```

Prompts for:
- Figma personal access token
- Figma file ID (found in the file URL: `figma.com/file/<FILE_ID>/...`)
- Output directory for generated components (default: `src/components`)

### `f2c generate`

Generates components from Figma using the config file.

```bash
f2c generate [options]
```

| Option | Description |
|---|---|
| `-n, --node-id <id>` | Figma node ID to convert (overrides `nodeIds` in config) |
| `-o, --output <dir>` | Output directory (overrides `output.dir` in config) |
| `--no-image` | Skip fetching the rendered PNG (faster, lower quality) |

**Examples:**

```bash
# Generate all nodes listed in the config
f2c generate

# Generate a single node
f2c generate --node-id 12:345

# Override the output directory
f2c generate --output src/ui

# Skip image fetching
f2c generate --no-image
```

### `f2c agent`

Interactive mode. Convert components one by one with a refinement loop.

```bash
f2c agent
```

If a valid `f2c.config.json` is found you are asked whether to use it. Otherwise the agent prompts for a file ID and output directory manually.

For each node ID you provide, the agent:
1. Fetches the Figma node and its rendered PNG
2. Generates a component with Claude
3. Presents a menu:
   - **Accept and save** — write the file to disk
   - **Refine with feedback** — describe what to change, Claude regenerates
   - **Show code** — print the generated TSX to the terminal
   - **Discard** — skip without saving

After each component you are asked whether to convert another.

## Configuration file

`f2c init` creates `f2c.config.json`. You can also write it manually.

```json
{
  "figma": {
    "token": "your-figma-token",
    "fileId": "abc123XYZ",
    "nodeIds": ["12:345", "67:890"]
  },
  "output": {
    "dir": "src/components",
    "framework": "react-ts-tailwind-cva"
  },
  "llm": {
    "model": "claude-sonnet-4-6",
    "maxTokens": 8192
  }
}
```

### Config search paths

The config file is resolved from the current working directory using [cosmiconfig](https://github.com/cosmiconfig/cosmiconfig). Accepted filenames:

- `f2c.config.json`
- `f2c.config.yaml` / `f2c.config.yml`
- `.f2crc`
- `.f2crc.json`
- `.f2crc.yaml`

### Config reference

#### `figma`

| Field | Type | Required | Description |
|---|---|---|---|
| `token` | `string` | Yes | Figma personal access token |
| `fileId` | `string` | Yes | Figma file ID from the URL |
| `nodeIds` | `string[]` | No | Node IDs to generate (used by `f2c generate` with no `--node-id` flag) |

#### `output`

| Field | Type | Required | Description |
|---|---|---|---|
| `dir` | `string` | Yes | Directory where generated files are written |
| `framework` | `string` | No | Always `"react-ts-tailwind-cva"` (only supported target) |
| `namePrefix` | `string` | No | Optional prefix added to generated file names |

#### `llm`

| Field | Type | Default | Description |
|---|---|---|---|
| `model` | `string` | `claude-sonnet-4-6` | Claude model ID |
| `maxTokens` | `number` | `8192` | Maximum tokens in the Claude response |

## Generated component format

Every generated file is a self-contained `.tsx` module:

- Named exports: a typed `Props` interface and CVA variant helpers
- Default export: the React component
- Tailwind CSS for all styling — no inline styles, no CSS modules
- CVA variants for size, intent, state, etc. (inferred from Figma naming)
- Semantic HTML and ARIA attributes where applicable
- Inline SVG for any icons — no external icon libraries

Claude is also asked to return:

| Field | Description |
|---|---|
| `componentName` | PascalCase React component name |
| `fileName` | kebab-case filename with `.tsx` extension |
| `dependencies` | npm packages required (typically `clsx`, `tailwind-merge`, `class-variance-authority`) |
| `notes` | Brief explanation of design decisions |

## Finding a Figma node ID

1. Open your file in Figma
2. Right-click any layer or frame → **Copy/Paste as** → **Copy link**
3. The link contains `?node-id=<NODE_ID>` — that value is the node ID
4. Alternatively, open the Figma URL and look for `node-id=` in the query string

## Development

```bash
# Install dependencies
npm install

# Run from source
npm run dev <command>

# Build
npm run build

# Run tests
npm test
```

Tests use [Jest](https://jestjs.io/) with `ts-jest` in ESM mode.

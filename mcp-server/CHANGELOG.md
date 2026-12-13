# @sunra/mcp-server

## 0.1.3

### Patch Changes

- f761203: Support nested model endpoints and return direct API examples for LLMs. Use `model-schema` for LLM documentation instead of the obsolete per-model `openapi` link in discovery results. Prediction queue tools are unchanged.

## 0.1.2

### Patch Changes

- Setup optional chaining in mcp server

## 0.1.1

### Patch Changes

- Updated dependencies
  - @sunra/client@0.4.0

## 0.1.0

### Minor Changes

- Bump mcp-server to v0.1.0 for stable release

## 0.0.3

### Patch Changes

- 40c8307: Improved MCP server transport configuration

  - Fixed default transport configuration to use stdio for better compatibility with MCP clients
  - Enhanced transport handling for both stdio and HTTP modes
  - Improved client connection reliability and setup process

- Updated dependencies [40c8307]
  - @sunra/client@0.3.7

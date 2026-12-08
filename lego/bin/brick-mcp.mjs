#!/usr/bin/env node
// Lanceur du serveur MCP (stdio) : installe les dépendances au premier appel si besoin.
import { ensureDeps } from './ensure-deps.mjs'
ensureDeps()
await import('../src/mcp.ts')

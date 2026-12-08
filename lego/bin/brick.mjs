#!/usr/bin/env node
// Lanceur du CLI : installe les dépendances au premier appel si besoin.
import { ensureDeps } from './ensure-deps.mjs'
ensureDeps()
await import('../src/cli.ts')

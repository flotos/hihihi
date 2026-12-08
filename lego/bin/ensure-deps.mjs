import fs from 'node:fs'
import path from 'node:path'
import { execSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/** `npm install` au premier lancement (clone frais). La sortie va sur stderr : stdout est réservé au protocole MCP. */
export function ensureDeps() {
  if (fs.existsSync(path.join(root, 'node_modules/@modelcontextprotocol/sdk'))) return
  process.stderr.write('brickforge : installation des dépendances (premier lancement)…\n')
  execSync('npm install --no-audit --no-fund', { cwd: root, stdio: ['ignore', 2, 2] })
}

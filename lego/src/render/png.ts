// Rendus PNG : ouvre viewer.html dans Chromium sans écran (Playwright) et
// capture plusieurs vues. Playwright est une dépendance optionnelle.
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

const require = createRequire(import.meta.url)

/** Cherche Playwright dans le projet, puis dans les installations globales usuelles. */
function loadPlaywright(): unknown {
  const globals = [
    ...(process.env.NODE_PATH?.split(path.delimiter) ?? []),
    '/opt/node-tools/node_modules', '/usr/local/lib/node_modules', '/usr/lib/node_modules',
  ].filter(Boolean)
  for (const base of [null, ...globals]) {
    try {
      return base ? createRequire(path.join(base, 'noop.js'))('playwright') : require('playwright')
    } catch {
      // essai suivant
    }
  }
  return null
}

/** Lance Chromium sans écran (Playwright, optionnel) avec un rendu WebGL logiciel. Typage minimal : `any`. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function launchChromium(): Promise<any> {
  const found = loadPlaywright() as { chromium: { launch(opts: object): Promise<unknown> } } | null
  if (!found)
    throw new Error('Playwright introuvable : `npm i -D playwright && npx playwright install chromium` pour activer les rendus PNG (viewer.html reste utilisable).')
  const preinstalled = '/opt/pw-browsers/chromium'
  const executablePath =
    process.env.BRICK_CHROMIUM ??
    (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync(preinstalled) ? preinstalled : undefined)
  return found.chromium.launch({
    ...(executablePath ? { executablePath } : {}),
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  })
}

export interface RenderOptions {
  views?: string[]
  width?: number
  height?: number
  /** Capture aussi une image par étape de montage (vue iso). */
  steps?: number
}

export async function renderPng(viewerFile: string, outDir: string, opts: RenderOptions = {}): Promise<string[]> {
  // Playwright est optionnel (non déclaré en dépendance) : typage minimal local.
  type Page = {
    on(event: string, cb: (arg: { type(): string; text(): string; url(): string }) => void): void
    goto(url: string): Promise<unknown>
    waitForFunction(fn: string, arg?: unknown, opts?: { timeout: number }): Promise<unknown>
    evaluate(fn: string): Promise<unknown>
    waitForTimeout(ms: number): Promise<void>
    screenshot(opts: { path: string }): Promise<unknown>
  }
  type Browser = { newPage(opts: object): Promise<Page>; close(): Promise<void> }
  let playwright: { chromium: { launch(opts: object): Promise<Browser> } }
  const found = loadPlaywright()
  if (!found)
    throw new Error('Playwright introuvable : `npm i -D playwright && npx playwright install chromium` pour activer les rendus PNG (viewer.html reste utilisable).')
  playwright = found as typeof playwright
  const views = opts.views ?? ['iso', 'back', 'top']
  // Chromium : celui de Playwright, sinon BRICK_CHROMIUM, sinon un binaire préinstallé connu.
  const preinstalled = '/opt/pw-browsers/chromium'
  const executablePath =
    process.env.BRICK_CHROMIUM ??
    (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync(preinstalled) ? preinstalled : undefined)
  const browser = await playwright.chromium.launch({
    ...(executablePath ? { executablePath } : {}),
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  })
  const files: string[] = []
  try {
    const page = await browser.newPage({
      viewport: { width: opts.width ?? 1200, height: opts.height ?? 900 },
      deviceScaleFactor: 1,
    })
    const problems: string[] = []
    page.on('console', (m) => {
      if (m.type() === 'error' || m.type() === 'warning') problems.push(m.text())
    })
    page.on('requestfailed', (r) => problems.push(`requête échouée : ${r.url()}`))
    await page.goto(`${pathToFileURL(path.resolve(viewerFile)).href}?shot=${views[0]}`)
    await page.waitForFunction('window.__ready || window.__error', undefined, { timeout: 120_000 })
    const error = await page.evaluate('window.__error')
    if (error) throw new Error(`Rendu impossible : ${error}`)
    const missing = problems.filter((p) => /could not be found|requête échouée|LDrawLoader/i.test(p))
    if (missing.length) throw new Error(`Rendu incomplet (pièces LDraw manquantes) : ${[...new Set(missing)].slice(0, 5).join(' | ')}`)
    for (const view of views) {
      await page.evaluate(`window.__view(${JSON.stringify(view)})`)
      await page.waitForTimeout(150)
      const file = path.join(outDir, view === 'iso' ? 'render.png' : `render-${view}.png`)
      await page.screenshot({ path: file })
      files.push(file)
    }
    if (opts.steps) {
      await page.evaluate('window.__view("iso")')
      for (let s = 1; s <= opts.steps; s++) {
        await page.evaluate(`window.__step(${s})`)
        await page.waitForTimeout(80)
        const file = path.join(outDir, `step-${String(s).padStart(2, '0')}.png`)
        await page.screenshot({ path: file })
        files.push(file)
      }
    }
  } finally {
    await browser.close()
  }
  return files
}

#!/usr/bin/env node
/**
 * UnoCSS skips filesystem icon loading when it thinks it is running
 * inside the VS Code / Cursor extension host. Local preview started from
 * that environment would otherwise render empty icon buttons.
 */
import { spawn } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

delete process.env.VSCODE_ESM_ENTRYPOINT
delete process.env.ESLINT

const root = dirname(fileURLToPath(import.meta.url))
const bin = join(root, 'node_modules', '.bin', 'valaxy')
const child = spawn(bin, process.argv.slice(2), {
  stdio: 'inherit',
  env: process.env,
})

child.on('exit', (code, signal) => {
  if (signal)
    process.kill(process.pid, signal)
  process.exit(code ?? 1)
})

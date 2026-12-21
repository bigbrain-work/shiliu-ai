import assert from 'node:assert/strict'
import { spawn, execFileSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'
import { once } from 'node:events'

const [cli, spec, mode] = process.argv.slice(2)
assert(cli && spec && ['mock', 'live'].includes(mode))
const live = mode === 'live'
const key = live ? process.env.SHILIU_AI_API_KEY : 'test-only'
assert(key, 'Missing local API key')
const name = '@bigbrain-work/dsh-plugin-shiliu-ai'
const home = mkdtempSync(join(tmpdir(), 'shiliu-compat-'))
const env = { ...process.env, DSH_HOME: home }
delete env.SHILIU_AI_API_KEY
delete env.SHILIU_DSH_MCP_KEY
const options = { cwd: home, env, windowsHide: true }
const plugin = (...args) => execFileSync(process.execPath,
  [resolve(cli), 'plugin', '--profile', 'web', ...args], { ...options, stdio: 'inherit', timeout: 180000 })
const profile = () => JSON.parse(readFileSync(join(home, 'profiles/web/package.json'), 'utf8'))

plugin('add', spec)
try {
  assert(profile().dsh.profile.bundles.includes(name))
  const dir = join(home, 'profiles/web')
  copyFileSync(join(import.meta.dirname, 'probe.mjs'), join(dir, 'probe.mjs'))
  copyFileSync(join(import.meta.dirname, 'probe.yml'), join(dir, 'cordis.patch.yml'))
  const args = live ? [] : ['--import', pathToFileURL(join(import.meta.dirname, 'mock.mjs')).href]
  const child = spawn(process.execPath, [...args, resolve(cli), 'web', '--no-open',
    '--host', '127.0.0.1', '--port', '0'],
  { ...options, env: { ...env, SHILIU_DSH_MCP_KEY: key }, stdio: ['ignore', 'pipe', 'pipe'] })
  const exited = once(child, 'exit')
  try {
    const markers = new Set()
    const completed = new Promise((accept, reject) => {
      for (const input of [child.stdout, child.stderr]) {
        createInterface({ input }).on('line', line => {
          if (!live && /error|failed|invalid|warn/i.test(line)) console.error(line.slice(0, 350))
          const marker = line.match(/SHILIU_(?:PROBE_READY|REGISTERED|MOCK_CALLED|BALANCE_\w+)/)?.[0]
          if (!marker) return
          console.log(marker)
          markers.add(marker)
          if (marker.startsWith('SHILIU_BALANCE_')) {
            if (marker === 'SHILIU_BALANCE_OK') accept()
            else reject(new Error(marker))
          }
        })
      }
    })
    await Promise.race([completed, exited.then(() => { throw new Error('Early DSH exit') }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('DSH timed out')), 90000).unref())])
    assert(markers.has('SHILIU_REGISTERED'))
    if (!live) assert(markers.has('SHILIU_MOCK_CALLED'))
  } finally {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL')
    await exited
  }
} finally {
  plugin('remove', name)
  assert(!profile().dsh.profile.bundles.includes(name) && !profile().dependencies?.[name])
  console.log('SHILIU_REMOVED')
}

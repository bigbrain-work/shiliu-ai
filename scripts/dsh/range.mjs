import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import manifest from '../../npm/dsh-plugin-shiliu-ai/package.json' with { type: 'json' }

const require = createRequire(resolve(process.argv[2]))
const semver = require('semver')
const range = manifest.engines.dsh
const peer = manifest.peerDependencies['@deepseek-ai/dsh-mcp-client']
for (const version of ['0.2.2-rc.1', '0.2.2-rc.5', '0.2.3-alpha.4', '0.3.0-rc.4', '0.9.9']) {
  assert(semver.satisfies(version, range, { includePrerelease: true }), version)
  assert(semver.satisfies(version, peer), version)
}
assert(semver.satisfies('0.4.0-alpha.1', range, { includePrerelease: true }))
for (const version of ['0.2.2-rc.0', '1.0.0-alpha.1', '1.0.0-rc.1', '1.0.0', '1.1.0']) {
  for (const constraint of [range, peer]) {
    assert(!semver.satisfies(version, constraint, { includePrerelease: true }), version)
  }
}
console.log('DSH compatibility boundaries OK')

import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';

const outfile = path.join(tmpdir(), 'bead-wizard-core-tests.mjs');

await build({
  entryPoints: ['tests/core.test.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node18',
  outfile,
  external: ['node:test', 'node:assert/strict'],
});

const result = spawnSync(process.execPath, ['--test', outfile], {
  stdio: 'inherit',
});

process.exit(result.status ?? 1);

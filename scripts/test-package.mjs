import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = await realpath(resolve(dirname(fileURLToPath(import.meta.url)), '..'));
const artifacts = join(root, '.artifacts');
const example = join(root, 'examples', 'basic');
const npmCli = process.env.npm_execpath;
assert.ok(npmCli, 'Run package verification through npm run test:package');
const published = process.argv[2] === '--published';
assert.equal(process.argv.length, published ? 3 : 2, 'Only --published is supported');

function run(args, { cwd = root, capture = false, env = process.env } = {}) {
  const result = spawnSync(process.execPath, [npmCli, ...args], {
    cwd, env, encoding: 'utf8', stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit',
  });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, `npm ${args.join(' ')} failed`);
  return result.stdout;
}

function isWithin(parent, path) {
  const subpath = relative(parent, path);
  return !isAbsolute(subpath) && subpath !== '..' && !subpath.startsWith(`..${sep}`);
}

await mkdir(artifacts, { recursive: true });
const [pack] = JSON.parse(run(['pack', '--ignore-scripts', '--json', '--pack-destination', artifacts], { capture: true }));
assert.ok(pack.files.every(({ path }) => path.startsWith('dist/') || ['package.json', 'README.md', 'LICENSE'].includes(path)), 'Unexpected files in package');
for (const path of ['dist/index.js', 'dist/index.d.ts', 'dist/plots.js', 'dist/plots.d.ts', 'dist/numerics.js', 'dist/numerics.d.ts', 'dist/styles.css', 'dist/THIRD_PARTY_NOTICES.txt']) {
  assert.ok(pack.files.some(file => file.path === path), `Missing ${path}`);
}
const temp = await realpath(tmpdir());
assert.ok(!isWithin(root, temp), 'Package verification requires a temporary directory outside the repository');
const consumer = await mkdtemp(join(temp, 'scrollytelling-consumer-'));
try {
  for (const entry of ['index.html', 'src']) {
    await cp(join(example, entry), join(consumer, entry), { recursive: true });
  }
  if (!published) await cp(join(artifacts, pack.filename), join(consumer, pack.filename));

  const manifest = JSON.parse(await readFile(join(example, 'package.json'), 'utf8'));
  manifest.dependencies[pack.name] = published ? pack.version : `file:./${pack.filename}`;
  manifest.scripts = { build: 'tsc --noEmit && vite build', preview: 'vite preview' };
  await writeFile(join(consumer, 'package.json'), JSON.stringify(manifest, null, 2) + '\n');

  const tsconfig = JSON.parse(await readFile(join(example, 'tsconfig.json'), 'utf8'));
  delete tsconfig.compilerOptions.paths;
  await writeFile(join(consumer, 'tsconfig.json'), JSON.stringify(tsconfig, null, 2) + '\n');
  await writeFile(join(consumer, 'vite.config.ts'), [
    "import { defineConfig } from 'vite';",
    "import react from '@vitejs/plugin-react';",
    'export default defineConfig({ plugins: [react()] });',
    '',
  ].join('\n'));

  run(['install', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: consumer });
  const packageDir = join(consumer, 'node_modules', ...pack.name.split('/'));
  const installed = await realpath(packageDir);
  assert.ok(isWithin(consumer, installed), 'Consumer must install a package, not link to source');
  const installedManifest = JSON.parse(await readFile(join(installed, 'package.json'), 'utf8'));
  assert.equal(installedManifest.version, pack.version, 'Consumer must use the exact release version');
  const css = await readFile(join(installed, 'dist', 'styles.css'), 'utf8');
  assert.match(css, /data:.*?base64,/, 'Math fonts must be embedded');
  assert.doesNotMatch(css, /url\(["']?(?!data:)/, 'Styles must not reference unpackaged fonts');
  assert.doesNotMatch(css, /svd-/, 'Styles must use the neutral public namespace');
  run(['run', 'build'], { cwd: consumer });
  run(['exec', '--', 'playwright', 'test'], { env: { ...process.env, SCROLLYTELLING_TEST_CONSUMER: consumer } });
} finally {
  await rm(consumer, { recursive: true, force: true });
}
console.log(`Verified ${published ? 'published' : 'packed'} package: ${pack.name}@${pack.version}`);

// Copies transformers.js and its ONNX Runtime WebAssembly file into public/ort so it is served
// from our own origin (no third-party script CDN). Runs before dev/build; the copy is gitignored.
import { cpSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const dist = dirname(require.resolve('@huggingface/transformers'));
const out = join(process.cwd(), 'public', 'ort');
if (existsSync(join(out, 'transformers.min.js'))) {
  // Already copied, skip disk I/O on rapid dev reload
  process.exit(0);
}
mkdirSync(out, { recursive: true });
for (const f of readdirSync(dist)) if (f.endsWith('.wasm')) cpSync(join(dist, f), join(out, f));
// transformers.js itself, loaded at runtime from our origin (kept out of the Next.js bundle)
cpSync(join(dist, 'transformers.min.js'), join(out, 'transformers.min.js'));

// Starts linux.bin in v86 and keeps the moment it is ready, so that the page can
// open there at once.   node boot.mjs V86-FOLDER OUT
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { MACHINE } from '../web/js/tiny-machine.js';

const [v86, out] = process.argv.slice(2), { V86 } = await import(pathToFileURL(`${v86}/libv86.mjs`));
const file = f => { const b = readFileSync(f); return { buffer: b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const from = Date.now(), pc = new V86({ ...MACHINE, wasm_path: `${v86}/v86.wasm`, bios: file(`${v86}/seabios.bin`), vga_bios: file(`${v86}/vgabios.bin`),
  bzimage: file(`${out}/linux.bin`), cmdline: 'console=hvc0 quiet loglevel=3 mitigations=off tsc=reliable', autostart: true });
let said = '', ready = false; const tell = new TextDecoder();
const late = setTimeout(() => { console.error('It never got ready. It said:\n' + said); process.exit(1); }, 90e3);
pc.add_listener('virtio-console0-output-bytes', async bytes => {
  said += tell.decode(bytes);
  if (ready || !said.includes('READY')) return;
  ready = true; clearTimeout(late); console.log(`Ready after ${((Date.now() - from) / 1000).toFixed(1)} s`);
  await new Promise(r => setTimeout(r, 500)); await pc.stop();
  writeFileSync(`${out}/linux.state`, new Uint8Array(await pc.save_state()));
  execFileSync('zstd', ['-q', '-f', '-19', '--long=27', `${out}/linux.state`, '-o', `${out}/linux.state.zst`]);
  // The page shows how far a download is, and the packed answer doesn't say its real size.
  const size = f => statSync(f).size;
  writeFileSync(`${out}/sizes.json`, JSON.stringify({ 'vendor/v86/v86.wasm': size(`${v86}/v86.wasm`), 'tiny/linux.state.zst': size(`${out}/linux.state.zst`) }) + '\n');
  process.exit(0);
});

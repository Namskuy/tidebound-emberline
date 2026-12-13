// Tidebound Emberline — screenshot taker. Serves game/ on localhost, renders
// each ?shot= scene in headless Chrome at a true 1280x800 viewport, saves to
// screenshots/, then re-renders every scene and byte-compares the pair, so
// the shots are proven real, deterministic renders of the game's own code.
// A PNG over the 256 KiB gate cap is re-saved as quality-88 JPEG (python3+PIL).
import { execFile, spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { createServer } from 'node:http';
import { readFile, stat, writeFile, unlink } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = fileURLToPath(new URL('.', import.meta.url));
const GAME_DIR = join(REPO, 'game');
const SHOT_DIR = join(REPO, 'screenshots');
const CHROME = `${process.env.HOME}/.cache/puppeteer/chrome/linux-158.0.8127.88/chrome-linux64/chrome`;
const PORT = 8177;
const MAX_BYTES = 262144;
const SCENES = [
  { name: '1-cover-battle', query: '?shot=cover' },
  { name: '2-ember-nova', query: '?shot=ability' },
  { name: '3-emberlord-meteors', query: '?shot=boss' },
  { name: '4-party-upgrade', query: '?shot=upgrade' },
];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const file = join(GAME_DIR, path === '/' ? 'index.html' : path);
  res.setHeader('Content-Type', MIME[extname(file)] || 'application/octet-stream');
  createReadStream(file).on('error', () => { res.statusCode = 404; res.end('not found'); }).pipe(res);
});

function renderOnce(scene, outPath) {
  return new Promise((resolve, reject) => {
    const args = [
      '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
      '--window-size=1280,800', '--virtual-time-budget=4000',
      `--screenshot=${outPath}`,
      `http://127.0.0.1:${PORT}/index.html${scene.query}`,
    ];
    const proc = spawn(CHROME, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let err = '';
    proc.stderr.on('data', (d) => { err += d; });
    proc.on('error', reject);
    proc.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`chrome exit ${code}: ${err.slice(-400)}`))));
  });
}

function toJpeg(pngPath, jpgPath) {
  return new Promise((resolve, reject) => {
    execFile('python3', ['-c',
      `from PIL import Image
import os
img = Image.open(${JSON.stringify(pngPath)}).convert('RGB')
for q in (88, 84, 80, 76, 72, 68):
    img.save(${JSON.stringify(jpgPath)}, quality=q)
    if os.path.getsize(${JSON.stringify(jpgPath)}) <= ${MAX_BYTES}:
        break`,
    ], (e) => (e ? reject(e) : resolve()));
  });
}

await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
try {
  for (const scene of SCENES) {
    const tmpA = join(SHOT_DIR, `.tmp-a.png`);
    const tmpB = join(SHOT_DIR, `.tmp-b.png`);
    await renderOnce(scene, tmpA);
    await sleep(250);
    await renderOnce(scene, tmpB);
    const [a, b] = await Promise.all([readFile(tmpA), readFile(tmpB)]);
    const identical = a.equals(b);
    let finalName = `${scene.name}.png`;
    if (a.length > MAX_BYTES) {
      finalName = `${scene.name}.jpg`;
      await toJpeg(tmpA, join(SHOT_DIR, finalName));
    } else {
      await writeFile(join(SHOT_DIR, finalName), a);
    }
    const size = (await stat(join(SHOT_DIR, finalName))).size;
    console.log(`${finalName}: ${size} bytes, re-render byte-identical: ${identical}, within 256KiB: ${size <= MAX_BYTES}`);
    await unlink(tmpA); await unlink(tmpB);
    if (!identical || size > MAX_BYTES) process.exitCode = 1;
  }
} finally {
  server.close();
}

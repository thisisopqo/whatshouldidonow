import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const PROBE_DIR = path.join(ROOT, 'data', 'raw', 'probe');

function loadApiKey() {
  const content = fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    if (line.slice(0, eqIdx).trim() === 'GENRANK_API_KEY') {
      return line.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    }
  }
  throw new Error('GENRANK_API_KEY not found');
}

const API_BASE = 'https://www.genrank.com/api/v2';

async function probe(apiKey, endpoint, filename) {
  const res = await fetch(`${API_BASE}${endpoint}`, {
    headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' },
  });
  const text = await res.text();
  if (!res.ok) {
    console.log(`[ERR ${res.status}] ${endpoint}: ${text.slice(0, 300)}`);
    return null;
  }
  const data = JSON.parse(text);
  fs.mkdirSync(PROBE_DIR, { recursive: true });
  fs.writeFileSync(path.join(PROBE_DIR, filename), JSON.stringify(data, null, 2), 'utf8');
  console.log(`[OK] ${endpoint} -> keys: ${Object.keys(data).join(', ')}`);
  return data;
}

async function main() {
  const apiKey = loadApiKey();
  const regionsKo = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'raw', 'regions-ko.json'), 'utf8'));
  const gangnam = regionsKo.regions.find((r) => r.slug === 'seoul-gangnam');
  console.log('Gangnam region id:', gangnam?.id, 'slug:', gangnam?.slug);

  await probe(apiKey, '/categories/places-cafes/rankings?language=ko', 'rankings-cafes-ko.json');
  await probe(apiKey, '/categories/places-cafes/matrix?language=ko', 'matrix-cafes-ko.json');
  await probe(apiKey, '/categories/places-cafes/graph?language=ko', 'graph-cafes-ko.json');
  // Test regional question endpoint with slug vs uuid
  const r1 = await probe(
    apiKey,
    `/questions/places-cafes--seoul-gangnam/results?language=ko&region_id=${gangnam.id}`,
    'regional-cafes-gangnam.json'
  );
  if (!r1) {
    await probe(
      apiKey,
      `/questions/places-cafes--seoul-gangnam/results?language=ko&region_id=seoul-gangnam`,
      'regional-cafes-gangnam-slug.json'
    );
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

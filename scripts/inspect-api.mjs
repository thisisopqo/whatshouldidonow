import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const RAW_DIR = path.join(ROOT, 'data', 'raw');

function loadApiKey() {
  const envPath = path.join(ROOT, '.env.local');
  if (!fs.existsSync(envPath)) {
    throw new Error('.env.local file not found in project root.');
  }
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    if (key === 'GENRANK_API_KEY') {
      let val = line.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!val) throw new Error('GENRANK_API_KEY is empty in .env.local');
      return val;
    }
  }
  throw new Error('GENRANK_API_KEY not found in .env.local');
}

const API_BASE = 'https://www.genrank.com/api/v2';

async function fetchAndSave(apiKey, endpoint, filename) {
  const url = `${API_BASE}${endpoint}`;
  const t0 = Date.now();
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: 'application/json',
    },
  });
  const ms = Date.now() - t0;
  const remainingDay = res.headers.get('x-ratelimit-remaining-day') || res.headers.get('x-ratelimit-remaining') || 'n/a';
  const etag = res.headers.get('etag') || 'n/a';

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`HTTP ${res.status} on ${endpoint} (${ms}ms): ${body.slice(0, 300)}`);
  }

  const data = await res.json();
  fs.mkdirSync(RAW_DIR, { recursive: true });
  fs.writeFileSync(path.join(RAW_DIR, filename), JSON.stringify(data, null, 2), 'utf8');
  console.log(`[OK] ${endpoint} -> data/raw/${filename} (${ms}ms, etag=${etag}, remaining=${remainingDay})`);
  return data;
}

function collectCategories(node, list = [], depth = 0) {
  if (!node) return list;
  if (Array.isArray(node)) {
    for (const item of node) collectCategories(item, list, depth);
    return list;
  }
  if (typeof node === 'object') {
    if (node.key || node.slug || node.id) {
      list.push({
        key: node.key ?? node.slug ?? node.id,
        name: node.name ?? node.label ?? node.title ?? '',
        depth,
        questionCount: node.question_count ?? node.questions_count ?? node.questions?.length ?? null,
        hasChildren: Array.isArray(node.children) && node.children.length > 0,
      });
    }
    if (Array.isArray(node.children)) {
      collectCategories(node.children, list, depth + 1);
    }
    if (Array.isArray(node.categories)) {
      collectCategories(node.categories, list, depth);
    }
    if (Array.isArray(node.data)) {
      collectCategories(node.data, list, depth);
    }
  }
  return list;
}

async function main() {
  const apiKey = loadApiKey();
  console.log('Loaded GENRANK_API_KEY from .env.local (value hidden).');

  const runsKo = await fetchAndSave(apiKey, '/runs?language=ko', 'runs-ko.json');
  const catsKo = await fetchAndSave(apiKey, '/categories?language=ko', 'categories-ko.json');
  const catsJa = await fetchAndSave(apiKey, '/categories?language=ja', 'categories-ja.json');
  const regionsKo = await fetchAndSave(apiKey, '/regions?language=ko', 'regions-ko.json');

  console.log('\n=== SUMMARY ===');
  console.log('runs-ko top keys:', Object.keys(runsKo));
  const runsArr = runsKo.runs ?? runsKo.data ?? (Array.isArray(runsKo) ? runsKo : []);
  console.log('latest runs (first 2):', JSON.stringify(runsArr.slice(0, 2)));

  const koList = collectCategories(catsKo);
  const jaList = collectCategories(catsJa);
  const koKeys = new Set(koList.map((c) => c.key));
  const jaKeys = new Set(jaList.map((c) => c.key));
  const sharedKeys = [...koKeys].filter((k) => jaKeys.has(k));

  console.log(`\nCategories KO: ${koList.length} total (leaves: ${koList.filter((c) => !c.hasChildren).length})`);
  console.log(`Categories JA: ${jaList.length} total (leaves: ${jaList.filter((c) => !c.hasChildren).length})`);
  console.log(`Shared KO & JA keys: ${sharedKeys.length}`);
  console.log('KO top-level categories:', koList.filter((c) => c.depth === 0).map((c) => `${c.key}(${c.name})`).join(', '));

  console.log('\nregions-ko top keys:', Object.keys(regionsKo));
  for (const [k, v] of Object.entries(regionsKo)) {
    if (Array.isArray(v)) {
      console.log(`  regions-ko.${k}: array[${v.length}], sample:`, JSON.stringify(v[0]).slice(0, 180));
    } else if (v && typeof v === 'object') {
      console.log(`  regions-ko.${k}: object with ${Object.keys(v).length} keys`);
    } else {
      console.log(`  regions-ko.${k}:`, v);
    }
  }
}

main().catch((err) => {
  console.error('FAILED:', err.message);
  process.exit(1);
});

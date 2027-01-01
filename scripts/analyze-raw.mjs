import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const RAW_DIR = path.join(ROOT, 'data', 'raw');

const catsKo = JSON.parse(fs.readFileSync(path.join(RAW_DIR, 'categories-ko.json'), 'utf8'));
const catsJa = JSON.parse(fs.readFileSync(path.join(RAW_DIR, 'categories-ja.json'), 'utf8'));
const regionsKo = JSON.parse(fs.readFileSync(path.join(RAW_DIR, 'regions-ko.json'), 'utf8'));

const jaByKey = new Map(catsJa.categories.map((c) => [c.key, c]));

const koWithData = catsKo.categories.filter((c) => c.questions > 0 || c.regional_questions > 0);
const bothWithData = koWithData.filter((c) => {
  const ja = jaByKey.get(c.key);
  return ja && (ja.questions > 0 || ja.regional_questions > 0);
});

console.log(`=== CATEGORY STATS ===`);
console.log(`Total KO categories: ${catsKo.categories.length}`);
console.log(`KO with questions > 0: ${catsKo.categories.filter((c) => c.questions > 0).length}`);
console.log(`KO with regional_questions > 0: ${catsKo.categories.filter((c) => c.regional_questions > 0).length}`);
console.log(`JA with questions > 0: ${catsJa.categories.filter((c) => c.questions > 0).length}`);
console.log(`BOTH KO & JA with data: ${bothWithData.length}`);

// Find relevant lifestyle / time-of-day / anniversary / study / fitness / cafe / dining / gift / travel / entertainment categories
const keywords = [
  'study', 'cafe', 'coffee', 'dining', 'restaurant', 'food', 'bakery', 'bread', 'dessert', 'delivery',
  'fitness', 'gym', 'wellness', 'yoga', 'pilates', 'outdoor', 'camp', 'sport', 'running', 'golf',
  'hotel', 'accommodat', 'travel', 'flight', 'resort', 'spa', 'bath',
  'gift', 'fragrance', 'perfume', 'flower', 'jewelry', 'watch', 'fashion', 'beauty', 'bag',
  'book', 'music', 'film', 'movie', 'drama', 'game', 'gaming', 'webtoon', 'youtube', 'podcast', 'streaming', 'ott',
  'learning', 'education', 'language', 'online', 'ai', 'productivity', 'workspace', 'hobby', 'creative',
  'sleep', 'mattress', 'supplement', 'vitamin', 'tea', 'beer', 'wine', 'whisky', 'bar', 'drink', 'snack', 'ramen', 'chicken', 'pizza'
];

const matched = catsKo.categories
  .filter((c) => c.level >= 2 && (c.questions > 0 || c.regional_questions > 0))
  .filter((c) => {
    const hay = `${c.key} ${c.name_ko} ${c.name_en}`.toLowerCase();
    return keywords.some((kw) => hay.includes(kw));
  })
  .sort((a, b) => (b.questions + b.regional_questions) - (a.questions + a.regional_questions));

console.log(`\n=== MATCHED RELEVANT CATEGORIES (${matched.length}) ===`);
for (const c of matched.slice(0, 120)) {
  const ja = jaByKey.get(c.key);
  const jaQ = ja ? ja.questions : 0;
  const leadersKo = (c.leaders || []).slice(0, 3).map((l) => l.name).join(', ');
  const leadersJa = (ja?.leaders || []).slice(0, 2).map((l) => l.name).join(', ');
  console.log(
    `${c.key} | L${c.level} | ${c.name_ko} (${c.name_ja || ''}) | koQ=${c.questions}, regQ=${c.regional_questions}, jaQ=${jaQ} | KO:[${leadersKo}] | JA:[${leadersJa}]`
  );
}

console.log(`\n=== REGIONS SUMMARY (${regionsKo.regions.length}) ===`);
const leafCounts = new Map();
for (const r of regionsKo.regions) {
  for (const lf of r.leaves || []) {
    if (lf.published) {
      leafCounts.set(lf.key, (leafCounts.get(lf.key) || 0) + 1);
    }
  }
}

console.log(`Published unique regional leaves (${leafCounts.size}):`);
for (const [k, cnt] of [...leafCounts.entries()].sort((a, b) => b[1] - a[1])) {
  const cat = catsKo.categories.find((c) => c.key === k);
  console.log(`  ${k} (${cat?.name_ko || ''}): ${cnt} regions`);
}

console.log(`\nAll regions by level:`);
const byLevel = {};
for (const r of regionsKo.regions) {
  byLevel[r.level] = byLevel[r.level] || [];
  byLevel[r.level].push(`${r.slug}(${r.name_ko}, leaves=${(r.leaves || []).filter((l) => l.published).length})`);
}
for (const [lvl, arr] of Object.entries(byLevel)) {
  console.log(`  [${lvl}] (${arr.length}): ${arr.join(', ')}`);
}

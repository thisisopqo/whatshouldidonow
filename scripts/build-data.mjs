import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const RAW_DIR = path.join(ROOT, 'data', 'raw');
const CACHE_DIR = path.join(RAW_DIR, 'cache');
const OUT_DIR = path.join(ROOT, 'public', 'data');

const API_BASE = 'https://www.genrank.com/api/v2';
const FORCE_REFRESH = process.argv.includes('--refresh');

// 18 curated lifestyle / time-of-day / anniversary categories verified against GenRank ko index
export const FEATURED_CATEGORIES = [
  // Study & Productivity
  'software-education-study',
  'places-study-cafes',
  'services-education-online',
  'content-books',
  // Cafe, Dining & Food
  'places-cafes',
  'places-dining',
  'products-food-breakfast',
  'products-food-instant',
  // Fitness & Wellness
  'services-fitness-gyms',
  'services-fitness-yoga',
  'services-beauty-spa',
  // Rest & Entertainment
  'content-tv',
  'content-film',
  'content-gaming',
  // Anniversary & Special Occasions
  'services-events-florists',
  'products-fashion-jewelry',
  'products-food-wine',
  'places-accommodations',
];

// Representative categories for North America (en) "Other side of the world" reference toggle
const EN_REFERENCE_CATEGORIES = new Set([
  'software-education-study',
  'places-cafes',
  'services-fitness-gyms',
  'content-tv',
  'products-food-wine',
  'places-accommodations',
]);

// 10 popular Korean regions for local AI recommendations + citations
const FEATURED_REGIONS = [
  'seoul-gangnam',
  'seoul-seongdong',
  'seoul-mapo',
  'seoul-yongsan',
  'seoul-songpa',
  'seoul-jongno',
  'gg-bundang',
  'busan',
  'daegu',
  'jeju',
];

const REGIONAL_LEAVES_PRIORITY = [
  'places-cafes',
  'places-dining',
  'places-study-cafes',
  'services-fitness-gyms',
  'services-beauty-spa',
  'services-events-florists',
];

function loadApiKey() {
  if (process.env.GENRANK_API_KEY) return process.env.GENRANK_API_KEY.trim();
  const envPath = path.join(ROOT, '.env.local');
  if (!fs.existsSync(envPath)) {
    throw new Error('GENRANK_API_KEY not found in env or .env.local');
  }
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    if (line.slice(0, eqIdx).trim() === 'GENRANK_API_KEY') {
      return line.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    }
  }
  throw new Error('GENRANK_API_KEY not found in .env.local');
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let lastFetchAt = 0;
let networkCalls = 0;

async function fetchJsonCached(apiKey, endpoint, cacheFile, { optional = false } = {}) {
  const fullPath = path.join(CACHE_DIR, cacheFile);
  if (!FORCE_REFRESH && fs.existsSync(fullPath)) {
    return JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  }

  // Respect 30 req/min rate limit safely (~2.15s spacing)
  const now = Date.now();
  const waitMs = Math.max(0, 2150 - (now - lastFetchAt));
  if (waitMs > 0 && networkCalls > 0) await sleep(waitMs);

  let attempt = 0;
  while (attempt < 4) {
    attempt++;
    lastFetchAt = Date.now();
    networkCalls++;
    const res = await fetch(`${API_BASE}${endpoint}`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
      },
    });

    const remMin = Number(res.headers.get('x-ratelimit-remaining') ?? 99);
    const remDay = res.headers.get('x-ratelimit-remaining-day') ?? 'n/a';

    if (res.status === 429) {
      const retryAfter = Number(res.headers.get('retry-after') || 20);
      console.log(`  [429] Rate limited on ${endpoint}, waiting ${retryAfter + 2}s...`);
      await sleep((retryAfter + 2) * 1000);
      continue;
    }

    if (res.status === 404 && optional) {
      console.log(`  [404-skip] ${endpoint}`);
      return null;
    }

    if (!res.ok) {
      const txt = await res.text();
      if (optional && (res.status === 400 || res.status === 422)) {
        console.log(`  [${res.status}-skip] ${endpoint}: ${txt.slice(0, 120)}`);
        return null;
      }
      if (res.status >= 500 && attempt < 4) {
        console.log(`  [${res.status}] Server hiccup on ${endpoint}, retrying in 4s...`);
        await sleep(4000);
        continue;
      }
      throw new Error(`HTTP ${res.status} on ${endpoint}: ${txt.slice(0, 250)}`);
    }

    const data = await res.json();
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, JSON.stringify(data), 'utf8');
    console.log(`  [FETCH #${networkCalls}] ${endpoint} (remMin=${remMin}, remDay=${remDay})`);

    if (remMin <= 2) {
      console.log('  [THROTTLE] Minute quota low, cooling down 15s...');
      await sleep(15000);
    }
    return data;
  }
  throw new Error(`Failed after retries: ${endpoint}`);
}

function surfaceGroup(modelId) {
  return modelId.includes('naver') ? 'naver' : 'global';
}

function buildCategoryShard(key, koCat, jaCat, koRankings, koMatrix, koGraph, jaRankings, jaMatrix, enRankings) {
  const surfaces = (koMatrix?.surfaces || []).map((s) => ({
    model_id: s.model_id,
    name: s.name,
    weight: s.weight,
    group: surfaceGroup(s.model_id),
  }));

  const matrixById = new Map((koMatrix?.rows || []).map((r) => [r.id, r]));
  const nodeById = new Map((koGraph?.nodes || []).map((n) => [n.id, n]));

  // Co-mention lookup from graph.edges
  const coMap = new Map();
  for (const edge of koGraph?.edges || []) {
    const addPair = (src, dst) => {
      const dstNode = nodeById.get(dst);
      if (!dstNode) return;
      if (!coMap.has(src)) coMap.set(src, []);
      coMap.get(src).push({
        id: dstNode.id,
        slug: dstNode.slug,
        name: dstNode.name,
        rank: dstNode.rank,
        co_answers: edge.answers,
        co_surfaces: edge.surfaces,
      });
    };
    addPair(edge.a, edge.b);
    addPair(edge.b, edge.a);
  }

  // Top cited domains from graph.sources
  const domainCounts = new Map();
  for (const e of koGraph?.sources?.edges || []) {
    if (!e.domain || e.domain === 'genrank.com') continue;
    domainCounts.set(e.domain, (domainCounts.get(e.domain) || 0) + (e.answers || 1));
  }
  const topDomains = [...domainCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([domain, count]) => ({ domain, count }));

  const items = (koRankings?.rankings || []).slice(0, 20).map((item) => {
    const mRow = matrixById.get(item.id);
    const cells = (mRow?.cells || []).map((c) => ({
      model_id: c.model_id,
      trials: c.trials,
      mentions: c.mentions,
      rate: c.trials > 0 ? Number(((c.mentions / c.trials) * 100).toFixed(1)) : 0,
    }));

    const globalCells = cells.filter((c) => surfaceGroup(c.model_id) === 'global');
    const naverCells = cells.filter((c) => surfaceGroup(c.model_id) === 'naver');

    const avgRate = (arr) =>
      arr.length ? Number((arr.reduce((s, c) => s + c.rate, 0) / arr.length).toFixed(1)) : 0;

    const globalRate = avgRate(globalCells);
    const naverRate = avgRate(naverCells);
    const mentionedSurfaces = cells.filter((c) => c.mentions > 0).length;
    const totalSurfaces = surfaces.length || 6;
    const consensusPct = Math.round((mentionedSurfaces / totalSurfaces) * 100);
    const rankDelta = item.previous_rank != null ? item.previous_rank - item.rank : null;
    const divergence = Number((naverRate - globalRate).toFixed(1)); // positive = Naver favors, negative = Global favors

    let badge = 'standard';
    if (rankDelta != null && rankDelta >= 3) {
      badge = 'rising';
    } else if (mentionedSurfaces >= 5 && Math.abs(divergence) < 12 && item.rank <= 5) {
      badge = 'unanimous';
    } else if (divergence >= 10) {
      badge = 'naver_pick';
    } else if (divergence <= -10) {
      badge = 'global_pick';
    } else if (mentionedSurfaces >= 5 && item.rank <= 8) {
      badge = 'unanimous';
    }

    const alternatives = (coMap.get(item.id) || [])
      .sort((a, b) => b.co_answers - a.co_answers)
      .slice(0, 4);

    return {
      id: item.id,
      slug: item.slug,
      name: item.name,
      rank: item.rank,
      previous_rank: item.previous_rank,
      score: Number(item.score.toFixed(2)),
      total_trials: mRow?.total?.trials ?? 0,
      total_mentions: mRow?.total?.mentions ?? 0,
      cells,
      derived: {
        rank_delta: rankDelta,
        mentioned_surfaces: mentionedSurfaces,
        total_surfaces: totalSurfaces,
        consensus_pct: consensusPct,
        global_rate: globalRate,
        naver_rate: naverRate,
        divergence,
        badge,
      },
      alternatives,
    };
  });

  // Japan (UTC+9 same-timezone comparison)
  let ja = null;
  if (jaRankings?.rankings?.length) {
    const jaMatrixById = new Map((jaMatrix?.rows || []).map((r) => [r.id, r]));
    const jaItems = jaRankings.rankings.slice(0, 8).map((r) => {
      const mr = jaMatrixById.get(r.id);
      return {
        id: r.id,
        slug: r.slug,
        name: r.name,
        rank: r.rank,
        previous_rank: r.previous_rank,
        score: Number(r.score.toFixed(2)),
        total_mentions: mr?.total?.mentions ?? 0,
        total_trials: mr?.total?.trials ?? 0,
      };
    });

    // Detect shared brands between KO top 20 and JA top 8 (normalized lowercase match)
    const norm = (s) => s.toLowerCase().replace(/[\s\-_()（）・.&]/g, '');
    const koNormSet = new Map(items.map((x) => [norm(x.name), x.name]));
    const sharedBrands = jaItems
      .filter((x) => koNormSet.has(norm(x.name)))
      .map((x) => x.name);

    ja = {
      week_start: jaRankings.week_start,
      total: jaRankings.total,
      genrank_url: `https://www.genrank.com/ja-jp/c/${key}`,
      surfaces: (jaMatrix?.surfaces || []).map((s) => ({ model_id: s.model_id, name: s.name })),
      items: jaItems,
      shared_with_ko: sharedBrands,
    };
  }

  // North America (en) optional reference toggle
  let en = null;
  if (enRankings?.rankings?.length) {
    en = {
      week_start: enRankings.week_start,
      total: enRankings.total,
      genrank_url: `https://www.genrank.com/en-us/c/${key}`,
      items: enRankings.rankings.slice(0, 5).map((r) => ({
        slug: r.slug,
        name: r.name,
        rank: r.rank,
        score: Number(r.score.toFixed(2)),
      })),
    };
  }

  return {
    meta: {
      key,
      name_ko: koCat?.name_ko || koRankings?.category?.name_ko || key,
      name_ja: koCat?.name_ja || jaCat?.name_ja || koRankings?.category?.name_ja || '',
      name_en: koCat?.name_en || koRankings?.category?.name_en || '',
      week_start: koRankings?.week_start || null,
      previous_week: koRankings?.previous_week || null,
      methodology_version: koRankings?.methodology_version || '7.3',
      total_brands: koRankings?.total || items.length,
      questions: koCat?.questions || 0,
      regional_questions: koCat?.regional_questions || 0,
      genrank_url: `https://www.genrank.com/ko-kr/c/${key}`,
    },
    surfaces,
    items,
    top_domains: topDomains,
    ja,
    en,
  };
}

function summarizeRegionalResult(leafKey, raw) {
  const modelMap = new Map((raw.models || []).map((m) => [m.model_id, m]));
  const placeStats = new Map();
  const snippets = [];

  for (const resp of raw.responses || []) {
    if (resp.status !== 'ok') continue;
    const mInfo = modelMap.get(resp.model_id) || { name: resp.model_id, provider: 'Unknown', weight: 0.1 };
    const group = surfaceGroup(resp.model_id);

    for (const ent of resp.entities || []) {
      const key = ent.id || ent.name;
      if (!placeStats.has(key)) {
        placeStats.set(key, {
          id: ent.id,
          slug: ent.slug,
          name: ent.name,
          models: [],
          global_models: 0,
          naver_models: 0,
          best_rank: 999,
          rank_sum: 0,
          weighted_score: 0,
        });
      }
      const st = placeStats.get(key);
      if (!st.models.includes(mInfo.name)) {
        st.models.push(mInfo.name);
        if (group === 'naver') st.naver_models++;
        else st.global_models++;
        st.best_rank = Math.min(st.best_rank, ent.rank || 10);
        st.rank_sum += ent.rank || 10;
        st.weighted_score += (mInfo.weight || 0.15) * (1 / Math.max(1, ent.rank || 1));
      }
    }

    const cleanText = (resp.response_text || '').replace(/\s+\n/g, '\n').trim();
    snippets.push({
      model_id: resp.model_id,
      model_name: mInfo.name,
      group,
      excerpt: cleanText.length > 420 ? `${cleanText.slice(0, 420)}…` : cleanText,
      top_entities: (resp.entities || []).slice(0, 5).map((e) => ({ name: e.name, rank: e.rank })),
      citations: (resp.citations || []).slice(0, 4).map((c) => ({
        url: c.url,
        domain: c.domain,
        title: c.title || c.domain,
      })),
    });
  }

  const places = [...placeStats.values()]
    .sort((a, b) => b.models.length - a.models.length || b.weighted_score - a.weighted_score || a.best_rank - b.best_rank)
    .slice(0, 12)
    .map((p, idx) => {
      let badge = 'standard';
      if (p.models.length >= 3 && p.global_models > 0 && p.naver_models > 0) badge = 'unanimous';
      else if (p.naver_models > 0 && p.global_models === 0) badge = 'naver_pick';
      else if (p.global_models >= 2 && p.naver_models === 0) badge = 'global_pick';

      return {
        rank: idx + 1,
        id: p.id,
        slug: p.slug,
        name: p.name,
        model_count: p.models.length,
        total_models: snippets.length || 6,
        models: p.models,
        global_models: p.global_models,
        naver_models: p.naver_models,
        best_rank: p.best_rank,
        badge,
      };
    });

  return {
    leaf_key: leafKey,
    question_slug: raw.question?.slug,
    question_text: raw.question?.text,
    week_start: raw.week_start,
    measured_at: raw.meta?.measured_at,
    genrank_url: `https://www.genrank.com/ko-kr/q/${raw.question?.slug}`,
    places,
    snippets,
  };
}

async function main() {
  const apiKey = loadApiKey();
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  fs.mkdirSync(path.join(OUT_DIR, 'categories'), { recursive: true });
  fs.mkdirSync(path.join(OUT_DIR, 'regions'), { recursive: true });

  // Seed cache from already-fetched initial files if not refreshing
  const seedCopies = [
    ['runs-ko.json', 'runs-ko.json'],
    ['categories-ko.json', 'categories-ko.json'],
    ['categories-ja.json', 'categories-ja.json'],
    ['regions-ko.json', 'regions-ko.json'],
    ['probe/rankings-cafes-ko.json', 'cat-places-cafes-ko-rankings.json'],
    ['probe/matrix-cafes-ko.json', 'cat-places-cafes-ko-matrix.json'],
    ['probe/graph-cafes-ko.json', 'cat-places-cafes-ko-graph.json'],
    ['probe/regional-cafes-gangnam.json', 'reg-seoul-gangnam-places-cafes.json'],
  ];
  if (!FORCE_REFRESH) {
    for (const [src, dst] of seedCopies) {
      const srcPath = path.join(RAW_DIR, src);
      const dstPath = path.join(CACHE_DIR, dst);
      if (fs.existsSync(srcPath) && !fs.existsSync(dstPath)) {
        fs.copyFileSync(srcPath, dstPath);
      }
    }
  }

  console.log('=== Step 1: Base metadata ===');
  const runsKo = await fetchJsonCached(apiKey, '/runs?language=ko', 'runs-ko.json');
  const catsKo = await fetchJsonCached(apiKey, '/categories?language=ko', 'categories-ko.json');
  const regionsKo = await fetchJsonCached(apiKey, '/regions?language=ko', 'regions-ko.json');

  const koCatMap = new Map(catsKo.categories.map((c) => [c.key, c]));
  const regionMap = new Map(regionsKo.regions.map((r) => [r.slug, r]));

  const latestCompletedRun = (runsKo.runs || [])
    .filter((r) => r.status === 'completed' && (r.questions_total ?? 0) >= 100)
    .sort((a, b) => String(b.completed_at || b.week_start).localeCompare(String(a.completed_at || a.week_start)))[0]
    || (runsKo.runs || []).find((r) => r.status === 'completed');
  const weekStart = latestCompletedRun?.week_start || '2026-12-27';
  console.log(`Latest completed run: week_start=${weekStart}, questions=${latestCompletedRun?.questions_completed ?? 'n/a'}`);

  console.log(`\n=== Step 2: Fetching ${FEATURED_CATEGORIES.length} featured categories (ko + en reference) ===`);
  const featuredCatMeta = [];
  for (const key of FEATURED_CATEGORIES) {
    const koCat = koCatMap.get(key);
    console.log(`Category: ${key} (${koCat?.name_ko})`);

    const koRankings = await fetchJsonCached(
      apiKey,
      `/categories/${key}/rankings?language=ko`,
      `cat-${key}-ko-rankings.json`
    );
    const koMatrix = await fetchJsonCached(
      apiKey,
      `/categories/${key}/matrix?language=ko`,
      `cat-${key}-ko-matrix.json`
    );
    const koGraph = await fetchJsonCached(
      apiKey,
      `/categories/${key}/graph?language=ko`,
      `cat-${key}-ko-graph.json`,
      { optional: true }
    );

    let enRankings = null;
    if (EN_REFERENCE_CATEGORIES.has(key)) {
      enRankings = await fetchJsonCached(
        apiKey,
        `/categories/${key}/rankings?language=en`,
        `cat-${key}-en-rankings.json`,
        { optional: true }
      );
    }

    const shard = buildCategoryShard(
      key,
      koCat,
      null,
      koRankings,
      koMatrix,
      koGraph,
      null,
      null,
      enRankings
    );
    fs.writeFileSync(path.join(OUT_DIR, 'categories', `${key}.json`), JSON.stringify(shard), 'utf8');

    featuredCatMeta.push({
      key,
      name_ko: shard.meta.name_ko,
      name_ja: shard.meta.name_ja,
      name_en: shard.meta.name_en,
      questions: shard.meta.questions,
      regional_questions: shard.meta.regional_questions,
      has_ja: Boolean(shard.ja),
      has_en: Boolean(shard.en),
      top3: shard.items.slice(0, 3).map((i) => ({
        name: i.name,
        rank: i.rank,
        badge: i.derived.badge,
        rank_delta: i.derived.rank_delta,
      })),
    });
  }

  console.log(`\n=== Step 3: Fetching ${FEATURED_REGIONS.length} featured Korean regions ===`);
  const featuredRegionMeta = [];
  for (const slug of FEATURED_REGIONS) {
    const reg = regionMap.get(slug);
    if (!reg) continue;
    const publishedSet = new Set((reg.leaves || []).filter((l) => l.published).map((l) => l.key));
    const leavesToFetch = REGIONAL_LEAVES_PRIORITY.filter((k) => publishedSet.has(k));
    console.log(`Region: ${slug} (${reg.name_ko}) -> ${leavesToFetch.length} leaves`);

    const categories = {};
    for (const leaf of leavesToFetch) {
      const raw = await fetchJsonCached(
        apiKey,
        `/questions/${leaf}--${slug}/results?language=ko&region_id=${reg.id}`,
        `reg-${slug}-${leaf}.json`,
        { optional: true }
      );
      if (raw && raw.responses?.length) {
        categories[leaf] = summarizeRegionalResult(leaf, raw);
      }
    }

    const regionShard = {
      region: {
        id: reg.id,
        slug: reg.slug,
        name_ko: reg.name_ko,
        name_en: reg.name_en,
        level: reg.level,
        aliases: (reg.aliases || []).slice(0, 8),
      },
      week_start: weekStart,
      categories,
    };
    fs.writeFileSync(path.join(OUT_DIR, 'regions', `${slug}.json`), JSON.stringify(regionShard), 'utf8');

    featuredRegionMeta.push({
      slug: reg.slug,
      name_ko: reg.name_ko,
      aliases: (reg.aliases || []).slice(0, 5),
      leaves: Object.keys(categories),
    });
  }

  console.log('\n=== Step 4: Building slim manifest.json ===');
  const featuredSet = new Set(FEATURED_CATEGORIES);
  const searchIndex = catsKo.categories
    .filter((c) => c.questions > 0 || c.regional_questions > 0)
    .map((c) => ({
      k: c.key,
      ko: c.name_ko,
      ja: c.name_ja || '',
      en: c.name_en || '',
      q: c.questions,
      rq: c.regional_questions,
      l: (c.leaders || []).slice(0, 3).map((x) => x.name),
      s: featuredSet.has(c.key) ? 1 : 0,
    }));

  const manifest = {
    generated_at: new Date().toISOString(),
    week_start: weekStart,
    methodology_version: catsKo.meta?.methodology_version || '7.3',
    source: {
      name: 'GenRank.com',
      url: 'https://www.genrank.com',
      api_version: 'v2',
    },
    stats: {
      total_ko_categories: searchIndex.length,
      total_ko_regions: regionsKo.regions.length,
      featured_categories: featuredCatMeta.length,
      featured_regions: featuredRegionMeta.length,
    },
    featured_categories: featuredCatMeta,
    featured_regions: featuredRegionMeta,
    search_index: searchIndex,
  };

  fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest), 'utf8');

  // Print size report
  const manifestKb = (fs.statSync(path.join(OUT_DIR, 'manifest.json')).size / 1024).toFixed(1);
  let catTotalBytes = 0;
  for (const f of fs.readdirSync(path.join(OUT_DIR, 'categories'))) {
    catTotalBytes += fs.statSync(path.join(OUT_DIR, 'categories', f)).size;
  }
  let regTotalBytes = 0;
  for (const f of fs.readdirSync(path.join(OUT_DIR, 'regions'))) {
    regTotalBytes += fs.statSync(path.join(OUT_DIR, 'regions', f)).size;
  }
  console.log('\n=== DONE ===');
  console.log(`Network API calls made this run: ${networkCalls}`);
  console.log(`manifest.json: ${manifestKb} KB`);
  console.log(`categories/ (${FEATURED_CATEGORIES.length} files): ${(catTotalBytes / 1024).toFixed(1)} KB total`);
  console.log(`regions/ (${FEATURED_REGIONS.length} files): ${(regTotalBytes / 1024).toFixed(1)} KB total`);
  console.log(`Grand total public/data: ${((catTotalBytes + regTotalBytes) / 1024 + Number(manifestKb)).toFixed(1)} KB`);
}

main().catch((err) => {
  console.error('BUILD DATA FAILED:', err);
  process.exit(1);
});

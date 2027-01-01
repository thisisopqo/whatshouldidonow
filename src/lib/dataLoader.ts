import type { CategoryShard, ManifestData, RegionShard } from '../types/genrank';

const BASE = import.meta.env.BASE_URL || './';

const cache = new Map<string, Promise<unknown>>();
const loadedShards = new Set<string>();
let datasetVersion: string | null = null;

export interface LoaderMetrics {
  networkFetches: number;
  cacheHits: number;
  totalBytesLoaded: number;
  loadedKeys: string[];
}

const metrics: LoaderMetrics = {
  networkFetches: 0,
  cacheHits: 0,
  totalBytesLoaded: 0,
  loadedKeys: [],
};

const listeners = new Set<() => void>();

function notify() {
  for (const fn of listeners) fn();
}

export function subscribeLoaderMetrics(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getLoaderMetrics(): LoaderMetrics {
  return {
    ...metrics,
    loadedKeys: [...loadedShards],
  };
}

async function fetchShard<T>(relPath: string, label: string, { noCache = false } = {}): Promise<T> {
  if (cache.has(relPath)) {
    metrics.cacheHits += 1;
    notify();
    return cache.get(relPath) as Promise<T>;
  }

  const versionQuery =
    !noCache && datasetVersion ? `?v=${encodeURIComponent(datasetVersion)}` : '';

  const promise = (async () => {
    const res = await fetch(`${BASE}data/${relPath}${versionQuery}`, {
      cache: noCache ? 'no-cache' : 'default',
    });
    if (!res.ok) {
      cache.delete(relPath);
      throw new Error(`Failed to load ${relPath} (HTTP ${res.status})`);
    }
    const text = await res.text();
    metrics.networkFetches += 1;
    metrics.totalBytesLoaded += new Blob([text]).size;
    loadedShards.add(label);
    notify();
    return JSON.parse(text) as T;
  })();

  cache.set(relPath, promise);
  return promise;
}

export async function loadManifest(): Promise<ManifestData> {
  const manifest = await fetchShard<ManifestData>('manifest.json', 'manifest', { noCache: true });
  datasetVersion = manifest.week_start || manifest.generated_at;
  return manifest;
}

export function loadCategoryShard(key: string): Promise<CategoryShard> {
  return fetchShard<CategoryShard>(`categories/${key}.json`, `cat:${key}`);
}

export function loadRegionShard(slug: string): Promise<RegionShard> {
  return fetchShard<RegionShard>(`regions/${slug}.json`, `reg:${slug}`);
}

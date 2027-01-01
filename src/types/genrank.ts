export type BadgeType = 'unanimous' | 'naver_pick' | 'global_pick' | 'rising' | 'standard';

export type AiLens = 'all' | 'unanimous' | 'naver' | 'global' | 'rising';

export interface ManifestFeaturedCategory {
  key: string;
  name_ko: string;
  name_ja: string;
  name_en: string;
  questions: number;
  regional_questions: number;
  has_ja: boolean;
  has_en: boolean;
  top3: Array<{
    name: string;
    rank: number;
    badge: BadgeType;
    rank_delta: number | null;
  }>;
}

export interface ManifestFeaturedRegion {
  slug: string;
  name_ko: string;
  aliases: string[];
  leaves: string[];
}

export interface SearchIndexItem {
  k: string; // key
  ko: string; // name_ko
  ja: string; // name_ja
  en: string; // name_en
  q: number; // national questions
  rq: number; // regional questions
  l: string[]; // top 3 leaders
  s: 0 | 1; // 1 if sharded detail JSON is available
}

export interface ManifestData {
  generated_at: string;
  week_start: string;
  methodology_version: string;
  source: {
    name: string;
    url: string;
    api_version: string;
  };
  stats: {
    total_ko_categories: number;
    total_ko_regions: number;
    featured_categories: number;
    featured_regions: number;
  };
  featured_categories: ManifestFeaturedCategory[];
  featured_regions: ManifestFeaturedRegion[];
  search_index: SearchIndexItem[];
}

export interface SurfaceInfo {
  model_id: string;
  name: string;
  weight: number;
  group: 'global' | 'naver';
}

export interface BrandCell {
  model_id: string;
  trials: number;
  mentions: number;
  rate: number;
}

export interface CoMentionAlternative {
  id: string;
  slug: string;
  name: string;
  rank: number;
  co_answers: number;
  co_surfaces: number;
}

export interface CategoryItem {
  id: string;
  slug: string;
  name: string;
  rank: number;
  previous_rank: number | null;
  score: number;
  total_trials: number;
  total_mentions: number;
  cells: BrandCell[];
  derived: {
    rank_delta: number | null;
    mentioned_surfaces: number;
    total_surfaces: number;
    consensus_pct: number;
    global_rate: number;
    naver_rate: number;
    divergence: number;
    badge: BadgeType;
  };
  alternatives: CoMentionAlternative[];
}

export interface JapanComparison {
  week_start: string;
  total: number;
  genrank_url: string;
  surfaces: Array<{ model_id: string; name: string }>;
  items: Array<{
    id: string;
    slug: string;
    name: string;
    rank: number;
    previous_rank: number | null;
    score: number;
    total_mentions: number;
    total_trials: number;
  }>;
  shared_with_ko: string[];
}

export interface NorthAmericaReference {
  week_start: string;
  total: number;
  genrank_url: string;
  items: Array<{
    slug: string;
    name: string;
    rank: number;
    score: number;
  }>;
}

export interface CategoryShard {
  meta: {
    key: string;
    name_ko: string;
    name_ja: string;
    name_en: string;
    week_start: string;
    previous_week: string | null;
    methodology_version: string;
    total_brands: number;
    questions: number;
    regional_questions: number;
    genrank_url: string;
  };
  surfaces: SurfaceInfo[];
  items: CategoryItem[];
  top_domains: Array<{ domain: string; count: number }>;
  ja: JapanComparison | null;
  en: NorthAmericaReference | null;
}

export interface RegionalPlace {
  rank: number;
  id: string;
  slug: string;
  name: string;
  model_count: number;
  total_models: number;
  models: string[];
  global_models: number;
  naver_models: number;
  best_rank: number;
  badge: BadgeType;
}

export interface RegionalAiSnippet {
  model_id: string;
  model_name: string;
  group: 'global' | 'naver';
  excerpt: string;
  top_entities: Array<{ name: string; rank: number }>;
  citations: Array<{ url: string; domain: string; title: string }>;
}

export interface RegionalCategoryData {
  leaf_key: string;
  question_slug: string;
  question_text: string;
  week_start: string;
  measured_at: string | null;
  genrank_url: string;
  places: RegionalPlace[];
  snippets: RegionalAiSnippet[];
}

export interface RegionShard {
  region: {
    id: string;
    slug: string;
    name_ko: string;
    name_en: string;
    level: string;
    aliases: string[];
  };
  week_start: string;
  categories: Record<string, RegionalCategoryData>;
}

export interface PlanItem {
  uid: string;
  name: string;
  categoryKey: string;
  categoryLabel: string;
  timeSlot?: string;
  scope: 'national' | 'regional';
  regionLabel?: string;
  rank: number;
  badge: BadgeType;
  metricSummary: string;
  genrankUrl: string;
}

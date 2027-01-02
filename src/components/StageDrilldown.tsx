import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Globe,
  Link2,
  MapPin,
  MessageSquareQuote,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import type {
  AiLens,
  CategoryItem,
  CategoryShard,
  ManifestData,
  PlanItem,
  RegionalPlace,
  RegionShard,
} from '../types/genrank';
import { AI_LENS_OPTIONS, type ActivityGroup } from '../data/presets';
import { BADGE_META } from '../lib/planCard';
import { EASE_ENTER, leftHeroVariants, MORPH_TRANSITION, slideCardVariants } from '../lib/motion';

/* ============================================================================
 * STAGE: ACTIVITY DRILLDOWN (PPTX Slide 3)
 * - Left morphed card (tall, matching 100% stack height)
 * - Right 100% stacked proportional bar of GenRank sub-categories
 * ========================================================================== */
interface ActivityDrilldownProps {
  activity: ActivityGroup;
  pct: number;
  backLabel: string;
  manifest: ManifestData | null;
  catCache: Record<string, CategoryShard>;
  onBack: () => void;
  onSelectCategory: (categoryKey: string, label: string, regionalLeaf?: string) => void;
}

const SUB_TONES = [
  { bg: 'bg-[#E2EDFF] hover:bg-[#D5E5FF]', text: 'text-[#122D5C]', sub: 'text-[#39578E]', rail: '#2E7CF6' },
  { bg: 'bg-[#DDF5EA] hover:bg-[#CEEFDF]', text: 'text-[#0E3F2C]', sub: 'text-[#2D6E54]', rail: '#1B9F6C' },
  { bg: 'bg-[#FFF0DB] hover:bg-[#FDE6C6]', text: 'text-[#4F260A]', sub: 'text-[#874D24]', rail: '#E08414' },
  { bg: 'bg-[#E7E8FC] hover:bg-[#DBDDFB]', text: 'text-[#202364]', sub: 'text-[#4B4F91]', rail: '#5860DC' },
];

export function ActivityDrilldown({
  activity,
  pct,
  backLabel,
  manifest,
  catCache,
  onBack,
  onSelectCategory,
}: ActivityDrilldownProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const manifestMap = useMemo(
    () => new Map((manifest?.featured_categories || []).map((c) => [c.key, c])),
    [manifest]
  );

  const searchResults = useMemo(() => {
    if (!activity.isOther || !manifest) return [];
    const q = searchQuery.trim().toLowerCase();
    return manifest.search_index
      .filter((item) => {
        if (!q) return item.s === 1;
        return (
          item.ko.toLowerCase().includes(q) ||
          item.ja.toLowerCase().includes(q) ||
          item.en.toLowerCase().includes(q) ||
          item.l.some((b) => b.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => b.s - a.s || b.q - a.q)
      .slice(0, 24);
  }, [activity.isOther, manifest, searchQuery]);

  const subsWithLiveMetrics = useMemo(() => {
    const raw = activity.subCategories.map((sub) => {
      const meta = manifestMap.get(sub.categoryKey);
      const shard = catCache[sub.categoryKey];
      // Compute real AI recommendation rate from top 3 brands (mentions / trials * 100)
      const topWithTrials = (shard?.items || []).slice(0, 3).filter((i) => i.total_trials > 0);
      const mentionsSum = topWithTrials.reduce((s, i) => s + i.total_mentions, 0);
      const trialsSum = topWithTrials.reduce((s, i) => s + i.total_trials, 0);
      const aiRate = trialsSum > 0 ? Number(((mentionsSum / trialsSum) * 100).toFixed(1)) : null;
      const totalBrands = shard?.meta.total_brands ?? null;
      return { sub, meta, aiRate, totalBrands, visualFlex: Math.max(12, aiRate ?? 20) };
    });
    return raw;
  }, [activity.subCategories, manifestMap, catCache]);

  return (
    <div className="grid gap-6 lg:grid-cols-12 items-stretch">
      {/* Left 5 cols: Shared-element morphed Activity Hero */}
      <motion.div
        layoutId={`activity-card-${activity.id}`}
        transition={MORPH_TRANSITION}
        variants={leftHeroVariants(`activity-card-${activity.id}`)}
        initial="initial"
        animate="animate"
        exit="exit"
        style={{ borderRadius: 36 }}
        className={`lg:col-span-5 ${activity.surfaceBg} ${activity.textColor} p-7 sm:p-9 flex flex-col justify-between min-h-[420px] lg:min-h-[600px] shadow-sm`}
      >
        <div>
          <button
            type="button"
            onClick={onBack}
            className={`m3-press inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold ${activity.accentBg} ${activity.accentText} cursor-pointer`}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {backLabel}
          </button>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, delay: 0.14, ease: EASE_ENTER }}
            className="mt-12 sm:mt-16"
          >
            <p className={`text-sm font-semibold ${activity.mutedColor}`}>선택한 활동 비중</p>
            <h2 className="mt-1.5 text-4xl sm:text-5xl font-black tracking-tight">{activity.label}</h2>
            <p className="mt-2 font-mono text-3xl sm:text-4xl font-extrabold opacity-80">{pct}%</p>
            <p className={`mt-5 text-sm sm:text-base leading-relaxed ${activity.mutedColor}`}>
              {activity.tagline}
            </p>
          </motion.div>
        </div>

        <p className={`mt-8 text-xs font-semibold ${activity.mutedColor} opacity-85`}>
          오른쪽 %는 각 카테고리 대표 TOP 3의 6개 AI 평균 추천 비율(언급/시도)입니다 →
        </p>
      </motion.div>

      {/* Right 7 cols: True 100% Stacked Proportional Bar of Sub-categories (Live GenRank Metrics) */}
      <div className="lg:col-span-7 flex flex-col">
        {!activity.isOther ? (
          <div className="flex gap-3.5 h-[540px] sm:h-[600px]">
            {/* Left 100% cumulative visual gauge rail */}
            <motion.div
              initial={{ opacity: 0, scaleY: 0.85 }}
              animate={{ opacity: 1, scaleY: 1 }}
              exit={{ opacity: 0, x: 40, transition: { duration: 0.3, ease: EASE_ENTER } }}
              transition={{ duration: 0.48, ease: EASE_ENTER }}
              className="hidden sm:flex w-3 flex-col gap-2 py-1 shrink-0"
              aria-hidden="true"
            >
              {subsWithLiveMetrics.map(({ sub, visualFlex }, idx) => {
                const tone = SUB_TONES[idx % SUB_TONES.length];
                return (
                  <div
                    key={sub.categoryKey}
                    style={{ flex: `${visualFlex} 1 0%`, backgroundColor: tone.rail }}
                    className="w-full rounded-full opacity-85"
                  />
                );
              })}
            </motion.div>

            {/* Proportional stacked cards based on real AI recommendation rate */}
            <div className="flex-1 flex flex-col gap-3 min-w-0">
              {subsWithLiveMetrics.map(({ sub, meta, aiRate, totalBrands, visualFlex }, idx) => {
                const tone = SUB_TONES[idx % SUB_TONES.length];
                const myMorphKey = `subcat-card-${sub.categoryKey}`;

                return (
                  <motion.div
                    key={sub.categoryKey}
                    variants={slideCardVariants(myMorphKey, idx, 'right')}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    style={{ flex: `${visualFlex} 1 0%`, minHeight: 112 }}
                    className="flex"
                  >
                    <motion.button
                      layoutId={myMorphKey}
                      type="button"
                      onClick={() => onSelectCategory(sub.categoryKey, sub.label, sub.regionalLeaf)}
                      transition={MORPH_TRANSITION}
                      style={{ borderRadius: 28 }}
                      className={`m3-press group w-full h-full ${tone.bg} ${tone.text} px-6 sm:px-7 py-5 text-left flex flex-col justify-between shadow-2xs hover:shadow-md cursor-pointer`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                              {sub.label}
                            </h3>
                            <span
                              className="rounded-full bg-white/75 px-2.5 py-0.5 font-mono text-xs font-extrabold"
                              title="6개 AI 서피스에서 대표 TOP 3가 실제로 추천된 비율 (mentions ÷ trials)"
                            >
                              {aiRate !== null ? `AI 추천 ${aiRate}%` : '불러오는 중'}
                            </span>
                            {sub.regionalLeaf && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-bold text-[#1B9F6C]">
                                <MapPin className="h-3 w-3" /> 동네 매장
                              </span>
                            )}
                          </div>
                          <p className={`mt-1 text-xs sm:text-sm font-medium ${tone.sub}`}>
                            {sub.sublabel}
                            {totalBrands !== null ? ` · 측정 브랜드 ${totalBrands.toLocaleString()}개` : ''}
                          </p>
                        </div>

                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/75 text-slate-800 group-hover:translate-x-1 transition-transform">
                          <ArrowRight className="h-4 w-4" />
                        </span>
                      </div>

                      {meta && meta.top3.length > 0 && (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          {meta.top3.map((t) => (
                            <span
                              key={t.name}
                              className="rounded-full bg-white/75 px-2.5 py-0.5 text-xs font-bold text-slate-800"
                            >
                              #{t.rank} {t.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </motion.button>
                  </motion.div>
                );
              })}
            </div>
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, x: 56, scale: 0.97 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 56, scale: 0.96, transition: { duration: 0.32, ease: EASE_ENTER } }}
            transition={{ duration: 0.48, ease: EASE_ENTER }}
            style={{ borderRadius: 28 }}
            className="bg-white p-6 shadow-xs space-y-4 min-h-[560px]"
          >
            <div>
              <h3 className="text-xl font-extrabold text-[#14161A]">
                전체 {manifest?.stats.total_ko_categories ?? 636}개 GenRank 카테고리 탐색
              </h3>
              <p className="mt-1 text-xs text-[#5D6470]">
                원하는 활동이나 브랜드명을 입력하면 0ms 즉시 검색됩니다.
              </p>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="예: 스터디, 카페, 와인, 호텔, 넷플릭스, 향수..."
                className="w-full rounded-full border-2 border-transparent bg-[#F2F3F7] py-3.5 pl-11 pr-4 text-sm text-[#14161A] placeholder:text-[#979DA8] focus:border-[#2E7CF6] focus:bg-white focus:outline-none transition"
              />
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2 max-h-[430px] overflow-y-auto pr-1">
              {searchResults.map((item) => (
                <div
                  key={item.k}
                  className="rounded-2xl bg-[#F2F3F7] p-4 flex flex-col justify-between hover:bg-[#E8EEF9] transition"
                >
                  <div>
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-sm font-bold text-[#14161A] truncate">{item.ko}</span>
                      {item.s === 1 && (
                        <span className="shrink-0 rounded-full bg-[#E2EDFF] px-2 py-0.5 text-[10px] font-bold text-[#2E7CF6]">
                          심층
                        </span>
                      )}
                    </div>
                    {item.l.length > 0 && (
                      <p className="mt-1 truncate text-[11px] text-[#5D6470]">
                        {item.l.map((b, i) => `#${i + 1} ${b}`).join(' · ')}
                      </p>
                    )}
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    {item.s === 1 ? (
                      <button
                        type="button"
                        onClick={() => onSelectCategory(item.k, item.ko)}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#2E7CF6] hover:underline cursor-pointer"
                      >
                        AI 분석 열기 <ArrowRight className="h-3 w-3" />
                      </button>
                    ) : (
                      <span className="text-[11px] text-[#979DA8]">질문 {item.q}개</span>
                    )}
                    <a
                      href={`https://www.genrank.com/ko-kr/c/${item.k}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-0.5 text-[11px] text-[#5D6470] hover:text-[#14161A]"
                    >
                      GenRank <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * STAGE: CATEGORY DRILLDOWN (Depth 2)
 * ========================================================================== */
interface CategoryDrilldownProps {
  categoryKey: string;
  categoryLabel: string;
  backLabel: string;
  shard: CategoryShard | null;
  loading: boolean;
  lens: AiLens;
  onLensChange: (lens: AiLens) => void;
  scopeMode: 'national' | 'regional';
  onScopeModeChange: (mode: 'national' | 'regional') => void;
  hasLocalSupport: boolean;
  regionShard: RegionShard | null;
  regionLoading: boolean;
  selectedRegionName: string;
  planUids: Set<string>;
  onAddPlan: (item: PlanItem) => void;
  onBack: () => void;
  onSelectBrand: (item: CategoryItem) => void;
  onSelectLocalPlace: (place: RegionalPlace) => void;
}

export function CategoryDrilldown({
  categoryKey,
  categoryLabel,
  backLabel,
  shard,
  loading,
  lens,
  onLensChange,
  scopeMode,
  onScopeModeChange,
  hasLocalSupport,
  regionShard,
  regionLoading,
  selectedRegionName,
  planUids,
  onAddPlan,
  onBack,
  onSelectBrand,
  onSelectLocalPlace,
}: CategoryDrilldownProps) {
  const localCat = hasLocalSupport ? regionShard?.categories[categoryKey] : undefined;

  const filteredBrands = useMemo(() => {
    if (!shard) return [];
    const list = [...shard.items];
    switch (lens) {
      case 'unanimous':
        return list
          .filter((x) => x.derived.mentioned_surfaces >= 4)
          .sort(
            (a, b) =>
              b.derived.consensus_pct - a.derived.consensus_pct ||
              Math.abs(a.derived.divergence) - Math.abs(b.derived.divergence) ||
              a.rank - b.rank
          );
      case 'naver':
        return list.sort((a, b) => b.derived.divergence - a.derived.divergence);
      case 'global':
        return list.sort((a, b) => a.derived.divergence - b.derived.divergence);
      case 'rising':
        return list
          .filter((x) => (x.derived.rank_delta ?? -99) > 0)
          .sort((a, b) => (b.derived.rank_delta ?? 0) - (a.derived.rank_delta ?? 0));
      default:
        return list;
    }
  }, [shard, lens]);

  const filteredPlaces = useMemo(() => {
    if (!localCat) return [];
    const list = [...localCat.places];
    if (lens === 'naver') return list.sort((a, b) => b.naver_models - a.naver_models || a.rank - b.rank);
    if (lens === 'global') return list.sort((a, b) => b.global_models - a.global_models || a.rank - b.rank);
    if (lens === 'unanimous') return list.sort((a, b) => b.model_count - a.model_count || a.rank - b.rank);
    return list;
  }, [localCat, lens]);

  const top3Sum = filteredBrands.slice(0, 3).reduce((s, x) => s + x.score, 0) || 1;

  return (
    <div className="grid gap-6 lg:grid-cols-12 items-start">
      {/* Left 5 cols: Shared-element morphed Category Control Card */}
      <motion.div
        layoutId={`subcat-card-${categoryKey}`}
        transition={MORPH_TRANSITION}
        variants={leftHeroVariants(`subcat-card-${categoryKey}`)}
        initial="initial"
        animate="animate"
        exit="exit"
        style={{ borderRadius: 36 }}
        className="lg:col-span-5 bg-gradient-to-br from-[#1A2346] via-[#233163] to-[#2B3E7D] text-white p-7 sm:p-8 shadow-xl shadow-slate-900/12 space-y-6 lg:min-h-[580px] flex flex-col justify-between lg:sticky lg:top-24"
      >
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onBack}
              className="m3-press inline-flex items-center gap-1.5 rounded-full bg-white/16 px-4 py-2 text-xs font-bold text-white hover:bg-white/25 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {backLabel}
            </button>
            <a
              href={`https://www.genrank.com/ko-kr/c/${categoryKey}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-full bg-white/14 px-3 py-1.5 text-[11px] font-semibold text-blue-100 hover:bg-white/24"
            >
              GenRank 순위 <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, delay: 0.12, ease: EASE_ENTER }}
          >
            <p className="text-xs font-semibold text-blue-200">
              GenRank {shard?.meta.week_start || '2026-12-27'} · 6개 AI 교차검증
            </p>
            <h2 className="mt-1.5 text-3xl sm:text-4xl font-black tracking-tight">
              {shard?.meta.name_ko || categoryLabel}
            </h2>
            {shard && (
              <p className="mt-1.5 text-xs font-medium text-blue-200/90">
                총 {shard.meta.total_brands.toLocaleString()}개 브랜드 측정 · 표준 질문 {shard.meta.questions}개
              </p>
            )}
          </motion.div>

          {hasLocalSupport && (
            <div className="flex rounded-full bg-black/25 p-1">
              <button
                type="button"
                onClick={() => onScopeModeChange('regional')}
                className={`flex-1 rounded-full py-2.5 text-xs font-bold transition cursor-pointer ${
                  scopeMode === 'regional' ? 'bg-white text-slate-900 shadow-xs' : 'text-blue-100 hover:text-white'
                }`}
              >
                📍 {selectedRegionName} 동네 매장
              </button>
              <button
                type="button"
                onClick={() => onScopeModeChange('national')}
                className={`flex-1 rounded-full py-2.5 text-xs font-bold transition cursor-pointer ${
                  scopeMode === 'national' ? 'bg-white text-slate-900 shadow-xs' : 'text-blue-100 hover:text-white'
                }`}
              >
                🇰🇷 전국 브랜드
              </button>
            </div>
          )}

          <div>
            <p className="mb-2 text-[11px] font-semibold text-blue-200/90">AI 추천 성향 렌즈</p>
            <div className="flex flex-wrap gap-1.5">
              {AI_LENS_OPTIONS.map((opt) => {
                const active = lens === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onLensChange(opt.id)}
                    className={`m3-press rounded-full px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                      active ? 'bg-white text-[#1A2346] shadow-xs' : 'bg-white/14 text-blue-100 hover:bg-white/22'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {shard && shard.surfaces.length > 0 && (
          <div className="rounded-3xl bg-white/[0.10] p-4 border border-white/10">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-white">교차 측정된 한국 {shard.surfaces.length}개 AI 서피스</span>
              <span className="text-[10px] text-blue-200">4주 집계</span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {shard.surfaces.map((s) => (
                <span
                  key={s.model_id}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    s.group === 'naver'
                      ? 'bg-emerald-400/20 text-emerald-100'
                      : 'bg-white/14 text-white'
                  }`}
                >
                  {s.name}
                </span>
              ))}
            </div>
          </div>
        )}
      </motion.div>

      {/* Right 7 cols: Ranked Cards */}
      <div className="lg:col-span-7 space-y-3">
        {(loading && !shard) || (scopeMode === 'regional' && regionLoading && !localCat) ? (
          <div className="space-y-3 animate-pulse">
            <div className="h-40 m3-card bg-white/80" />
            <div className="h-32 m3-card bg-white/80" />
            <div className="h-24 m3-card bg-white/80" />
          </div>
        ) : scopeMode === 'regional' && hasLocalSupport && localCat ? (
          <>
            <motion.p
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 40, transition: { duration: 0.25 } }}
              transition={{ duration: 0.36, ease: EASE_ENTER }}
              className="px-1 text-xs font-bold text-[#5D6470]"
            >
              실제 질문: “{localCat.question_text}” · 카드를 눌러 AI 원문 답변 & 출처 보기
            </motion.p>
            {filteredPlaces.map((p, idx) => {
              const uid = `reg:${regionShard?.region.slug}:${categoryKey}:${p.id}`;
              const added = planUids.has(uid);
              const badge = BADGE_META[p.badge];
              const isTop3 = idx < 3;
              const myMorphKey = `item-card-${p.id}`;
              const tone =
                idx === 0
                  ? 'bg-[#DDF5EA] hover:bg-[#CEEFDF] text-[#0E3F2C]'
                  : idx === 1
                  ? 'bg-[#E2EDFF] hover:bg-[#D5E5FF] text-[#122D5C]'
                  : idx === 2
                  ? 'bg-[#E7E8FC] hover:bg-[#DBDDFB] text-[#202364]'
                  : 'bg-white hover:bg-[#F7F8FC] text-[#14161A]';

              return (
                <motion.div
                  key={p.id}
                  variants={slideCardVariants(myMorphKey, idx, 'right')}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                >
                  <motion.div
                    layoutId={myMorphKey}
                    transition={MORPH_TRANSITION}
                    onClick={() => onSelectLocalPlace(p)}
                    style={{ borderRadius: 28 }}
                    className={`m3-press cursor-pointer shadow-2xs hover:shadow-md ${tone} ${
                      isTop3 ? 'p-6' : 'p-4'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-black/8 text-sm font-black">
                          {p.rank}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className={`truncate font-extrabold ${isTop3 ? 'text-xl' : 'text-base'}`}>
                              {p.name}
                            </h3>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge.bg} ${badge.text} ${badge.border}`}
                            >
                              {badge.shortLabel}
                            </span>
                          </div>
                          <p className="mt-1 text-xs opacity-75">
                            {p.model_count}/{p.total_models}개 AI 추천 (글로벌 {p.global_models} · 네이버 {p.naver_models})
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onAddPlan({
                            uid,
                            name: p.name,
                            categoryKey,
                            categoryLabel: shard?.meta.name_ko || categoryLabel,
                            scope: 'regional',
                            regionLabel: selectedRegionName,
                            rank: p.rank,
                            badge: p.badge,
                            metricSummary: `${selectedRegionName} · ${p.model_count}/${p.total_models}개 AI 추천`,
                            genrankUrl: `https://www.genrank.com/ko-kr/q/${localCat.question_slug}`,
                          });
                        }}
                        className={`m3-press shrink-0 inline-flex items-center gap-1 rounded-full px-4 py-2 text-xs font-bold cursor-pointer ${
                          added ? 'bg-[#14161A] text-white' : 'bg-white/85 text-[#14161A] hover:bg-white'
                        }`}
                      >
                        {added ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                        {added ? '담김' : '담기'}
                      </button>
                    </div>
                  </motion.div>
                </motion.div>
              );
            })}
          </>
        ) : (
          <>
            <motion.p
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 40, transition: { duration: 0.25 } }}
              transition={{ duration: 0.36, ease: EASE_ENTER }}
              className="px-1 text-xs font-bold text-[#5D6470]"
            >
              상위 3개는 점수 비중에 따라 높이가 다릅니다 · 눌러서 6개 AI 상세 근거 보기
            </motion.p>
            {filteredBrands.length === 0 ? (
              <div className="m3-card bg-white p-8 text-center text-sm text-[#5D6470]">
                해당 필터 조건에 맞는 항목이 없습니다.{' '}
                <button
                  type="button"
                  onClick={() => onLensChange('all')}
                  className="font-bold text-[#2E7CF6] underline cursor-pointer"
                >
                  전체 합의 보기
                </button>
              </div>
            ) : (
              filteredBrands.slice(0, 10).map((item, idx) => {
                const uid = `nat:${categoryKey}:${item.id}`;
                const added = planUids.has(uid);
                const badge = BADGE_META[item.derived.badge];
                const isTop3 = idx < 3;
                const topShare = Math.round((item.score / top3Sum) * 100);
                const delta = item.derived.rank_delta;
                const myMorphKey = `item-card-${item.id}`;

                const tone =
                  idx === 0
                    ? 'bg-[#E2EDFF] hover:bg-[#D5E5FF] text-[#122D5C]'
                    : idx === 1
                    ? 'bg-[#DDF5EA] hover:bg-[#CEEFDF] text-[#0E3F2C]'
                    : idx === 2
                    ? 'bg-[#FFF0DB] hover:bg-[#FDE6C6] text-[#4F260A]'
                    : 'bg-white hover:bg-[#F7F8FC] text-[#14161A]';

                return (
                  <motion.div
                    key={item.id}
                    variants={slideCardVariants(myMorphKey, idx, 'right')}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                  >
                    <motion.div
                      layoutId={myMorphKey}
                      transition={MORPH_TRANSITION}
                      onClick={() => onSelectBrand(item)}
                      style={{
                        borderRadius: 28,
                        ...(isTop3 ? { minHeight: `${Math.round(92 + topShare * 1.4)}px` } : {}),
                      }}
                      className={`m3-press cursor-pointer shadow-2xs hover:shadow-md flex flex-col justify-between ${tone} ${
                        isTop3 ? 'p-6' : 'p-4'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-black/8 text-sm font-black">
                            {item.rank}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className={`truncate font-extrabold ${isTop3 ? 'text-xl sm:text-2xl' : 'text-base'}`}>
                                {item.name}
                              </h3>
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge.bg} ${badge.text} ${badge.border}`}
                              >
                                {badge.shortLabel}
                              </span>
                              {delta !== null && delta > 0 && (
                                <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                                  ▲{delta}
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-xs opacity-75">
                              원점수 {item.score.toFixed(1)} · 글로벌 AI {item.derived.global_rate}% vs 네이버 AI{' '}
                              {item.derived.naver_rate}%
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onAddPlan({
                              uid,
                              name: item.name,
                              categoryKey,
                              categoryLabel: shard?.meta.name_ko || categoryLabel,
                              scope: 'national',
                              rank: item.rank,
                              badge: item.derived.badge,
                              metricSummary: `GenRank #${item.rank} · ${item.derived.mentioned_surfaces}/${item.derived.total_surfaces}개 AI`,
                              genrankUrl: `https://www.genrank.com/ko-kr/e/${encodeURIComponent(item.slug)}`,
                            });
                          }}
                          className={`m3-press shrink-0 inline-flex items-center gap-1 rounded-full px-4 py-2 text-xs font-bold cursor-pointer ${
                            added ? 'bg-[#14161A] text-white' : 'bg-white/85 text-[#14161A] hover:bg-white'
                          }`}
                        >
                          {added ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                          {added ? '담김' : '담기'}
                        </button>
                      </div>

                      {isTop3 && item.alternatives.length > 0 && (
                        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] opacity-85">
                          <span className="font-semibold">함께 언급된 대안:</span>
                          {item.alternatives.slice(0, 3).map((a) => (
                            <span key={a.id} className="rounded-full bg-white/70 px-2.5 py-0.5 font-semibold">
                              {a.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </motion.div>
                  </motion.div>
                );
              })
            )}
          </>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * STAGE: ITEM DETAIL DRILLDOWN (Depth 3+, supports infinite back-stack on alternatives!)
 * ========================================================================== */
interface ItemDetailDrilldownProps {
  shard: CategoryShard | null;
  selectedBrand: CategoryItem | null;
  selectedLocalPlace: RegionalPlace | null;
  regionShard: RegionShard | null;
  categoryKey: string;
  backLabel: string;
  planUids: Set<string>;
  onAddPlan: (item: PlanItem) => void;
  onBack: () => void;
  onJumpToBrand: (brand: CategoryItem) => void;
}

export function ItemDetailDrilldown({
  shard,
  selectedBrand,
  selectedLocalPlace,
  regionShard,
  categoryKey,
  backLabel,
  planUids,
  onAddPlan,
  onBack,
  onJumpToBrand,
}: ItemDetailDrilldownProps) {
  const [showEnRef, setShowEnRef] = useState(false);

  const isLocal = Boolean(selectedLocalPlace);
  const localCat = isLocal ? regionShard?.categories[categoryKey] : undefined;

  const itemId = selectedLocalPlace?.id || selectedBrand?.id || '';
  const itemSlug = selectedLocalPlace?.slug || selectedBrand?.slug || '';
  const itemName = selectedLocalPlace?.name || selectedBrand?.name || '';
  const itemRank = selectedLocalPlace?.rank || selectedBrand?.rank || 1;
  const itemBadge = selectedLocalPlace?.badge || selectedBrand?.derived.badge || 'standard';
  const badgeInfo = BADGE_META[itemBadge];

  const canonicalUrl = isLocal
    ? localCat?.question_slug
      ? `https://www.genrank.com/ko-kr/q/${localCat.question_slug}`
      : `https://www.genrank.com/ko-kr/c/${categoryKey}`
    : itemSlug
    ? `https://www.genrank.com/ko-kr/e/${encodeURIComponent(itemSlug)}`
    : `https://www.genrank.com/ko-kr/c/${categoryKey}`;

  const uid = isLocal
    ? `reg:${regionShard?.region.slug}:${categoryKey}:${itemId}`
    : `nat:${categoryKey}:${itemId}`;
  const added = planUids.has(uid);

  const handleToggleAdd = () => {
    onAddPlan({
      uid,
      name: itemName,
      categoryKey,
      categoryLabel: shard?.meta.name_ko || categoryKey,
      scope: isLocal ? 'regional' : 'national',
      regionLabel: isLocal ? regionShard?.region.name_ko : undefined,
      rank: itemRank,
      badge: itemBadge,
      metricSummary: isLocal
        ? `${regionShard?.region.name_ko} · ${selectedLocalPlace?.model_count}/${selectedLocalPlace?.total_models}개 AI 추천`
        : `GenRank #${itemRank} · ${selectedBrand?.derived.mentioned_surfaces}/${selectedBrand?.derived.total_surfaces}개 AI`,
      genrankUrl: canonicalUrl,
    });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12 items-start">
      {/* Left 5 cols: Shared-element morphed Item Hero Card */}
      <motion.div
        layoutId={`item-card-${itemId}`}
        transition={MORPH_TRANSITION}
        variants={leftHeroVariants(`item-card-${itemId}`)}
        initial="initial"
        animate="animate"
        exit="exit"
        style={{ borderRadius: 36 }}
        className="lg:col-span-5 bg-gradient-to-br from-[#19234A] via-[#253369] to-[#2F4285] text-white p-7 sm:p-9 shadow-xl shadow-slate-900/12 space-y-6 lg:min-h-[580px] flex flex-col justify-between lg:sticky lg:top-24"
      >
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onBack}
              className="m3-press inline-flex items-center gap-1.5 rounded-full bg-white/16 px-4 py-2 text-xs font-bold text-white hover:bg-white/25 cursor-pointer max-w-[200px]"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{backLabel}</span>
            </button>
            <span
              className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badgeInfo.bg} ${badgeInfo.text} ${badgeInfo.border}`}
            >
              {badgeInfo.label}
            </span>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, delay: 0.12, ease: EASE_ENTER }}
          >
            <p className="text-xs font-semibold text-blue-200">
              {isLocal ? `📍 ${regionShard?.region.name_ko} 로컬 추천` : `🇰🇷 ${shard?.meta.name_ko}`} · GenRank #{itemRank}
            </p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-black tracking-tight leading-tight">
              {itemName}
            </h2>

            {selectedBrand && (
              <div className="mt-4 flex flex-wrap gap-2 text-xs">
                <span className="rounded-full bg-white/15 px-3 py-1 font-bold">
                  원점수 {selectedBrand.score.toFixed(1)}
                </span>
                <span className="rounded-full bg-white/15 px-3 py-1 font-bold">
                  {selectedBrand.derived.mentioned_surfaces}/{selectedBrand.derived.total_surfaces}개 AI 서피스 언급
                </span>
                {selectedBrand.derived.rank_delta !== null && selectedBrand.derived.rank_delta !== 0 && (
                  <span className="rounded-full bg-rose-500/90 px-3 py-1 font-bold">
                    전주 대비{' '}
                    {selectedBrand.derived.rank_delta > 0
                      ? `▲${selectedBrand.derived.rank_delta}`
                      : `▼${Math.abs(selectedBrand.derived.rank_delta)}`}
                  </span>
                )}
              </div>
            )}

            {selectedLocalPlace && (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {selectedLocalPlace.models.map((m) => (
                  <span key={m} className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold">
                    {m}
                  </span>
                ))}
              </div>
            )}
          </motion.div>
        </div>

        <div className="flex flex-col gap-2.5 pt-2">
          <button
            type="button"
            onClick={handleToggleAdd}
            className={`m3-press w-full inline-flex items-center justify-center gap-2 rounded-full py-3.5 text-sm font-extrabold cursor-pointer ${
              added ? 'bg-emerald-400 text-slate-950' : 'bg-white text-[#19234A] hover:bg-blue-50'
            }`}
          >
            {added ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {added ? '오늘의 플랜에 담겼어요' : '오늘의 플랜 카드에 담기'}
          </button>

          <a
            href={canonicalUrl}
            target="_blank"
            rel="noreferrer"
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-white/12 py-2.5 text-xs font-semibold text-blue-100 hover:bg-white/22 transition"
          >
            GenRank.com 원본 페이지 확인 <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </motion.div>

      {/* Right 7 cols: Deep AI Evidence Cards */}
      <div className="lg:col-span-7 space-y-4">
        {selectedBrand && shard && (
          <>
            <motion.div
              variants={slideCardVariants('detail-matrix', 0, 'right')}
              initial="initial"
              animate="animate"
              exit="exit"
              className="m3-card bg-white p-6 shadow-2xs space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-[#14161A]">
                  6개 AI 서피스별 4주 언급률 (글로벌 vs 네이버)
                </h3>
                <span className="text-xs font-mono text-[#979DA8]">
                  총 {selectedBrand.total_mentions}/{selectedBrand.total_trials}회
                </span>
              </div>

              <div className="rounded-2xl bg-[#F2F3F7] p-4">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-[#2E7CF6]">글로벌 AI 평균 {selectedBrand.derived.global_rate}%</span>
                  <span className="text-[#1B9F6C]">네이버 AI 평균 {selectedBrand.derived.naver_rate}%</span>
                </div>
                <div className="mt-2 flex h-3 overflow-hidden rounded-full bg-white">
                  {selectedBrand.derived.global_rate + selectedBrand.derived.naver_rate > 0 && (
                    <>
                      <div
                        className="bg-[#2E7CF6]"
                        style={{
                          width: `${
                            (selectedBrand.derived.global_rate /
                              (selectedBrand.derived.global_rate + selectedBrand.derived.naver_rate)) *
                            100
                          }%`,
                        }}
                      />
                      <div
                        className="bg-[#1B9F6C]"
                        style={{
                          width: `${
                            (selectedBrand.derived.naver_rate /
                              (selectedBrand.derived.global_rate + selectedBrand.derived.naver_rate)) *
                            100
                          }%`,
                        }}
                      />
                    </>
                  )}
                </div>
              </div>

              <div className="space-y-2.5">
                {selectedBrand.cells.map((cell) => {
                  const sInfo = shard.surfaces.find((s) => s.model_id === cell.model_id);
                  const isNaver = sInfo?.group === 'naver';
                  return (
                    <div key={cell.model_id} className="flex items-center gap-3 text-xs">
                      <span className="w-36 truncate font-semibold text-[#5D6470]">
                        {sInfo?.name || cell.model_id}
                      </span>
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#F2F3F7]">
                        <div
                          className={`h-full rounded-full ${isNaver ? 'bg-[#1B9F6C]' : 'bg-[#2E7CF6]'}`}
                          style={{ width: `${Math.min(100, cell.rate)}%` }}
                        />
                      </div>
                      <span className="w-20 text-right font-mono text-[#5D6470]">
                        {cell.mentions}/{cell.trials} ({cell.rate}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            </motion.div>

            {/* Co-mention Alternatives — pushes onto NavHistory stack so Back works cleanly! */}
            {selectedBrand.alternatives.length > 0 && (
              <motion.div
                variants={slideCardVariants('detail-alts', 1, 'right')}
                initial="initial"
                animate="animate"
                exit="exit"
                className="m3-card bg-[#E7E8FC] p-6 space-y-3"
              >
                <div className="flex items-center justify-between gap-2 text-[#202364]">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4" />
                    <h3 className="text-sm font-extrabold">이 선택지를 추천한 AI가 함께 언급한 대안</h3>
                  </div>
                  <span className="text-[11px] font-semibold opacity-75">눌러서 비교 · 뒤로가기 가능</span>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {selectedBrand.alternatives.map((alt) => {
                    const targetBrand = shard.items.find((x) => x.id === alt.id);
                    return (
                      <motion.button
                        key={alt.id}
                        layoutId={targetBrand ? `item-card-${targetBrand.id}` : undefined}
                        transition={MORPH_TRANSITION}
                        type="button"
                        disabled={!targetBrand}
                        onClick={() => targetBrand && onJumpToBrand(targetBrand)}
                        style={{ borderRadius: 20 }}
                        className={`m3-press bg-white p-4 text-left flex items-center justify-between ${
                          targetBrand ? 'hover:shadow-sm cursor-pointer' : 'opacity-65'
                        }`}
                      >
                        <div>
                          <p className="text-sm font-bold text-[#14161A]">
                            #{alt.rank} {alt.name}
                          </p>
                          <p className="text-[11px] text-[#5D6470]">
                            {alt.co_surfaces}개 AI에서 {alt.co_answers}회 공동 언급
                          </p>
                        </div>
                        {targetBrand && <ArrowRight className="h-4 w-4 text-[#5860DC]" />}
                      </motion.button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            <motion.div
              variants={slideCardVariants('detail-cross', 2, 'right')}
              initial="initial"
              animate="animate"
              exit="exit"
              className="m3-card bg-white p-5 shadow-2xs space-y-3"
            >
              {shard.top_domains.length > 0 && (
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#14161A]">
                    <Link2 className="h-3.5 w-3.5 text-[#5D6470]" />
                    AI 주요 인용 출처 도메인
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {shard.top_domains.slice(0, 8).map((d) => (
                      <span
                        key={d.domain}
                        className="rounded-full bg-[#F2F3F7] px-3 py-1 text-[11px] font-medium text-[#5D6470]"
                      >
                        {d.domain}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {shard.en && (
                <div className={shard.top_domains.length > 0 ? 'border-t border-slate-100 pt-3' : ''}>
                  <button
                    type="button"
                    onClick={() => setShowEnRef((v) => !v)}
                    className="flex w-full items-center justify-between text-xs font-bold text-[#5D6470] cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Globe className="h-3.5 w-3.5 text-[#979DA8]" />
                      해외 참고: 북미(en) GenRank TOP 5 보기
                    </span>
                    {showEnRef ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  </button>
                  {showEnRef && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      {shard.en.items.map((e) => (
                        <span
                          key={e.slug}
                          className="rounded-full bg-[#F2F3F7] px-2.5 py-1 text-xs font-semibold text-[#14161A]"
                        >
                          #{e.rank} {e.name}
                        </span>
                      ))}
                      <a
                        href={`https://www.genrank.com/en-us/c/${categoryKey}`}
                        target="_blank"
                        rel="noreferrer"
                        className="ml-1 inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#2E7CF6] hover:underline"
                      >
                        GenRank EN 원본 <ArrowUpRight className="h-3 w-3" />
                      </a>
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          </>
        )}

        {isLocal && localCat && (
          <motion.div
            variants={slideCardVariants('detail-local-snippets', 0, 'right')}
            initial="initial"
            animate="animate"
            exit="exit"
            className="space-y-3"
          >
            <div className="flex items-center gap-2 px-1">
              <MessageSquareQuote className="h-4 w-4 text-[#2E7CF6]" />
              <h3 className="text-sm font-extrabold text-[#14161A]">
                “{localCat.question_text}” — 6개 AI 실제 원문 답변 & 인용 출처
              </h3>
            </div>
            {localCat.snippets.map((sn) => {
              const mentionsThis = sn.top_entities.some((e) => e.name === itemName);
              return (
                <div
                  key={sn.model_id}
                  className={`m3-card p-5 shadow-2xs transition ${
                    mentionsThis ? 'bg-[#E2EDFF]' : 'bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-3 py-0.5 text-xs font-bold ${
                        sn.group === 'naver'
                          ? 'bg-[#DDF5EA] text-[#1B9F6C]'
                          : 'bg-[#E7E8FC] text-[#5860DC]'
                      }`}
                    >
                      {sn.model_name}
                    </span>
                    {mentionsThis && (
                      <span className="rounded-full bg-[#2E7CF6] px-2.5 py-0.5 text-[10px] font-bold text-white">
                        이 매장 추천함
                      </span>
                    )}
                  </div>
                  <p className="mt-2.5 whitespace-pre-line text-xs leading-relaxed text-[#14161A]/85">
                    {sn.excerpt}
                  </p>
                  {sn.citations.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {sn.citations.map((c, idx) => (
                        <a
                          key={idx}
                          href={c.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex max-w-[220px] items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-[#5D6470] hover:text-[#2E7CF6] shadow-2xs"
                        >
                          <span className="truncate">{c.domain}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </motion.div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * STAGE: GLOBAL 636-CATEGORY SEARCH (Accessible from Header Search Pill)
 * ========================================================================== */
interface SearchAllStageProps {
  manifest: ManifestData | null;
  backLabel: string;
  onBack: () => void;
  onSelectCategory: (categoryKey: string, label: string, regionalLeaf?: string) => void;
}

const SEARCH_QUICK_TAGS = ['스터디', '카페', '와인', '헬스', '영화', '호텔', '스파', '꽃집', '게임', '도서'];

export function SearchAllStage({ manifest, backLabel, onBack, onSelectCategory }: SearchAllStageProps) {
  const [query, setQuery] = useState('');
  const [onlyDetailed, setOnlyDetailed] = useState(false);

  const results = useMemo(() => {
    if (!manifest) return [];
    const q = query.trim().toLowerCase();
    return manifest.search_index
      .filter((item) => {
        if (onlyDetailed && item.s !== 1) return false;
        if (!q) return true;
        return (
          item.ko.toLowerCase().includes(q) ||
          item.en.toLowerCase().includes(q) ||
          item.k.toLowerCase().includes(q) ||
          item.l.some((b) => b.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => b.s - a.s || b.q + b.rq - (a.q + a.rq))
      .slice(0, 60);
  }, [manifest, query, onlyDetailed]);

  return (
    <motion.div
      variants={slideCardVariants('global-search-stage', 0, 'right')}
      initial="initial"
      animate="animate"
      exit="exit"
      className="space-y-4"
    >
      <div className="m3-card bg-white p-6 sm:p-7 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <button
              type="button"
              onClick={onBack}
              className="m3-press mb-3 inline-flex items-center gap-1.5 rounded-full bg-[#F2F3F7] px-3.5 py-1.5 text-xs font-bold text-[#14161A] hover:bg-[#E2EDFF] hover:text-[#2E7CF6] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {backLabel}
            </button>
            <h2 className="text-2xl font-black tracking-tight text-[#14161A]">
              GenRank 한국 전체 {manifest?.stats.total_ko_categories ?? 636}개 카테고리 검색
            </h2>
            <p className="mt-1 text-xs text-[#5D6470]">
              경량 인덱스(manifest.json)에서 0ms 즉시 검색됩니다. 핵심 18개는 6개 AI 교차검증으로 바로 이어집니다.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 rounded-full bg-[#F2F3F7] px-4 py-2 text-xs font-bold text-[#14161A] cursor-pointer">
            <input
              type="checkbox"
              checked={onlyDetailed}
              onChange={(e) => setOnlyDetailed(e.target.checked)}
              className="rounded accent-[#2E7CF6]"
            />
            6개 AI 심층 분석(18개)만
          </label>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#979DA8]" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="카테고리나 브랜드명 검색 (예: 스터디카페, 넷플릭스, 와인, 헬스장...)"
            className="w-full rounded-full border-2 border-transparent bg-[#F2F3F7] py-3.5 pl-11 pr-4 text-sm text-[#14161A] placeholder:text-[#979DA8] focus:border-[#2E7CF6] focus:bg-white focus:outline-none transition"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {SEARCH_QUICK_TAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setQuery(tag)}
              className="m3-press rounded-full bg-[#F2F3F7] px-3 py-1 text-xs font-semibold text-[#5D6470] hover:bg-[#E2EDFF] hover:text-[#2E7CF6] cursor-pointer"
            >
              #{tag}
            </button>
          ))}
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="ml-1 text-xs font-bold text-rose-600 hover:underline cursor-pointer"
            >
              초기화
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {results.map((item) => (
          <div
            key={item.k}
            className="m3-card bg-white p-5 shadow-2xs hover:shadow-md transition flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-base font-extrabold text-[#14161A]">{item.ko}</h3>
                {item.s === 1 && (
                  <span className="shrink-0 rounded-full bg-[#E2EDFF] px-2.5 py-0.5 text-[10px] font-bold text-[#2E7CF6]">
                    심층 분석
                  </span>
                )}
              </div>
              <p className="mt-1 text-[11px] text-[#5D6470]">
                전국 질문 {item.q}개 {item.rq > 0 ? `· 지역 질문 ${item.rq}개` : ''}
              </p>
              {item.l.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1">
                  {item.l.map((b, i) => (
                    <span
                      key={`${item.k}-${i}`}
                      className="rounded-full bg-[#F2F3F7] px-2.5 py-0.5 text-[11px] font-semibold text-[#14161A]"
                    >
                      #{i + 1} {b}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
              {item.s === 1 ? (
                <button
                  type="button"
                  onClick={() => onSelectCategory(item.k, item.ko, item.rq > 0 ? item.k : undefined)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#2E7CF6] hover:underline cursor-pointer"
                >
                  6개 AI 비교 열기 <ArrowRight className="h-3.5 w-3.5" />
                </button>
              ) : (
                <span className="text-[11px] text-[#979DA8]">TOP 3 미리보기</span>
              )}
              <a
                href={`https://www.genrank.com/ko-kr/c/${item.k}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#5D6470] hover:text-[#14161A]"
              >
                GenRank <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
}

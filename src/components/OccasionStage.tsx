import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ExternalLink, MapPin, RefreshCw, Sparkles, Wand2 } from 'lucide-react';
import type { AiLens, BadgeType, CategoryShard, ManifestFeaturedRegion, PlanItem, RegionShard } from '../types/genrank';
import { OCCASION_PRESETS } from '../data/presets';
import { loadCategoryShard } from '../lib/dataLoader';
import { BADGE_META } from '../lib/planCard';
import { EASE_ENTER, leftHeroVariants, MORPH_TRANSITION, slideCardVariants } from '../lib/motion';

interface OccasionStageProps {
  initialOccasionId?: string;
  backLabel: string;
  regions: ManifestFeaturedRegion[];
  selectedRegionSlug: string;
  onSelectRegion: (slug: string) => void;
  regionShard: RegionShard | null;
  onBack: () => void;
  onApplyCourseToPlan: (title: string, items: PlanItem[]) => void;
}

type SlotCandidate = {
  uid: string;
  name: string;
  rank: number;
  badge: BadgeType;
  metricSummary: string;
  scope: 'national' | 'regional';
  regionLabel?: string;
  genrankUrl: string;
};

const LENS_BUTTONS: Array<{ id: AiLens; label: string }> = [
  { id: 'all', label: '종합 AI 합의' },
  { id: 'global', label: '글로벌 AI' },
  { id: 'naver', label: '네이버 AI' },
  { id: 'rising', label: '급상승 ↑' },
];

export function OccasionStage({
  initialOccasionId,
  backLabel,
  regions,
  selectedRegionSlug,
  onSelectRegion,
  regionShard,
  onBack,
  onApplyCourseToPlan,
}: OccasionStageProps) {
  const [occasionId, setOccasionId] = useState(initialOccasionId || OCCASION_PRESETS[0].id);
  const [lens, setLens] = useState<AiLens>('all');
  const [preferLocal, setPreferLocal] = useState(true);
  const [slotOffsets, setSlotOffsets] = useState<Record<number, number>>({});
  const [catShards, setCatShards] = useState<Record<string, CategoryShard>>({});
  const [loading, setLoading] = useState(false);

  const occasion = useMemo(
    () => OCCASION_PRESETS.find((o) => o.id === occasionId) || OCCASION_PRESETS[0],
    [occasionId]
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setSlotOffsets({});
    const keys = [...new Set(occasion.slots.map((s) => s.categoryKey))];
    Promise.all(keys.map(async (k) => [k, await loadCategoryShard(k)] as const))
      .then((entries) => {
        if (cancelled) return;
        setCatShards((prev) => {
          const next = { ...prev };
          for (const [k, s] of entries) next[k] = s;
          return next;
        });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [occasion]);

  const resolvedSlots = useMemo(() => {
    return occasion.slots.map((slot, idx) => {
      const candidates: SlotCandidate[] = [];
      const regCat = slot.regionalLeaf ? regionShard?.categories[slot.regionalLeaf] : undefined;

      if (preferLocal && regCat && regCat.places.length > 0 && regionShard) {
        const sortedPlaces = [...regCat.places];
        if (lens === 'naver') sortedPlaces.sort((a, b) => b.naver_models - a.naver_models || a.rank - b.rank);
        else if (lens === 'global') sortedPlaces.sort((a, b) => b.global_models - a.global_models || a.rank - b.rank);

        for (const p of sortedPlaces.slice(0, 6)) {
          candidates.push({
            uid: `occ-reg:${regionShard.region.slug}:${slot.categoryKey}:${p.id}`,
            name: p.name,
            rank: p.rank,
            badge: p.badge,
            metricSummary: `${regionShard.region.name_ko} · ${p.model_count}/${p.total_models}개 AI 추천`,
            scope: 'regional',
            regionLabel: regionShard.region.name_ko,
            genrankUrl: `https://www.genrank.com/ko-kr/q/${regCat.question_slug}`,
          });
        }
      }

      const shard = catShards[slot.categoryKey];
      if (candidates.length === 0 && shard) {
        const sorted = [...shard.items];
        if (lens === 'naver') sorted.sort((a, b) => b.derived.divergence - a.derived.divergence);
        else if (lens === 'global') sorted.sort((a, b) => a.derived.divergence - b.derived.divergence);
        else if (lens === 'rising') sorted.sort((a, b) => (b.derived.rank_delta ?? -99) - (a.derived.rank_delta ?? -99));

        for (const item of sorted.slice(0, 6)) {
          candidates.push({
            uid: `occ-nat:${slot.categoryKey}:${item.id}`,
            name: item.name,
            rank: item.rank,
            badge: item.derived.badge,
            metricSummary: `전국 GenRank #${item.rank} · ${item.derived.mentioned_surfaces}/${item.derived.total_surfaces}개 AI`,
            scope: 'national',
            genrankUrl: `https://www.genrank.com/ko-kr/e/${encodeURIComponent(item.slug)}`,
          });
        }
      }

      const offset = slotOffsets[idx] || 0;
      const picked = candidates.length > 0 ? candidates[offset % candidates.length] : null;
      return { slot, picked, candidateCount: candidates.length, idx };
    });
  }, [occasion, regionShard, catShards, lens, preferLocal, slotOffsets]);

  const handleApplyAll = () => {
    const planItems: PlanItem[] = resolvedSlots
      .filter((s) => s.picked !== null)
      .map(({ slot, picked }) => ({
        uid: picked!.uid,
        name: picked!.name,
        categoryKey: slot.categoryKey,
        categoryLabel: slot.title,
        timeSlot: slot.time,
        scope: picked!.scope,
        regionLabel: picked!.regionLabel,
        rank: picked!.rank,
        badge: picked!.badge,
        metricSummary: picked!.metricSummary,
        genrankUrl: picked!.genrankUrl,
      }));
    const regName = regionShard?.region.name_ko || '전국';
    onApplyCourseToPlan(`${regName} ${occasion.name}`, planItems);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12 items-start">
      {/* Left 5 cols: Shared-element morphed Occasion Card */}
      <motion.div
        layoutId="occasion-trigger-card"
        transition={MORPH_TRANSITION}
        variants={leftHeroVariants('occasion-trigger-card')}
        initial="initial"
        animate="animate"
        exit="exit"
        style={{ borderRadius: 36 }}
        className="lg:col-span-5 bg-gradient-to-br from-[#4C1D42] via-[#682757] to-[#82336B] text-white p-7 sm:p-8 shadow-xl shadow-rose-950/15 space-y-5 lg:min-h-[580px] flex flex-col justify-between lg:sticky lg:top-24"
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
            <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold text-rose-100">
              기념일 · 특별한 날
            </span>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, delay: 0.12, ease: EASE_ENTER }}
          >
            <span className="text-3xl">{occasion.emoji}</span>
            <h2 className="mt-2 text-3xl font-black tracking-tight">{occasion.name}</h2>
            <p className="mt-1.5 text-xs sm:text-sm text-rose-100/90 leading-relaxed">
              {occasion.tagline}
            </p>
          </motion.div>

          <div className="flex flex-wrap gap-1.5">
            {OCCASION_PRESETS.map((o) => {
              const active = o.id === occasionId;
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => setOccasionId(o.id)}
                  className={`m3-press rounded-full px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                    active ? 'bg-white text-rose-950 shadow-xs' : 'bg-white/14 text-rose-100 hover:bg-white/22'
                  }`}
                >
                  {o.emoji} {o.name.split(' ')[0]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-3xl bg-black/22 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-100">
                <MapPin className="h-3.5 w-3.5" /> 코스 지역
              </span>
              <select
                value={selectedRegionSlug}
                onChange={(e) => {
                  onSelectRegion(e.target.value);
                  setSlotOffsets({});
                }}
                className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white focus:outline-none cursor-pointer"
              >
                {regions.map((r) => (
                  <option key={r.slug} value={r.slug} className="text-slate-900">
                    {r.name_ko}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-center justify-between text-xs text-rose-100 cursor-pointer">
              <span>동네 실제 매장 우선 추천</span>
              <input
                type="checkbox"
                checked={preferLocal}
                onChange={(e) => {
                  setPreferLocal(e.target.checked);
                  setSlotOffsets({});
                }}
                className="h-4 w-4 rounded accent-rose-300"
              />
            </label>
          </div>

          <div>
            <p className="mb-2 text-[11px] font-semibold text-rose-200">AI 성향 렌즈</p>
            <div className="flex flex-wrap gap-1.5">
              {LENS_BUTTONS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    setLens(b.id);
                    setSlotOffsets({});
                  }}
                  className={`m3-press rounded-full px-3 py-1.5 text-xs font-bold cursor-pointer ${
                    lens === b.id ? 'bg-white text-rose-950' : 'bg-white/14 text-rose-100 hover:bg-white/22'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </motion.div>

      {/* Right 7 cols: Staggered Expressive Timeline Cards */}
      <div className="lg:col-span-7 space-y-3.5">
        {resolvedSlots.map(({ slot, picked, candidateCount, idx }) => {
          const badge = picked ? BADGE_META[picked.badge] : BADGE_META.standard;
          const cardBg =
            idx === 0
              ? 'bg-[#FFE4F0]'
              : idx === 1
              ? 'bg-[#E7E8FC]'
              : idx === 2
              ? 'bg-[#FFF0DB]'
              : 'bg-[#E2EDFF]';

          return (
            <motion.div
              key={`${occasion.id}-${slot.time}`}
              variants={slideCardVariants(`occ-slot-${idx}`, idx, 'right')}
              initial="initial"
              animate="animate"
              exit="exit"
              className={`m3-card ${cardBg} p-6 shadow-2xs`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-white/85 px-3 py-0.5 font-mono text-xs font-black text-[#14161A]">
                      {slot.time}
                    </span>
                    <span className="text-xs font-bold text-[#14161A]">{slot.title}</span>
                    <span className="text-xs text-[#5D6470]">· {slot.subtitle}</span>
                  </div>

                  {loading && !picked ? (
                    <div className="mt-3 h-7 w-44 animate-pulse rounded-full bg-white/60" />
                  ) : picked ? (
                    <div className="mt-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-xl font-black text-[#14161A]">{picked.name}</h3>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${badge.bg} ${badge.text} ${badge.border}`}
                        >
                          {badge.shortLabel}
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-medium text-[#5D6470]">{picked.metricSummary}</p>
                    </div>
                  ) : null}
                </div>

                {picked && (
                  <div className="flex items-center gap-1.5">
                    {candidateCount > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setSlotOffsets((prev) => ({ ...prev, [idx]: (prev[idx] || 0) + 1 }))
                        }
                        className="m3-press inline-flex items-center gap-1 rounded-full bg-white/85 px-3.5 py-2 text-xs font-bold text-[#14161A] hover:bg-white cursor-pointer"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        다른 픽 ({((slotOffsets[idx] || 0) % candidateCount) + 1}/{candidateCount})
                      </button>
                    )}
                    <a
                      href={picked.genrankUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-full bg-white/80 p-2 text-[#5D6470] hover:bg-white hover:text-[#2E7CF6]"
                      title="GenRank 원본"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}

        <motion.button
          type="button"
          onClick={handleApplyAll}
          variants={slideCardVariants('occ-cta', 4, 'right')}
          initial="initial"
          animate="animate"
          exit="exit"
          className="m3-press m3-card w-full bg-[#17181C] hover:bg-[#23252C] text-white p-5 flex items-center justify-between shadow-lg cursor-pointer"
        >
          <div className="flex items-center gap-3 text-left">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-rose-500/25 text-rose-300">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-extrabold">{occasion.name} 4단계 플랜 카드 완성하기</p>
              <p className="text-xs text-slate-300">PNG 이미지 저장 & 공유 링크 복사가 바로 가능합니다</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-black text-[#14161A]">
            <Wand2 className="h-3.5 w-3.5" /> 카드 만들기
          </span>
        </motion.button>
      </div>
    </div>
  );
}

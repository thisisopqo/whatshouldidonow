import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { ArrowRight, Cake, ChevronRight, MapPin, Search, Sparkles, Wand2 } from 'lucide-react';
import type {
  AiLens,
  CategoryItem,
  CategoryShard,
  ManifestData,
  PlanItem,
  RegionalPlace,
  RegionShard,
} from './types/genrank';
import { loadCategoryShard, loadManifest, loadRegionShard } from './lib/dataLoader';
import {
  detectSpecialDay,
  getTimeBlockForHour,
  type ActivityGroup,
} from './data/presets';
import { decodePlanFromHash } from './lib/planCard';
import { getKstParts } from './lib/time';
import {
  EASE_ENTER,
  leftHeroVariants,
  MORPH_TRANSITION,
  slideCardVariants,
  type ExitMeta,
} from './lib/motion';
import { GalaxyClockWidget } from './components/GalaxyClockWidget';
import {
  ActivityDrilldown,
  CategoryDrilldown,
  ItemDetailDrilldown,
  SearchAllStage,
} from './components/StageDrilldown';
import { OccasionStage } from './components/OccasionStage';
import { PlanCardModal } from './components/PlanCardModal';
import { TransparencyFooter } from './components/TransparencyFooter';

type NavEntry =
  | { id: string; type: 'intro'; label: string }
  | { id: string; type: 'overview'; label: string }
  | { id: string; type: 'activity'; activityId: string; label: string }
  | { id: string; type: 'category'; categoryKey: string; label: string; scopeMode: 'national' | 'regional' }
  | { id: string; type: 'detail'; categoryKey: string; scope: 'national' | 'regional'; itemId: string; itemName: string; label: string }
  | { id: string; type: 'occasion'; initialOccasionId?: string; label: string }
  | { id: string; type: 'search'; label: string };

const RAIL_COLORS = ['#5860DC', '#1B9F6C', '#E08414', '#979DA8'];

export default function App() {
  const [nowTick, setNowTick] = useState<Date>(() => new Date());
  const kstNow = useMemo(() => getKstParts(nowTick), [nowTick]);
  const specialDay = useMemo(() => detectSpecialDay(nowTick), [nowTick]);

  // Keep time block and special day accurate across hour/midnight boundaries (KST)
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const [navStack, setNavStack] = useState<NavEntry[]>([
    { id: 'intro', type: 'intro', label: '지금 이 시간' },
  ]);
  const [exitMeta, setExitMeta] = useState<ExitMeta>({ morphKey: null, direction: 'forward' });

  const [simulatedHour, setSimulatedHour] = useState<number | null>(null);
  const [isWeekend, setIsWeekend] = useState<boolean>(() => {
    const d = getKstParts().weekdayIndex;
    return d === 0 || d === 6;
  });

  const activeHour = simulatedHour !== null ? simulatedHour : kstNow.hour;
  const timeBlock = useMemo(() => getTimeBlockForHour(activeHour), [activeHour]);

  const [manifest, setManifest] = useState<ManifestData | null>(null);
  const [manifestErr, setManifestErr] = useState<string | null>(null);

  const [lens, setLens] = useState<AiLens>('all');
  const [catCache, setCatCache] = useState<Record<string, CategoryShard>>({});
  const [catLoading, setCatLoading] = useState(false);

  const [selectedRegionSlug, setSelectedRegionSlug] = useState<string>('seoul-gangnam');
  const [regionShard, setRegionShard] = useState<RegionShard | null>(null);
  const [regionLoading, setRegionLoading] = useState(false);

  const [planTitle, setPlanTitle] = useState<string>('오늘의 AI 교차검증 플랜');
  const [planItems, setPlanItems] = useState<PlanItem[]>([]);
  const [planModalOpen, setPlanModalOpen] = useState(false);

  const current = navStack[navStack.length - 1];
  const previous = navStack.length > 1 ? navStack[navStack.length - 2] : null;
  const backLabel = previous ? `${previous.label}` : '지금 이 시간';

  // Auto-transition from Intro Clock -> Overview Split
  useEffect(() => {
    if (current.type !== 'intro') return;
    const timer = window.setTimeout(() => {
      setExitMeta({ morphKey: 'galaxy-clock-shell', direction: 'forward' });
      setNavStack([{ id: 'overview', type: 'overview', label: '지금 이 시간' }]);
    }, 1450);
    return () => window.clearTimeout(timer);
  }, [current.type]);

  // Load manifest on boot + check shared plan URL hash
  useEffect(() => {
    loadManifest()
      .then((m) => {
        setManifest(m);
        if (m.featured_regions.length > 0 && !m.featured_regions.some((r) => r.slug === 'seoul-gangnam')) {
          setSelectedRegionSlug(m.featured_regions[0].slug);
        }
      })
      .catch((err) => setManifestErr(err instanceof Error ? err.message : String(err)));

    const shared = decodePlanFromHash(window.location.hash);
    if (shared && shared.items.length > 0) {
      setPlanTitle(shared.title);
      setPlanItems(shared.items);
      setNavStack([{ id: 'overview', type: 'overview', label: '지금 이 시간' }]);
      setPlanModalOpen(true);
    }
  }, []);

  // Background prefetch sub-categories of active time block & selected region (0ms drilldown!)
  useEffect(() => {
    if (!manifest || current.type === 'intro') return;
    const keysToWarm = new Set<string>();
    for (const act of timeBlock.activities) {
      for (const sub of act.subCategories) keysToWarm.add(sub.categoryKey);
    }
    for (const k of keysToWarm) {
      void loadCategoryShard(k)
        .then((sh) => setCatCache((prev) => (prev[k] ? prev : { ...prev, [k]: sh })))
        .catch(() => undefined);
    }
  }, [manifest, current.type, timeBlock]);

  // Load region shard whenever selectedRegionSlug changes
  useEffect(() => {
    if (!manifest || !selectedRegionSlug) return;
    let cancelled = false;
    setRegionLoading(true);
    loadRegionShard(selectedRegionSlug)
      .then((sh) => {
        if (!cancelled) setRegionShard(sh);
      })
      .finally(() => {
        if (!cancelled) setRegionLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [manifest, selectedRegionSlug]);

  // Ensure active category shard is loaded
  const activeCategoryKey =
    current.type === 'category' || current.type === 'detail' ? current.categoryKey : null;

  useEffect(() => {
    if (!activeCategoryKey) return;
    if (catCache[activeCategoryKey]) return;
    let cancelled = false;
    setCatLoading(true);
    loadCategoryShard(activeCategoryKey)
      .then((sh) => {
        if (!cancelled) setCatCache((prev) => ({ ...prev, [activeCategoryKey]: sh }));
      })
      .finally(() => {
        if (!cancelled) setCatLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeCategoryKey, catCache]);

  const selectedRegionMeta = useMemo(
    () => manifest?.featured_regions.find((r) => r.slug === selectedRegionSlug),
    [manifest, selectedRegionSlug]
  );

  const planUids = useMemo(() => new Set(planItems.map((p) => p.uid)), [planItems]);

  const togglePlanItem = (item: PlanItem) => {
    setPlanItems((prev) =>
      prev.some((x) => x.uid === item.uid) ? prev.filter((x) => x.uid !== item.uid) : [...prev, item]
    );
  };

  /* ---------------- Navigation Stack Helpers ---------------- */
  const pushEntry = (entry: NavEntry, morphKey: string | null) => {
    setExitMeta({ morphKey, direction: 'forward' });
    setNavStack((prev) => [...prev, entry]);
  };

  const goBack = () => {
    if (navStack.length <= 1) return;
    const prevEntry = navStack[navStack.length - 2];
    let backMorph: string | null = null;
    if (current.type === 'activity' && prevEntry.type === 'overview') {
      backMorph = `activity-card-${current.activityId}`;
    } else if (current.type === 'category' && prevEntry.type === 'activity') {
      backMorph = `subcat-card-${current.categoryKey}`;
    } else if (current.type === 'detail' && prevEntry.type === 'category') {
      backMorph = `item-card-${current.itemId}`;
    } else if (current.type === 'detail' && prevEntry.type === 'detail') {
      backMorph = `item-card-${prevEntry.itemId}`;
    } else if (current.type === 'occasion' && prevEntry.type === 'overview') {
      backMorph = 'occasion-trigger-card';
    }
    setExitMeta({ morphKey: backMorph, direction: 'back' });
    setNavStack((prev) => prev.slice(0, -1));
  };

  const jumpToStackIndex = (idx: number) => {
    if (idx >= navStack.length - 1) return;
    if (idx === navStack.length - 2) {
      goBack();
      return;
    }
    setExitMeta({ morphKey: null, direction: 'back' });
    setNavStack((prev) => prev.slice(0, idx + 1));
  };

  const resetToOverview = () => {
    if (current.type === 'overview') return;
    const backMorph =
      current.type === 'activity'
        ? `activity-card-${current.activityId}`
        : current.type === 'occasion'
        ? 'occasion-trigger-card'
        : null;
    setExitMeta({ morphKey: backMorph, direction: 'back' });
    setNavStack([{ id: 'overview', type: 'overview', label: '지금 이 시간' }]);
  };

  const handleOpenActivity = (act: ActivityGroup) => {
    pushEntry(
      { id: `act-${act.id}-${Date.now()}`, type: 'activity', activityId: act.id, label: act.label },
      `activity-card-${act.id}`
    );
  };

  const handleOpenCategory = (key: string, label: string, regionalLeaf?: string) => {
    setLens('all');
    const canLocal = Boolean(regionalLeaf && selectedRegionMeta?.leaves.includes(key));
    pushEntry(
      {
        id: `cat-${key}-${Date.now()}`,
        type: 'category',
        categoryKey: key,
        label,
        scopeMode: canLocal ? 'regional' : 'national',
      },
      `subcat-card-${key}`
    );
  };

  const handleUpdateCategoryScope = (mode: 'national' | 'regional') => {
    setNavStack((prev) => {
      const last = prev[prev.length - 1];
      if (last.type !== 'category') return prev;
      return [...prev.slice(0, -1), { ...last, scopeMode: mode }];
    });
  };

  const handleOpenBrandDetail = (categoryKey: string, brand: CategoryItem) => {
    // If clicking the exact previous item in stack, simply pop back!
    if (previous?.type === 'detail' && previous.itemId === brand.id) {
      goBack();
      return;
    }
    pushEntry(
      {
        id: `det-${brand.id}-${Date.now()}`,
        type: 'detail',
        categoryKey,
        scope: 'national',
        itemId: brand.id,
        itemName: brand.name,
        label: brand.name,
      },
      `item-card-${brand.id}`
    );
  };

  const handleOpenLocalDetail = (categoryKey: string, place: RegionalPlace) => {
    pushEntry(
      {
        id: `det-reg-${place.id}-${Date.now()}`,
        type: 'detail',
        categoryKey,
        scope: 'regional',
        itemId: place.id,
        itemName: place.name,
        label: place.name,
      },
      `item-card-${place.id}`
    );
  };

  const handleOpenOccasion = (presetId?: string) => {
    pushEntry(
      {
        id: `occ-${Date.now()}`,
        type: 'occasion',
        initialOccasionId: presetId,
        label: '기념일 코스',
      },
      'occasion-trigger-card'
    );
  };

  const handleOpenSearch = () => {
    if (current.type === 'search') return;
    pushEntry({ id: `search-${Date.now()}`, type: 'search', label: '전체 검색' }, null);
  };

  // Resolve current stage data
  const currentActivity: ActivityGroup | null =
    current.type === 'activity'
      ? timeBlock.activities.find((a) => a.id === current.activityId) || timeBlock.activities[0]
      : null;

  const currentCatShard: CategoryShard | null = activeCategoryKey ? catCache[activeCategoryKey] || null : null;

  const currentBrand: CategoryItem | null =
    current.type === 'detail' && current.scope === 'national' && currentCatShard
      ? currentCatShard.items.find((x) => x.id === current.itemId) || null
      : null;

  const currentLocalPlace: RegionalPlace | null =
    current.type === 'detail' && current.scope === 'regional' && regionShard
      ? regionShard.categories[current.categoryKey]?.places.find((p) => p.id === current.itemId) || null
      : null;

  const hasLocalForCurrentCat = Boolean(
    activeCategoryKey && selectedRegionMeta?.leaves.includes(activeCategoryKey)
  );

  const featuredCatMap = useMemo(
    () => new Map((manifest?.featured_categories || []).map((c) => [c.key, c])),
    [manifest]
  );

  // Normalize percentages to guaranteed 100% for visual stacked bar
  const overviewBars = useMemo(() => {
    const raw = timeBlock.activities.map((act) => {
      const leadKey = act.subCategories[0]?.categoryKey;
      const topPick = leadKey ? featuredCatMap.get(leadKey)?.top3[0]?.name : undefined;
      return {
        act,
        pct: isWeekend ? act.pctWeekend : act.pctWeekday,
        topPick,
      };
    });
    const total = raw.reduce((s, x) => s + x.pct, 0) || 100;
    return raw.map((x) => ({
      act: x.act,
      pct: x.pct,
      topPick: x.topPick,
      normPct: (x.pct / total) * 100,
    }));
  }, [timeBlock, isWeekend, featuredCatMap]);

  return (
    <div className="relative min-h-screen pb-24">
      {/* ijshsmeal-inspired soft drifting ambient blur */}
      <div className="bg-ambient" aria-hidden="true" />

      <div className="relative z-10">
        <LayoutGroup>
          {/* Minimal Samsung One UI Header */}
          <header className="sticky top-0 z-30 bg-[#F2F3F7]/80 backdrop-blur-xl border-b border-black/[0.04]">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-4 sm:px-8">
              <button
                type="button"
                onClick={resetToOverview}
                className="text-left group cursor-pointer"
              >
                <motion.h1
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, ease: EASE_ENTER }}
                  className="text-2xl sm:text-[28px] font-black tracking-tight text-[#14161A] group-hover:text-[#2E7CF6] transition"
                >
                  지금 이 시간에는요….
                </motion.h1>
              </button>

              <div className="flex items-center gap-2">
                {manifest && current.type !== 'intro' && (
                  <button
                    type="button"
                    onClick={handleOpenSearch}
                    title={`GenRank 전체 ${manifest.stats.total_ko_categories}개 카테고리 검색`}
                    className={`m3-press inline-flex items-center gap-1.5 rounded-full px-3 sm:px-3.5 py-2 text-xs font-bold shadow-2xs cursor-pointer ${
                      current.type === 'search'
                        ? 'bg-[#2E7CF6] text-white'
                        : 'bg-white text-[#14161A] hover:bg-[#E2EDFF] hover:text-[#2E7CF6]'
                    }`}
                  >
                    <Search className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">전체 검색</span>
                  </button>
                )}

                {manifest && current.type !== 'intro' && (
                  <div className="flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 shadow-2xs">
                    <MapPin className="h-3.5 w-3.5 text-[#1B9F6C] shrink-0" />
                    <select
                      value={selectedRegionSlug}
                      onChange={(e) => setSelectedRegionSlug(e.target.value)}
                      aria-label="내 지역 선택"
                      className="bg-transparent text-xs font-bold text-[#14161A] focus:outline-none cursor-pointer max-w-[90px] sm:max-w-none"
                    >
                      {manifest.featured_regions.map((r) => (
                        <option key={r.slug} value={r.slug}>
                          {r.name_ko}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {current.type !== 'intro' && (
                  <button
                    type="button"
                    onClick={() => setPlanModalOpen(true)}
                    className="m3-press inline-flex items-center gap-1.5 rounded-full bg-[#17181C] px-4 py-2 text-xs font-bold text-white hover:bg-[#26282F] shadow-2xs cursor-pointer"
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    내 플랜
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#2E7CF6] px-1.5 text-[11px] font-black text-white">
                      {planItems.length}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Full History Breadcrumb — every single step including co-mention jumps is clickable! */}
            <AnimatePresence>
              {navStack.length > 1 && current.type !== 'intro' && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.28, ease: EASE_ENTER }}
                  className="mx-auto max-w-6xl px-5 pb-3.5 sm:px-8 overflow-hidden"
                >
                  <div className="no-scrollbar flex items-center gap-1 overflow-x-auto text-xs font-bold text-[#5D6470]">
                    {navStack.map((entry, idx) => {
                      const isLast = idx === navStack.length - 1;
                      return (
                        <div key={entry.id} className="flex items-center gap-1 shrink-0">
                          {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-[#979DA8]" />}
                          <button
                            type="button"
                            disabled={isLast}
                            onClick={() => jumpToStackIndex(idx)}
                            className={`rounded-full px-3 py-1 transition ${
                              isLast
                                ? 'bg-[#2E7CF6] text-white'
                                : 'bg-white text-[#14161A] hover:bg-[#E2EDFF] hover:text-[#2E7CF6] cursor-pointer shadow-2xs'
                            }`}
                          >
                            {entry.label}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </header>

          {/* Main Spacious Stage */}
          <main className="relative mx-auto max-w-6xl px-5 pt-7 sm:px-8 sm:pt-9 min-h-[660px]">
            {manifestErr && (
              <div className="mb-5 m3-card border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
                데이터 로드 오류: {manifestErr}
              </div>
            )}

            <AnimatePresence mode="popLayout" custom={exitMeta} initial={false}>
              {/* ==================== STAGE 0: INTRO (PPTX Slide 1) ==================== */}
              {current.type === 'intro' && (
                <motion.section
                  key="stage-intro"
                  exit={{ opacity: 0, transition: { duration: 0.55, ease: EASE_ENTER } }}
                  className="flex min-h-[72vh] w-full flex-col items-center justify-center"
                >
                  <div className="w-full max-w-md">
                    <GalaxyClockWidget
                      theme={timeBlock.theme}
                      simulatedHour={simulatedHour}
                      onSimulatedHourChange={setSimulatedHour}
                      isWeekend={isWeekend}
                      onToggleWeekend={() => setIsWeekend((v) => !v)}
                      onClickIntro={() => {
                        setExitMeta({ morphKey: 'galaxy-clock-shell', direction: 'forward' });
                        setNavStack([{ id: 'overview', type: 'overview', label: '지금 이 시간' }]);
                      }}
                    />
                    <motion.p
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ delay: 0.35, duration: 0.45, ease: EASE_ENTER }}
                      className="mt-5 text-center text-xs font-semibold text-[#5D6470]"
                    >
                      지금 이 시각의 활동과 AI 추천을 불러오고 있어요…
                    </motion.p>
                  </div>
                </motion.section>
              )}

              {/* ==================== STAGE 1: OVERVIEW (PPTX Slide 2 & 4) ==================== */}
              {current.type === 'overview' && (
                <motion.section
                  key="stage-overview"
                  className="grid w-full gap-7 lg:grid-cols-12 items-stretch"
                >
                  {/* Left 5 cols: Tall Clock + Birthday Trigger */}
                  <div className="lg:col-span-5 flex flex-col gap-4">
                    <motion.div
                      className="flex-1 flex flex-col"
                      variants={leftHeroVariants('galaxy-clock-shell')}
                      initial="initial"
                      animate="animate"
                      exit="exit"
                    >
                      <GalaxyClockWidget
                        theme={timeBlock.theme}
                        simulatedHour={simulatedHour}
                        onSimulatedHourChange={setSimulatedHour}
                        isWeekend={isWeekend}
                        onToggleWeekend={() => setIsWeekend((v) => !v)}
                        compact
                      />
                    </motion.div>

                    {/* PPTX Slide 4 Bottom Button: "오늘이 누군가의 생일인가요?" */}
                    <motion.div
                      variants={slideCardVariants('occasion-trigger-card', 1, 'left')}
                      initial="initial"
                      animate="animate"
                      exit="exit"
                    >
                      <motion.button
                        layoutId="occasion-trigger-card"
                        type="button"
                        onClick={() => handleOpenOccasion('birthday')}
                        transition={MORPH_TRANSITION}
                        style={{ borderRadius: 28 }}
                        className="m3-press group w-full bg-[#FFE4F0] hover:bg-[#FFD4E7] text-[#531736] px-6 py-5 flex items-center justify-between shadow-2xs hover:shadow-md cursor-pointer"
                      >
                        <div className="flex items-center gap-3.5 text-left">
                          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#7A204E] text-white">
                            <Cake className="h-5 w-5" />
                          </span>
                          <div>
                            <p className="text-base font-extrabold tracking-tight">
                              오늘이 누군가의 생일인가요?
                            </p>
                            <p className="text-xs font-medium text-[#7A3558]">
                              나만의 기념일 · 특별한 날 AI 코스 짜기
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="h-4 w-4 shrink-0 text-[#7A204E] group-hover:translate-x-1 transition-transform" />
                      </motion.button>
                    </motion.div>
                  </div>

                  {/* Right 7 cols: Special Day Header + True 100% Stacked Proportional Bar */}
                  <div className="lg:col-span-7 flex flex-col">
                    <motion.div
                      initial={{ opacity: 0, x: 40 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 52, transition: { duration: 0.3, ease: EASE_ENTER } }}
                      transition={{ duration: 0.45, delay: 0.06, ease: EASE_ENTER }}
                      className="mb-4 px-1"
                    >
                      {specialDay && (
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFE4F0] px-3.5 py-1 text-xs font-extrabold text-[#9A1B56]">
                            <Sparkles className="h-3.5 w-3.5" />
                            오늘은 {specialDay.name}이에요
                          </span>
                          <button
                            type="button"
                            onClick={() => handleOpenOccasion(specialDay.occasionId)}
                            className="text-xs font-bold text-[#2E7CF6] hover:underline cursor-pointer"
                          >
                            특별한 날 코스 바로 보기 →
                          </button>
                        </div>
                      )}
                      <div className="flex items-end justify-between gap-2">
                        <div>
                          <h2 className="text-2xl sm:text-[26px] font-black tracking-tight text-[#14161A]">
                            지금 사람들이 주로 하는 활동
                          </h2>
                          <p className="mt-0.5 text-xs sm:text-sm font-medium text-[#5D6470]">
                            버튼을 눌러서 상세 내용까지 확인해보세요!
                          </p>
                        </div>
                      </div>
                    </motion.div>

                    {/* Tall 100% Stacked Proportional Container */}
                    <div className="flex gap-3.5 h-[530px] sm:h-[580px]">
                      {/* Visual 100% Stacked Vertical Bar Rail */}
                      <motion.div
                        initial={{ opacity: 0, scaleY: 0.85 }}
                        animate={{ opacity: 1, scaleY: 1 }}
                        exit={{ opacity: 0, x: 40, transition: { duration: 0.3, ease: EASE_ENTER } }}
                        transition={{ duration: 0.5, ease: EASE_ENTER }}
                        className="hidden sm:flex w-3.5 flex-col gap-2 py-1 shrink-0"
                        aria-hidden="true"
                      >
                        {overviewBars.map(({ act, normPct }, idx) => (
                          <div
                            key={act.id}
                            style={{
                              flex: `${normPct} 1 0%`,
                              backgroundColor: RAIL_COLORS[idx % RAIL_COLORS.length],
                            }}
                            className="w-full rounded-full opacity-90"
                          />
                        ))}
                      </motion.div>

                      {/* 4 Proportional Cards strictly following % height */}
                      <div className="flex-1 flex flex-col gap-2.5 min-w-0">
                        {overviewBars.map(({ act, pct, normPct, topPick }, idx) => {
                          const isOther = Boolean(act.isOther);
                          const myMorphKey = `activity-card-${act.id}`;

                          return (
                            <motion.div
                              key={act.id}
                              variants={slideCardVariants(myMorphKey, idx, 'right')}
                              initial="initial"
                              animate="animate"
                              exit="exit"
                              style={{ flex: `${normPct} 1 0%`, minHeight: isOther ? 52 : 74 }}
                              className="flex"
                            >
                              <motion.button
                                layoutId={myMorphKey}
                                type="button"
                                onClick={() => handleOpenActivity(act)}
                                transition={MORPH_TRANSITION}
                                style={{ borderRadius: isOther ? 999 : 28 }}
                                className={`m3-press group relative w-full h-full overflow-hidden text-left shadow-2xs hover:shadow-md flex items-center justify-between gap-4 cursor-pointer ${act.surfaceBg} ${act.surfaceHover} ${act.textColor} ${
                                  isOther ? 'px-6 py-2' : 'px-7 py-4'
                                }`}
                              >
                                <div className="min-w-0 flex flex-col justify-center">
                                  <div className="flex items-baseline gap-2.5">
                                    <span
                                      className={`font-black tracking-tight ${
                                        isOther
                                          ? 'text-sm sm:text-base'
                                          : idx === 0
                                          ? 'text-3xl sm:text-4xl'
                                          : idx === 1
                                          ? 'text-2xl sm:text-[28px]'
                                          : 'text-lg sm:text-xl'
                                      }`}
                                    >
                                      {act.label}
                                    </span>
                                    <span
                                      className={`font-mono font-extrabold opacity-80 ${
                                        isOther
                                          ? 'text-xs sm:text-sm'
                                          : idx === 0
                                          ? 'text-2xl sm:text-3xl'
                                          : idx === 1
                                          ? 'text-lg sm:text-xl'
                                          : 'text-base'
                                      }`}
                                    >
                                      {pct}%
                                    </span>
                                  </div>
                                  {!isOther && (
                                    <div className="mt-1 flex flex-wrap items-center gap-2 min-w-0">
                                      <p className={`text-xs sm:text-sm font-medium ${act.mutedColor} truncate`}>
                                        {act.tagline}
                                      </p>
                                      {topPick && idx < 2 && (
                                        <span className="hidden sm:inline-flex items-center rounded-full bg-white/65 px-2.5 py-0.5 text-[11px] font-bold text-[#14161A]">
                                          GenRank #1 {topPick}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </div>

                                <span
                                  className={`flex shrink-0 items-center justify-center rounded-full transition-transform group-hover:translate-x-1 ${
                                    isOther
                                      ? 'h-8 w-8 bg-black/8'
                                      : `h-11 w-11 ${act.accentBg} ${act.accentText}`
                                  }`}
                                >
                                  <ArrowRight className={isOther ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
                                </span>
                              </motion.button>
                            </motion.div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </motion.section>
              )}

              {/* ==================== STAGE 2: ACTIVITY -> SUBCATEGORIES ==================== */}
              {current.type === 'activity' && currentActivity && (
                <motion.section key={current.id} className="w-full">
                  <ActivityDrilldown
                    activity={currentActivity}
                    pct={isWeekend ? currentActivity.pctWeekend : currentActivity.pctWeekday}
                    backLabel={backLabel}
                    manifest={manifest}
                    catCache={catCache}
                    onBack={goBack}
                    onSelectCategory={handleOpenCategory}
                  />
                </motion.section>
              )}

              {/* ==================== STAGE 3: CATEGORY -> AI RANKINGS ==================== */}
              {current.type === 'category' && (
                <motion.section key={current.id} className="w-full">
                  <CategoryDrilldown
                    categoryKey={current.categoryKey}
                    categoryLabel={current.label}
                    backLabel={backLabel}
                    shard={currentCatShard}
                    loading={catLoading}
                    lens={lens}
                    onLensChange={setLens}
                    scopeMode={current.scopeMode}
                    onScopeModeChange={handleUpdateCategoryScope}
                    hasLocalSupport={hasLocalForCurrentCat}
                    regionShard={regionShard}
                    regionLoading={regionLoading}
                    selectedRegionName={selectedRegionMeta?.name_ko || '강남구'}
                    planUids={planUids}
                    onAddPlan={togglePlanItem}
                    onBack={goBack}
                    onSelectBrand={(brand) => handleOpenBrandDetail(current.categoryKey, brand)}
                    onSelectLocalPlace={(place) => handleOpenLocalDetail(current.categoryKey, place)}
                  />
                </motion.section>
              )}

              {/* ==================== STAGE 4: ITEM DETAIL (supports stacked alternative jumps!) ==================== */}
              {current.type === 'detail' && (currentBrand || currentLocalPlace) && (
                <motion.section key={current.id} className="w-full">
                  <ItemDetailDrilldown
                    shard={currentCatShard}
                    selectedBrand={currentBrand}
                    selectedLocalPlace={currentLocalPlace}
                    regionShard={regionShard}
                    categoryKey={current.categoryKey}
                    backLabel={backLabel}
                    planUids={planUids}
                    onAddPlan={togglePlanItem}
                    onBack={goBack}
                    onJumpToBrand={(brand) => handleOpenBrandDetail(current.categoryKey, brand)}
                  />
                </motion.section>
              )}

              {/* ==================== STAGE 5: OCCASION PLANNER ==================== */}
              {current.type === 'occasion' && manifest && (
                <motion.section key={current.id} className="w-full">
                  <OccasionStage
                    initialOccasionId={current.initialOccasionId}
                    backLabel={backLabel}
                    regions={manifest.featured_regions}
                    selectedRegionSlug={selectedRegionSlug}
                    onSelectRegion={setSelectedRegionSlug}
                    regionShard={regionShard}
                    onBack={goBack}
                    onApplyCourseToPlan={(title, items) => {
                      setPlanTitle(title);
                      setPlanItems(items);
                      setPlanModalOpen(true);
                    }}
                  />
                </motion.section>
              )}

              {/* ==================== STAGE 6: GLOBAL 636-CATEGORY SEARCH ==================== */}
              {current.type === 'search' && (
                <motion.section key={current.id} className="w-full">
                  <SearchAllStage
                    manifest={manifest}
                    backLabel={backLabel}
                    onBack={goBack}
                    onSelectCategory={handleOpenCategory}
                  />
                </motion.section>
              )}
            </AnimatePresence>
          </main>
        </LayoutGroup>

        {/* Floating Bottom Plan Bar */}
        <AnimatePresence>
          {planItems.length > 0 && !planModalOpen && (
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 40 }}
              transition={MORPH_TRANSITION}
              className="fixed inset-x-0 bottom-5 z-40 mx-auto max-w-xl px-4"
            >
              <div className="flex items-center justify-between gap-3 rounded-full bg-[#17181C]/95 pl-5 pr-2.5 py-2.5 text-white shadow-2xl backdrop-blur-md">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-[#89B4FA]">
                    내 플랜에 {planItems.length}개 담김
                  </p>
                  <p className="truncate text-xs font-medium text-slate-200">
                    {planItems.map((i) => i.name).join(' → ')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPlanModalOpen(true)}
                  className="m3-press shrink-0 rounded-full bg-[#2E7CF6] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#1E6CE6] cursor-pointer"
                >
                  플랜 카드 보기
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <PlanCardModal
          open={planModalOpen}
          onClose={() => setPlanModalOpen(false)}
          title={planTitle}
          onTitleChange={setPlanTitle}
          items={planItems}
          onRemoveItem={(uid) => setPlanItems((prev) => prev.filter((x) => x.uid !== uid))}
          onClearAll={() => setPlanItems([])}
          weekStart={manifest?.week_start || '2026-12-27'}
        />

        {current.type !== 'intro' && <TransparencyFooter manifest={manifest} />}
      </div>
    </div>
  );
}

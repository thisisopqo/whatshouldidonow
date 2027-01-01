import type { AiLens } from '../types/genrank';

export interface SubCategoryChoice {
  categoryKey: string;
  label: string;
  sublabel: string;
  weight: number; // proportional visual weight for M3 Expressive cards
  regionalLeaf?: string;
}

export interface ActivityGroup {
  id: string;
  label: string;
  pctWeekday: number;
  pctWeekend: number;
  tagline: string;
  isOther?: boolean;
  /** M3 Expressive tonal palette for this activity card */
  surfaceBg: string;
  surfaceHover: string;
  textColor: string;
  mutedColor: string;
  accentBg: string;
  accentText: string;
  subCategories: SubCategoryChoice[];
}

export interface TimeTheme {
  pageBg: string;
  clockCardBg: string;
  clockDialBg: string;
  clockAccent: string;
  clockText: string;
  clockSubText: string;
  pillBg: string;
  pillText: string;
}

export interface TimeBlockPreset {
  id: string;
  label: string;
  rangeLabel: string;
  startHour: number;
  endHour: number;
  headline: string;
  theme: TimeTheme;
  activities: ActivityGroup[]; // Top 3 main + 1 "기타"
}

export interface SpecialDayInfo {
  name: string;
  occasionId: string;
  badge: string;
}

import { getKstParts } from '../lib/time';

export function detectSpecialDay(date: Date): SpecialDayInfo | null {
  const { month: m, day: d } = getKstParts(date);
  const key = `${m}-${d}`;
  const map: Record<string, SpecialDayInfo> = {
    '1-1': { name: '새해 첫날', occasionId: 'year-end', badge: '공휴일' },
    '2-14': { name: '밸런타인데이', occasionId: 'anniversary-100', badge: '기념일' },
    '3-1': { name: '삼일절', occasionId: 'godsaeng', badge: '공휴일' },
    '3-14': { name: '화이트데이', occasionId: 'anniversary-100', badge: '기념일' },
    '5-5': { name: '어린이날', occasionId: 'anniversary-100', badge: '공휴일' },
    '5-8': { name: '어버이날', occasionId: 'birthday', badge: '기념일' },
    '6-6': { name: '현충일', occasionId: 'godsaeng', badge: '공휴일' },
    '8-15': { name: '광복절', occasionId: 'godsaeng', badge: '공휴일' },
    '10-3': { name: '개천절', occasionId: 'godsaeng', badge: '공휴일' },
    '10-9': { name: '한글날', occasionId: 'godsaeng', badge: '공휴일' },
    '12-24': { name: '크리스마스 이브', occasionId: 'anniversary-100', badge: '기념일' },
    '12-25': { name: '크리스마스', occasionId: 'anniversary-100', badge: '공휴일' },
    '12-31': { name: '한 해의 마지막 날', occasionId: 'year-end', badge: '특별한 날' },
  };
  return map[key] || null;
}

const THEME_NIGHT: TimeTheme = {
  pageBg: 'from-[#EFF2FA] via-[#F4F3FB] to-[#EEF4FB]',
  clockCardBg: 'bg-gradient-to-br from-[#1C244B] via-[#262F63] to-[#323A78]',
  clockDialBg: 'bg-white/[0.08] border-white/15',
  clockAccent: '#A5B4FC',
  clockText: 'text-white',
  clockSubText: 'text-indigo-200',
  pillBg: 'bg-[#E5E8FF] hover:bg-[#D8DDFF]',
  pillText: 'text-[#242D64]',
};

const THEME_MORNING: TimeTheme = {
  pageBg: 'from-[#F3F8FD] via-[#FBF6F1] to-[#F2F7FC]',
  clockCardBg: 'bg-gradient-to-br from-[#153E5C] via-[#1D5174] to-[#27688F]',
  clockDialBg: 'bg-white/[0.10] border-white/20',
  clockAccent: '#FDBA74',
  clockText: 'text-white',
  clockSubText: 'text-sky-100',
  pillBg: 'bg-[#DFF0FF] hover:bg-[#CEE7FF]',
  pillText: 'text-[#133A57]',
};

const THEME_DAY: TimeTheme = {
  pageBg: 'from-[#F1F7FB] via-[#F3FAF7] to-[#F2F5FC]',
  clockCardBg: 'bg-gradient-to-br from-[#0F4C5C] via-[#166073] to-[#1D7489]',
  clockDialBg: 'bg-white/[0.10] border-white/20',
  clockAccent: '#7DD3FC',
  clockText: 'text-white',
  clockSubText: 'text-cyan-100',
  pillBg: 'bg-[#DCF4F8] hover:bg-[#CBEBF2]',
  pillText: 'text-[#0E4351]',
};

const THEME_EVENING: TimeTheme = {
  pageBg: 'from-[#FBF4F4] via-[#F7F3FB] to-[#F4F6FB]',
  clockCardBg: 'bg-gradient-to-br from-[#3B2145] via-[#4D2A59] to-[#5E356B]',
  clockDialBg: 'bg-white/[0.09] border-white/18',
  clockAccent: '#F9A8D4',
  clockText: 'text-white',
  clockSubText: 'text-fuchsia-200',
  pillBg: 'bg-[#F5E1F8] hover:bg-[#EDD0F2]',
  pillText: 'text-[#481F54]',
};

/**
 * Time-of-day activity blocks grounded in KOSTAT (통계청) Korean Time Use Survey patterns.
 * Top 3 activities are sized proportionally to their % share; the 4th slot is '기타'.
 */
export const TIME_BLOCKS: TimeBlockPreset[] = [
  {
    id: 'dawn',
    label: '새벽',
    rangeLabel: '00:00 – 05:59',
    startHour: 0,
    endHour: 5,
    headline: '모두가 잠든 새벽, 깨어 있는 사람들의 시간',
    theme: THEME_NIGHT,
    activities: [
      {
        id: 'leisure-dawn',
        label: '여가 · 콘텐츠',
        pctWeekday: 56,
        pctWeekend: 62,
        tagline: '잠들기 전 정주행할 영상·영화·독서',
        surfaceBg: 'bg-[#E1E6FF]',
        surfaceHover: 'hover:bg-[#D5DCFF]',
        textColor: 'text-[#182052]',
        mutedColor: 'text-[#424C84]',
        accentBg: 'bg-[#2C3882]',
        accentText: 'text-white',
        subCategories: [
          { categoryKey: 'content-tv', label: 'TV · 스트리밍', sublabel: '밤새 정주행 인기작', weight: 46 },
          { categoryKey: 'content-film', label: '영화 · 시네마', sublabel: '여운 남는 새벽 명작', weight: 30 },
          { categoryKey: 'content-books', label: '도서 · 문학', sublabel: '조용히 펼치는 책', weight: 24 },
        ],
      },
      {
        id: 'study-dawn',
        label: '새벽 공부',
        pctWeekday: 22,
        pctWeekend: 16,
        tagline: '조용한 몰입을 돕는 학습 앱·강의',
        surfaceBg: 'bg-[#D7F0FA]',
        surfaceHover: 'hover:bg-[#C6E8F6]',
        textColor: 'text-[#0E394C]',
        mutedColor: 'text-[#31637A]',
        accentBg: 'bg-[#125570]',
        accentText: 'text-white',
        subCategories: [
          { categoryKey: 'software-education-study', label: '공부 · 시험 앱', sublabel: '열품타 · Anki 등 6개 AI 비교', weight: 52 },
          { categoryKey: 'services-education-online', label: '인터넷 강의', sublabel: '스킬업 온라인 강좌', weight: 28 },
          { categoryKey: 'places-study-cafes', label: '스터디카페', sublabel: '24시 몰입 공간', weight: 20, regionalLeaf: 'places-study-cafes' },
        ],
      },
      {
        id: 'snack-dawn',
        label: '야식 · 한잔',
        pctWeekday: 14,
        pctWeekend: 15,
        tagline: '출출한 새벽, 간편식과 가벼운 와인',
        surfaceBg: 'bg-[#FDE9D7]',
        surfaceHover: 'hover:bg-[#FADDC3]',
        textColor: 'text-[#4F280A]',
        mutedColor: 'text-[#874F25]',
        accentBg: 'bg-[#9A4E14]',
        accentText: 'text-white',
        subCategories: [
          { categoryKey: 'products-food-instant', label: '라면 · 간편식', sublabel: 'AI 추천 야식 TOP', weight: 62 },
          { categoryKey: 'products-food-wine', label: '와인', sublabel: '새벽 혼술 와인 픽', weight: 38 },
        ],
      },
      {
        id: 'other-dawn',
        label: '기타',
        pctWeekday: 8,
        pctWeekend: 7,
        tagline: '게임 · 636개 전체 카테고리 둘러보기',
        isOther: true,
        surfaceBg: 'bg-[#E9ECF4]',
        surfaceHover: 'hover:bg-[#DDE2EE]',
        textColor: 'text-[#2C3347]',
        mutedColor: 'text-[#5A637A]',
        accentBg: 'bg-[#3C455E]',
        accentText: 'text-white',
        subCategories: [
          { categoryKey: 'content-gaming', label: '게임', sublabel: '새벽 몰입 게임', weight: 50 },
          { categoryKey: 'places-accommodations', label: '호캉스 · 숙박', sublabel: '주말 여행 미리 보기', weight: 50 },
        ],
      },
    ],
  },
  {
    id: 'morning',
    label: '아침',
    rangeLabel: '06:00 – 08:59',
    startHour: 6,
    endHour: 8,
    headline: '상쾌한 아침 루틴, 남들은 이렇게 시작해요',
    theme: THEME_MORNING,
    activities: [
      {
        id: 'meal-morning',
        label: '아침 · 커피',
        pctWeekday: 48,
        pctWeekend: 38,
        tagline: '바쁜 아침 간편식과 모닝 커피 한 잔',
        surfaceBg: 'bg-[#FFE7D4]',
        surfaceHover: 'hover:bg-[#FDDBC0]',
        textColor: 'text-[#4C240B]',
        mutedColor: 'text-[#844C26]',
        accentBg: 'bg-[#A14B13]',
        accentText: 'text-white',
        subCategories: [
          { categoryKey: 'places-cafes', label: '모닝 카페', sublabel: '출근길·동네 카페 픽', weight: 55, regionalLeaf: 'places-cafes' },
          { categoryKey: 'products-food-breakfast', label: '아침식사 · 시리얼', sublabel: '가볍고 든든한 한 끼', weight: 45 },
        ],
      },
      {
        id: 'workout-morning',
        label: '모닝 운동',
        pctWeekday: 26,
        pctWeekend: 32,
        tagline: '하루 에너지를 깨우는 헬스·요가',
        surfaceBg: 'bg-[#D6F3E5]',
        surfaceHover: 'hover:bg-[#C3EBD8]',
        textColor: 'text-[#0E3F2C]',
        mutedColor: 'text-[#2D6E54]',
        accentBg: 'bg-[#156948]',
        accentText: 'text-white',
        subCategories: [
          { categoryKey: 'services-fitness-gyms', label: '헬스장', sublabel: '6개 AI 추천 피트니스', weight: 58, regionalLeaf: 'services-fitness-gyms' },
          { categoryKey: 'services-fitness-yoga', label: '요가 · 필라테스', sublabel: '아침 스트레칭 스튜디오', weight: 42 },
        ],
      },
      {
        id: 'study-morning',
        label: '자기계발 · 공부',
        pctWeekday: 18,
        pctWeekend: 21,
        tagline: '아침 20분 학습 앱과 독서',
        surfaceBg: 'bg-[#DEE6FF]',
        surfaceHover: 'hover:bg-[#CEDBFF]',
        textColor: 'text-[#182558]',
        mutedColor: 'text-[#42528C]',
        accentBg: 'bg-[#2C4196]',
        accentText: 'text-white',
        subCategories: [
          { categoryKey: 'software-education-study', label: '공부 · 시험 앱', sublabel: '출근길 암기·타이머 앱', weight: 55 },
          { categoryKey: 'content-books', label: '도서 · 문학', sublabel: '아침 독서 추천작', weight: 45 },
        ],
      },
      {
        id: 'other-morning',
        label: '기타',
        pctWeekday: 8,
        pctWeekend: 9,
        tagline: '인강 · 스파 · 636개 전체 카테고리',
        isOther: true,
        surfaceBg: 'bg-[#E9ECF4]',
        surfaceHover: 'hover:bg-[#DDE2EE]',
        textColor: 'text-[#2C3347]',
        mutedColor: 'text-[#5A637A]',
        accentBg: 'bg-[#3C455E]',
        accentText: 'text-white',
        subCategories: [
          { categoryKey: 'services-education-online', label: '인터넷 강의', sublabel: '출근길 강의 플랫폼', weight: 50 },
          { categoryKey: 'places-study-cafes', label: '스터디카페', sublabel: '오전 집중 공간', weight: 50, regionalLeaf: 'places-study-cafes' },
        ],
      },
    ],
  },
  {
    id: 'forenoon',
    label: '오전',
    rangeLabel: '09:00 – 11:59',
    startHour: 9,
    endHour: 11,
    headline: '집중력이 가장 높은 오전 골든타임',
    theme: THEME_DAY,
    activities: [
      {
        id: 'study-am',
        label: '공부 · 집중',
        pctWeekday: 46,
        pctWeekend: 34,
        tagline: '스터디카페·학습 앱·온라인 강의로 딥워크',
        surfaceBg: 'bg-[#DDE4FF]',
        surfaceHover: 'hover:bg-[#CED8FF]',
        textColor: 'text-[#182256]',
        mutedColor: 'text-[#424E8A]',
        accentBg: 'bg-[#2C3B94]',
        accentText: 'text-white',
        subCategories: [
          { categoryKey: 'places-study-cafes', label: '스터디카페', sublabel: '내 동네 집중 스팟', weight: 42, regionalLeaf: 'places-study-cafes' },
          { categoryKey: 'software-education-study', label: '공부 · 시험 앱', sublabel: 'Anki · 열품타 6개 AI 비교', weight: 32 },
          { categoryKey: 'services-education-online', label: '인터넷 강의', sublabel: '인프런 · 클래스101 등', weight: 26 },
        ],
      },
      {
        id: 'cafe-am',
        label: '카공 · 카페',
        pctWeekday: 28,
        pctWeekend: 36,
        tagline: '노트북·책 들고 가기 좋은 카페',
        surfaceBg: 'bg-[#D5F0FA]',
        surfaceHover: 'hover:bg-[#C3E7F7]',
        textColor: 'text-[#0E394C]',
        mutedColor: 'text-[#31637A]',
        accentBg: 'bg-[#125570]',
        accentText: 'text-white',
        subCategories: [
          { categoryKey: 'places-cafes', label: '카페 · 베이커리', sublabel: '전국 + 동네 매장 교차검증', weight: 65, regionalLeaf: 'places-cafes' },
          { categoryKey: 'content-books', label: '도서 · 문학', sublabel: '카페에서 읽기 좋은 책', weight: 35 },
        ],
      },
      {
        id: 'wellness-am',
        label: '운동 · 리프레시',
        pctWeekday: 17,
        pctWeekend: 21,
        tagline: '오전 요가·필라테스·헬스 루틴',
        surfaceBg: 'bg-[#D6F3E5]',
        surfaceHover: 'hover:bg-[#C3EBD8]',
        textColor: 'text-[#0E3F2C]',
        mutedColor: 'text-[#2D6E54]',
        accentBg: 'bg-[#156948]',
        accentText: 'text-white',
        subCategories: [
          { categoryKey: 'services-fitness-yoga', label: '요가 · 필라테스', sublabel: '가벼운 오전 리셋', weight: 52 },
          { categoryKey: 'services-fitness-gyms', label: '헬스장', sublabel: '한적한 오전 운동', weight: 48, regionalLeaf: 'services-fitness-gyms' },
        ],
      },
      {
        id: 'other-am',
        label: '기타',
        pctWeekday: 9,
        pctWeekend: 9,
        tagline: '스파 · 맛집 미리 찾기 · 전체 636개 탐색',
        isOther: true,
        surfaceBg: 'bg-[#E9ECF4]',
        surfaceHover: 'hover:bg-[#DDE2EE]',
        textColor: 'text-[#2C3347]',
        mutedColor: 'text-[#5A637A]',
        accentBg: 'bg-[#3C455E]',
        accentText: 'text-white',
        subCategories: [
          { categoryKey: 'services-beauty-spa', label: '스파 · 마사지', sublabel: '조용한 오전 힐링', weight: 50, regionalLeaf: 'services-beauty-spa' },
          { categoryKey: 'places-dining', label: '점심 식당 미리보기', sublabel: '동네 인기 맛집', weight: 50, regionalLeaf: 'places-dining' },
        ],
      },
    ],
  },
  {
    id: 'lunch',
    label: '점심',
    rangeLabel: '12:00 – 13:59',
    startHour: 12,
    endHour: 13,
    headline: '점심 메뉴와 커피, 6개 AI 합의로 30초 결정',
    theme: THEME_DAY,
    activities: [
      {
        id: 'dining-lunch',
        label: '점심 식사',
        pctWeekday: 52,
        pctWeekend: 45,
        tagline: '오늘 점심 실패 없는 AI 추천 식당',
        surfaceBg: 'bg-[#FFE5D3]',
        surfaceHover: 'hover:bg-[#FDD8BE]',
        textColor: 'text-[#4E230A]',
        mutedColor: 'text-[#874B24]',
        accentBg: 'bg-[#A64810]',
        accentText: 'text-white',
        subCategories: [
          { categoryKey: 'places-dining', label: '식당 · 다이닝', sublabel: '전국 + 동네 로컬 맛집', weight: 70, regionalLeaf: 'places-dining' },
          { categoryKey: 'products-food-instant', label: '간편식 · 라면', sublabel: '빠르게 챙기는 점심', weight: 30 },
        ],
      },
      {
        id: 'cafe-lunch',
        label: '식후 커피',
        pctWeekday: 28,
        pctWeekend: 32,
        tagline: '점심 후 디저트와 커피 한 잔',
        surfaceBg: 'bg-[#D5F0FA]',
        surfaceHover: 'hover:bg-[#C3E7F7]',
        textColor: 'text-[#0E394C]',
        mutedColor: 'text-[#31637A]',
        accentBg: 'bg-[#125570]',
        accentText: 'text-white',
        subCategories: [
          { categoryKey: 'places-cafes', label: '카페 · 베이커리', sublabel: '글로벌 vs 네이버 AI 픽', weight: 100, regionalLeaf: 'places-cafes' },
        ],
      },
      {
        id: 'break-lunch',
        label: '짧은 독서 · 공부',
        pctWeekday: 12,
        pctWeekend: 14,
        tagline: '점심 자투리 30분 리프레시',
        surfaceBg: 'bg-[#DEE5FF]',
        surfaceHover: 'hover:bg-[#CED9FF]',
        textColor: 'text-[#182256]',
        mutedColor: 'text-[#424E8A]',
        accentBg: 'bg-[#2C3B94]',
        accentText: 'text-white',
        subCategories: [
          { categoryKey: 'content-books', label: '도서 · 문학', sublabel: '가볍게 읽기 좋은 책', weight: 55 },
          { categoryKey: 'software-education-study', label: '공부 · 시험 앱', sublabel: '짧은 퀴즈·단어 복습', weight: 45 },
        ],
      },
      {
        id: 'other-lunch',
        label: '기타',
        pctWeekday: 8,
        pctWeekend: 9,
        tagline: '힐링 스파 · 전체 636개 카테고리',
        isOther: true,
        surfaceBg: 'bg-[#E9ECF4]',
        surfaceHover: 'hover:bg-[#DDE2EE]',
        textColor: 'text-[#2C3347]',
        mutedColor: 'text-[#5A637A]',
        accentBg: 'bg-[#3C455E]',
        accentText: 'text-white',
        subCategories: [
          { categoryKey: 'services-beauty-spa', label: '스파 · 마사지', sublabel: '점심 릴렉스 케어', weight: 50, regionalLeaf: 'services-beauty-spa' },
          { categoryKey: 'content-tv', label: 'TV · 스트리밍', sublabel: '밥친구 영상 추천', weight: 50 },
        ],
      },
    ],
  },
  {
    id: 'afternoon',
    label: '오후',
    rangeLabel: '14:00 – 17:59',
    startHour: 14,
    endHour: 17,
    headline: '나른한 오후, 리프레시하거나 몰입하거나',
    theme: THEME_DAY,
    activities: [
      {
        id: 'cafe-pm',
        label: '카페 · 여가',
        pctWeekday: 40,
        pctWeekend: 48,
        tagline: '오후 감성 카페·영화·스파로 기분 전환',
        surfaceBg: 'bg-[#D5F0FA]',
        surfaceHover: 'hover:bg-[#C3E7F7]',
        textColor: 'text-[#0E394C]',
        mutedColor: 'text-[#31637A]',
        accentBg: 'bg-[#125570]',
        accentText: 'text-white',
        subCategories: [
          { categoryKey: 'places-cafes', label: '카페 · 베이커리', sublabel: '오후 디저트·카공 스팟', weight: 46, regionalLeaf: 'places-cafes' },
          { categoryKey: 'content-film', label: '영화 · 시네마', sublabel: '오후에 보기 좋은 영화', weight: 30 },
          { categoryKey: 'services-beauty-spa', label: '스파 · 마사지', sublabel: '나른한 오후 힐링', weight: 24, regionalLeaf: 'services-beauty-spa' },
        ],
      },
      {
        id: 'study-pm',
        label: '공부 · 몰입',
        pctWeekday: 32,
        pctWeekend: 22,
        tagline: '오후 딥워크 스터디카페와 인강',
        surfaceBg: 'bg-[#DDE4FF]',
        surfaceHover: 'hover:bg-[#CED8FF]',
        textColor: 'text-[#182256]',
        mutedColor: 'text-[#424E8A]',
        accentBg: 'bg-[#2C3B94]',
        accentText: 'text-white',
        subCategories: [
          { categoryKey: 'places-study-cafes', label: '스터디카페', sublabel: '동네 인기 스터디카페', weight: 44, regionalLeaf: 'places-study-cafes' },
          { categoryKey: 'services-education-online', label: '인터넷 강의', sublabel: '커리어·스킬업 강의', weight: 32 },
          { categoryKey: 'software-education-study', label: '공부 · 시험 앱', sublabel: '집중 타이머·플래시카드', weight: 24 },
        ],
      },
      {
        id: 'fitness-pm',
        label: '야외 · 운동',
        pctWeekday: 18,
        pctWeekend: 21,
        tagline: '오후 텐션 올리는 헬스·요가',
        surfaceBg: 'bg-[#D6F3E5]',
        surfaceHover: 'hover:bg-[#C3EBD8]',
        textColor: 'text-[#0E3F2C]',
        mutedColor: 'text-[#2D6E54]',
        accentBg: 'bg-[#156948]',
        accentText: 'text-white',
        subCategories: [
          { categoryKey: 'services-fitness-gyms', label: '헬스장', sublabel: '동네 헬스장 AI 비교', weight: 55, regionalLeaf: 'services-fitness-gyms' },
          { categoryKey: 'services-fitness-yoga', label: '요가 · 필라테스', sublabel: '체형·힐링 클래스', weight: 45 },
        ],
      },
      {
        id: 'other-pm',
        label: '기타',
        pctWeekday: 10,
        pctWeekend: 9,
        tagline: '선물·꽃집·전체 636개 카테고리',
        isOther: true,
        surfaceBg: 'bg-[#E9ECF4]',
        surfaceHover: 'hover:bg-[#DDE2EE]',
        textColor: 'text-[#2C3347]',
        mutedColor: 'text-[#5A637A]',
        accentBg: 'bg-[#3C455E]',
        accentText: 'text-white',
        subCategories: [
          { categoryKey: 'services-events-florists', label: '꽃집', sublabel: '기분 전환 꽃다발', weight: 50, regionalLeaf: 'services-events-florists' },
          { categoryKey: 'content-books', label: '도서 · 문학', sublabel: '오후 독서 추천', weight: 50 },
        ],
      },
    ],
  },
  {
    id: 'evening',
    label: '저녁',
    rangeLabel: '18:00 – 20:59',
    startHour: 18,
    endHour: 20,
    headline: '퇴근·하교 후 황금 3시간, 오늘 저녁엔 뭐 할까요?',
    theme: THEME_EVENING,
    activities: [
      {
        id: 'dinner-eve',
        label: '저녁 · 다이닝',
        pctWeekday: 44,
        pctWeekend: 48,
        tagline: '저녁 모임·데이트 식당과 와인 페어링',
        surfaceBg: 'bg-[#FFE4D6]',
        surfaceHover: 'hover:bg-[#FDD6C2]',
        textColor: 'text-[#4F210B]',
        mutedColor: 'text-[#87492A]',
        accentBg: 'bg-[#A64317]',
        accentText: 'text-white',
        subCategories: [
          { categoryKey: 'places-dining', label: '식당 · 다이닝', sublabel: '우리 동네 저녁 맛집', weight: 62, regionalLeaf: 'places-dining' },
          { categoryKey: 'products-food-wine', label: '와인', sublabel: '저녁 분위기 살리는 픽', weight: 38 },
        ],
      },
      {
        id: 'fitness-eve',
        label: '퇴근 후 운동',
        pctWeekday: 26,
        pctWeekend: 20,
        tagline: '스트레스 날리는 오운완 헬스·필라테스',
        surfaceBg: 'bg-[#D6F3E5]',
        surfaceHover: 'hover:bg-[#C3EBD8]',
        textColor: 'text-[#0E3F2C]',
        mutedColor: 'text-[#2D6E54]',
        accentBg: 'bg-[#156948]',
        accentText: 'text-white',
        subCategories: [
          { categoryKey: 'services-fitness-gyms', label: '헬스장', sublabel: '글로벌 vs 네이버 AI 픽', weight: 56, regionalLeaf: 'services-fitness-gyms' },
          { categoryKey: 'services-fitness-yoga', label: '요가 · 필라테스', sublabel: '퇴근 후 리커버리', weight: 44 },
        ],
      },
      {
        id: 'study-eve',
        label: '저녁 공부 · 여가',
        pctWeekday: 21,
        pctWeekend: 23,
        tagline: '퇴근 후 인강·스터디카페 또는 영화 한 편',
        surfaceBg: 'bg-[#E5E2FF]',
        surfaceHover: 'hover:bg-[#D8D3FF]',
        textColor: 'text-[#221A59]',
        mutedColor: 'text-[#4E458E]',
        accentBg: 'bg-[#3C2F96]',
        accentText: 'text-white',
        subCategories: [
          { categoryKey: 'services-education-online', label: '인터넷 강의', sublabel: '퇴근 후 자기계발', weight: 38 },
          { categoryKey: 'places-study-cafes', label: '스터디카페', sublabel: '저녁 집중 세션', weight: 32, regionalLeaf: 'places-study-cafes' },
          { categoryKey: 'content-film', label: '영화 · 시네마', sublabel: '저녁 힐링 영화', weight: 30 },
        ],
      },
      {
        id: 'other-eve',
        label: '기타',
        pctWeekday: 9,
        pctWeekend: 9,
        tagline: '스파 · 카페 · 636개 전체 카테고리',
        isOther: true,
        surfaceBg: 'bg-[#EBE9F3]',
        surfaceHover: 'hover:bg-[#DFDCEB]',
        textColor: 'text-[#312D45]',
        mutedColor: 'text-[#625C7A]',
        accentBg: 'bg-[#463F63]',
        accentText: 'text-white',
        subCategories: [
          { categoryKey: 'services-beauty-spa', label: '스파 · 마사지', sublabel: '하루 피로 풀기', weight: 50, regionalLeaf: 'services-beauty-spa' },
          { categoryKey: 'places-cafes', label: '저녁 카페', sublabel: '식후 디저트·수다', weight: 50, regionalLeaf: 'places-cafes' },
        ],
      },
    ],
  },
  {
    id: 'night',
    label: '밤',
    rangeLabel: '21:00 – 23:59',
    startHour: 21,
    endHour: 23,
    headline: '하루를 마무리하는 밤, 남들은 이렇게 보내고 있어요',
    theme: THEME_NIGHT,
    activities: [
      {
        id: 'leisure-night',
        label: '여가',
        pctWeekday: 51,
        pctWeekend: 56,
        tagline: 'TV · 스트리밍 · 영화 · 게임으로 하루 힐링',
        surfaceBg: 'bg-[#DFE4FF]',
        surfaceHover: 'hover:bg-[#D1D8FF]',
        textColor: 'text-[#172054]',
        mutedColor: 'text-[#424C86]',
        accentBg: 'bg-[#2C3A8F]',
        accentText: 'text-white',
        subCategories: [
          { categoryKey: 'content-tv', label: 'TV · 스트리밍', sublabel: '오늘 밤 정주행 1위', weight: 46 },
          { categoryKey: 'content-film', label: '영화 · 시네마', sublabel: '여운 남는 밤 영화', weight: 28 },
          { categoryKey: 'content-gaming', label: '게임', sublabel: '퇴근 후 가볍게 한 판', weight: 26 },
        ],
      },
      {
        id: 'study-night',
        label: '공부',
        pctWeekday: 25,
        pctWeekend: 19,
        tagline: '지금 이 시각에도 켜져 있는 공부 앱과 스터디카페',
        surfaceBg: 'bg-[#D5EFFA]',
        surfaceHover: 'hover:bg-[#C3E6F6]',
        textColor: 'text-[#0E394C]',
        mutedColor: 'text-[#31637A]',
        accentBg: 'bg-[#125570]',
        accentText: 'text-white',
        subCategories: [
          { categoryKey: 'software-education-study', label: '공부 · 시험 앱', sublabel: '열품타 · Anki 등 인기 학습 앱', weight: 46 },
          { categoryKey: 'places-study-cafes', label: '스터디카페', sublabel: '내 동네 밤샘 집중 스팟', weight: 32, regionalLeaf: 'places-study-cafes' },
          { categoryKey: 'content-books', label: '도서 · 문학', sublabel: '자기 전 20분 독서', weight: 22 },
        ],
      },
      {
        id: 'night-snack',
        label: '야외산책 · 야식',
        pctWeekday: 15,
        pctWeekend: 16,
        tagline: '밤 산책 후 간편식·와인·야간 카페',
        surfaceBg: 'bg-[#FCE8D8]',
        surfaceHover: 'hover:bg-[#F9DAC1]',
        textColor: 'text-[#4F260A]',
        mutedColor: 'text-[#874D24]',
        accentBg: 'bg-[#9E4B12]',
        accentText: 'text-white',
        subCategories: [
          { categoryKey: 'products-food-instant', label: '라면 · 간편식', sublabel: '야식 AI 합의 랭킹', weight: 44 },
          { categoryKey: 'products-food-wine', label: '와인', sublabel: '하루 끝 와인 한 잔', weight: 32 },
          { categoryKey: 'places-cafes', label: '심야 카페', sublabel: '동네 늦게 여는 카페', weight: 24, regionalLeaf: 'places-cafes' },
        ],
      },
      {
        id: 'other-night',
        label: '기타',
        pctWeekday: 9,
        pctWeekend: 9,
        tagline: '인강 · 호캉스 · 636개 전체 카테고리 탐색',
        isOther: true,
        surfaceBg: 'bg-[#E9ECF4]',
        surfaceHover: 'hover:bg-[#DDE2EE]',
        textColor: 'text-[#2C3347]',
        mutedColor: 'text-[#5A637A]',
        accentBg: 'bg-[#3C455E]',
        accentText: 'text-white',
        subCategories: [
          { categoryKey: 'services-education-online', label: '인터넷 강의', sublabel: '내일을 위한 강의 찾기', weight: 50 },
          { categoryKey: 'places-accommodations', label: '호캉스 · 숙박', sublabel: '주말 여행 계획', weight: 50 },
        ],
      },
    ],
  },
];

export function getTimeBlockForHour(hour: number): TimeBlockPreset {
  const h = ((hour % 24) + 24) % 24;
  return TIME_BLOCKS.find((b) => h >= b.startHour && h <= b.endHour) || TIME_BLOCKS[TIME_BLOCKS.length - 1];
}

export interface OccasionSlot {
  time: string;
  title: string;
  subtitle: string;
  categoryKey: string;
  regionalLeaf?: string;
}

export interface OccasionPreset {
  id: string;
  name: string;
  emoji: string;
  tagline: string;
  slots: OccasionSlot[];
}

export const OCCASION_PRESETS: OccasionPreset[] = [
  {
    id: 'birthday',
    name: '생일 축하 코스',
    emoji: '🎂',
    tagline: '힐링 스파부터 센스 있는 주얼리 선물·와인까지',
    slots: [
      { time: '13:00', title: '힐링 스파 · 마사지', subtitle: '주인공 피로 싹 풀기', categoryKey: 'services-beauty-spa', regionalLeaf: 'services-beauty-spa' },
      { time: '15:30', title: '디저트 · 케이크 카페', subtitle: '생일 인증샷 스팟', categoryKey: 'places-cafes', regionalLeaf: 'places-cafes' },
      { time: '18:00', title: '기념 주얼리 선물', subtitle: '글로벌 vs 한국 AI 인기 브랜드', categoryKey: 'products-fashion-jewelry' },
      { time: '20:00', title: '와인 · 저녁 만찬', subtitle: '축배를 들 추천 와인', categoryKey: 'products-food-wine' },
    ],
  },
  {
    id: 'anniversary-100',
    name: '100일 · 커플 기념일',
    emoji: '💐',
    tagline: '카페 → 꽃 선물 → 다이닝 → 호캉스까지 AI 교차검증 풀코스',
    slots: [
      { time: '14:00', title: '무드 카페 · 디저트', subtitle: '분위기 띄우는 첫 코스', categoryKey: 'places-cafes', regionalLeaf: 'places-cafes' },
      { time: '16:30', title: '꽃다발 · 서프라이즈', subtitle: '동네 인기 플로리스트 픽', categoryKey: 'services-events-florists', regionalLeaf: 'services-events-florists' },
      { time: '19:00', title: '기념일 다이닝', subtitle: '실패 없는 저녁 코스', categoryKey: 'places-dining', regionalLeaf: 'places-dining' },
      { time: '21:30', title: '호캉스 · 야경 마무리', subtitle: '특별한 하루의 피날레', categoryKey: 'places-accommodations' },
    ],
  },
  {
    id: 'year-end',
    name: '연말 · 신년 특별한 날',
    emoji: '✨',
    tagline: '한 해를 마무리하고 새해를 여는 감성 타임라인',
    slots: [
      { time: '14:00', title: '연말 감성 카페', subtitle: '한 해 회고 & 다이어리 타임', categoryKey: 'places-cafes', regionalLeaf: 'places-cafes' },
      { time: '16:30', title: '인생 영화 감상', subtitle: '여운 남는 AI 추천 명작', categoryKey: 'content-film' },
      { time: '19:00', title: '연말 다이닝', subtitle: '특별한 저녁 식사', categoryKey: 'places-dining', regionalLeaf: 'places-dining' },
      { time: '21:30', title: '호캉스 · 카운트다운', subtitle: '특별한 밤 숙소 추천', categoryKey: 'places-accommodations' },
    ],
  },
  {
    id: 'payday',
    name: '월급날 나를 위한 플렉스',
    emoji: '💳',
    tagline: '한 달 고생한 나에게 주는 완벽한 보상 루틴',
    slots: [
      { time: '14:00', title: '프리미엄 스파', subtitle: '뭉친 어깨·피로 해소', categoryKey: 'services-beauty-spa', regionalLeaf: 'services-beauty-spa' },
      { time: '16:30', title: '셀프 선물 · 주얼리', subtitle: '오래 두고 쓸 아이템 픽', categoryKey: 'products-fashion-jewelry' },
      { time: '19:00', title: '맛집 다이닝', subtitle: '미뤄뒀던 동네 맛집 정복', categoryKey: 'places-dining', regionalLeaf: 'places-dining' },
      { time: '21:30', title: '와인 & 홈 시네마', subtitle: '기분 좋은 밤 마무리', categoryKey: 'products-food-wine' },
    ],
  },
  {
    id: 'godsaeng',
    name: '공휴일 · 주말 갓생 루틴',
    emoji: '🔥',
    tagline: '쉬는 날을 알차게 채우는 공부·운동·독서 황금 루틴',
    slots: [
      { time: '09:30', title: '건강한 모닝 식사', subtitle: '가볍고 든든한 하루 시작', categoryKey: 'products-food-breakfast' },
      { time: '11:00', title: '스터디카페 몰입', subtitle: '2시간 딥워크 집중 세션', categoryKey: 'places-study-cafes', regionalLeaf: 'places-study-cafes' },
      { time: '14:30', title: '인강 · 스킬업', subtitle: '커리어 성장 온라인 강의', categoryKey: 'services-education-online' },
      { time: '17:30', title: '헬스 · 오운완', subtitle: '땀 흘리며 에너지 리셋', categoryKey: 'services-fitness-gyms', regionalLeaf: 'services-fitness-gyms' },
    ],
  },
];

export const REGIONAL_LEAF_LABELS: Record<string, string> = {
  'places-cafes': '카페 · 베이커리',
  'places-dining': '식당 · 다이닝',
  'places-study-cafes': '스터디카페',
  'services-fitness-gyms': '헬스장',
  'services-beauty-spa': '스파 · 마사지',
  'services-events-florists': '꽃집',
};

export const AI_LENS_OPTIONS: Array<{ id: AiLens; label: string }> = [
  { id: 'all', label: '전체 합의' },
  { id: 'unanimous', label: 'AI 만장일치' },
  { id: 'naver', label: '네이버 AI' },
  { id: 'global', label: '글로벌 AI' },
  { id: 'rising', label: '급상승 ↑' },
];

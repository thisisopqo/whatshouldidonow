import type { BadgeType, PlanItem } from '../types/genrank';

export const BADGE_META: Record<BadgeType, { label: string; shortLabel: string; bg: string; text: string; border: string }> = {
  unanimous: {
    label: 'AI 만장일치 픽',
    shortLabel: 'AI 합의',
    bg: 'bg-indigo-50',
    text: 'text-indigo-700',
    border: 'border-indigo-200',
  },
  naver_pick: {
    label: '네이버 AI 선호',
    shortLabel: '네이버 AI ↑',
    bg: 'bg-emerald-50',
    text: 'text-emerald-700',
    border: 'border-emerald-200',
  },
  global_pick: {
    label: '글로벌 AI 선호',
    shortLabel: 'GPT·Claude ↑',
    bg: 'bg-sky-50',
    text: 'text-sky-700',
    border: 'border-sky-200',
  },
  rising: {
    label: '주간 급상승',
    shortLabel: '급상승 ↑',
    bg: 'bg-rose-50',
    text: 'text-rose-700',
    border: 'border-rose-200',
  },
  standard: {
    label: 'GenRank 추천',
    shortLabel: '추천',
    bg: 'bg-slate-100',
    text: 'text-slate-700',
    border: 'border-slate-200',
  },
};

export function encodePlanToHash(title: string, items: PlanItem[]): string {
  const payload = {
    t: title,
    i: items.map((x) => ({
      u: x.uid,
      n: x.name,
      ck: x.categoryKey,
      cl: x.categoryLabel,
      ts: x.timeSlot || '',
      sc: x.scope,
      rl: x.regionLabel || '',
      r: x.rank,
      b: x.badge,
      m: x.metricSummary,
      g: x.genrankUrl,
    })),
  };
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return `#plan=${encodeURIComponent(btoa(binary))}`;
}

export function decodePlanFromHash(hash: string): { title: string; items: PlanItem[] } | null {
  if (!hash.startsWith('#plan=')) return null;
  try {
    const raw = decodeURIComponent(hash.slice('#plan='.length));
    const binary = atob(raw);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as {
      t?: string;
      i?: Array<Record<string, unknown>>;
    };
    if (!Array.isArray(parsed.i)) return null;
    const items: PlanItem[] = parsed.i.map((x) => ({
      uid: String(x.u || Math.random()),
      name: String(x.n || ''),
      categoryKey: String(x.ck || ''),
      categoryLabel: String(x.cl || ''),
      timeSlot: x.ts ? String(x.ts) : undefined,
      scope: x.sc === 'regional' ? 'regional' : 'national',
      regionLabel: x.rl ? String(x.rl) : undefined,
      rank: Number(x.r || 1),
      badge: (x.b as BadgeType) || 'standard',
      metricSummary: String(x.m || ''),
      genrankUrl: String(x.g || 'https://www.genrank.com'),
    }));
    return { title: String(parsed.t || '오늘의 AI 교차검증 플랜'), items };
  } catch {
    return null;
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function downloadPlanCardPng(title: string, items: PlanItem[], weekStart: string) {
  const width = 1080;
  const cardHeight = Math.max(1080, 440 + items.length * 168);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = cardHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Gradient background
  const grad = ctx.createLinearGradient(0, 0, width, cardHeight);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(0.55, '#1e1b4b');
  grad.addColorStop(1, '#0f172a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, cardHeight);

  // Subtle decorative circles
  ctx.fillStyle = 'rgba(99, 102, 241, 0.18)';
  ctx.beginPath();
  ctx.arc(930, 140, 220, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(14, 165, 233, 0.12)';
  ctx.beginPath();
  ctx.arc(140, cardHeight - 160, 240, 0, Math.PI * 2);
  ctx.fill();

  // Top badge
  drawRoundedRect(ctx, 72, 72, 370, 48, 24);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fill();
  ctx.fillStyle = '#c7d2fe';
  ctx.font = '600 22px Pretendard, system-ui, sans-serif';
  ctx.fillText('NOWRANK × GenRank.com', 100, 104);

  // Title
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 50px Pretendard, system-ui, sans-serif';
  ctx.fillText(title.slice(0, 22), 72, 192);

  // Subtitle / date
  const nowStr = new Date().toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'short',
  });
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 26px Pretendard, system-ui, sans-serif';
  ctx.fillText(`${nowStr}  ·  GenRank 에디션 ${weekStart}`, 72, 242);

  // Items
  let y = 295;
  items.forEach((item, idx) => {
    drawRoundedRect(ctx, 72, y, width - 144, 142, 24);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.fill();

    // Index / Time pill
    const pillLabel = item.timeSlot || `STEP ${idx + 1}`;
    drawRoundedRect(ctx, 102, y + 26, 128, 40, 12);
    ctx.fillStyle = '#eef2ff';
    ctx.fill();
    ctx.fillStyle = '#4338ca';
    ctx.font = '700 22px Pretendard, system-ui, sans-serif';
    ctx.fillText(pillLabel, 120, y + 54);

    // Category + region
    ctx.fillStyle = '#64748b';
    ctx.font = '600 22px Pretendard, system-ui, sans-serif';
    const metaText = item.regionLabel
      ? `${item.regionLabel} · ${item.categoryLabel}`
      : `전국 · ${item.categoryLabel}`;
    ctx.fillText(metaText, 248, y + 53);

    // Brand / Place Name
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 34px Pretendard, system-ui, sans-serif';
    ctx.fillText(item.name.slice(0, 26), 102, y + 112);

    // Rank & badge right aligned
    const badgeInfo = BADGE_META[item.badge];
    const rightText = `GenRank #${item.rank} · ${badgeInfo.shortLabel}`;
    ctx.font = '700 22px Pretendard, system-ui, sans-serif';
    const tw = ctx.measureText(rightText).width;
    drawRoundedRect(ctx, width - 102 - tw - 32, y + 80, tw + 32, 42, 12);
    ctx.fillStyle = '#f1f5f9';
    ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.fillText(rightText, width - 102 - tw - 16, y + 109);

    y += 164;
  });

  // Footer attribution
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(72, cardHeight - 122, width - 144, 1);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 22px Pretendard, system-ui, sans-serif';
  ctx.fillText('Source: GenRank.com  |  6개 AI 모델(GPT·Claude·Gemini·Naver AI) 교차검증', 72, cardHeight - 72);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 19px Pretendard, system-ui, sans-serif';
  ctx.fillText('원순위·점수는 GenRank 공식 지표이며, AI 합의/선호 배지는 NOWRANK 파생 지표입니다.', 72, cardHeight - 36);

  const link = document.createElement('a');
  link.download = `nowrank-plan-${weekStart}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

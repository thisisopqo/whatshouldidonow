import { useState } from 'react';
import { Check, Copy, Download, ExternalLink, Trash2, X } from 'lucide-react';
import type { PlanItem } from '../types/genrank';
import { BADGE_META, downloadPlanCardPng, encodePlanToHash } from '../lib/planCard';

interface PlanCardModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  onTitleChange: (title: string) => void;
  items: PlanItem[];
  onRemoveItem: (uid: string) => void;
  onClearAll: () => void;
  weekStart: string;
}

export function PlanCardModal({
  open,
  onClose,
  title,
  onTitleChange,
  items,
  onRemoveItem,
  onClearAll,
  weekStart,
}: PlanCardModalProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleCopyLink = async () => {
    const hash = encodePlanToHash(title, items);
    const url = `${window.location.origin}${window.location.pathname}${hash}`;
    window.history.replaceState(null, '', hash);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt('아래 공유 링크를 복사하세요:', url);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white/95 px-5 py-4 backdrop-blur-xs">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
              NOWRANK × GenRank.com
            </p>
            <h2 className="text-lg font-extrabold text-slate-900">AI 교차검증 플랜 카드</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Editable Title */}
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">플랜 카드 제목</label>
            <input
              type="text"
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-bold text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>

          {/* Visual Card Preview */}
          <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-5 text-white shadow-lg">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-indigo-200">
                NOWRANK × GenRank.com
              </span>
              <span className="text-[11px] text-slate-400">에디션 {weekStart}</span>
            </div>
            <h3 className="mt-3 text-xl font-extrabold">{title || '오늘의 AI 교차검증 플랜'}</h3>

            {items.length === 0 ? (
              <p className="mt-4 rounded-xl bg-white/10 p-4 text-center text-xs text-slate-300">
                아직 담긴 항목이 없습니다. 관심 있는 추천 카드에서 ‘플랜 담기’를 눌러 보세요.
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {items.map((item, idx) => {
                  const badge = BADGE_META[item.badge];
                  return (
                    <div
                      key={item.uid}
                      className="flex items-center justify-between gap-2 rounded-xl bg-white p-3 text-slate-900"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                          <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-indigo-700 font-bold">
                            {item.timeSlot || `STEP ${idx + 1}`}
                          </span>
                          <span className="truncate">
                            {item.regionLabel ? `${item.regionLabel} · ` : '전국 · '}
                            {item.categoryLabel}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-sm font-extrabold">{item.name}</p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                          <span>{item.metricSummary}</span>
                          <span className={`rounded-full px-1.5 py-0.2 text-[10px] font-semibold ${badge.bg} ${badge.text}`}>
                            {badge.shortLabel}
                          </span>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <a
                          href={item.genrankUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                          title="GenRank 원본 출처"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.uid)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          title="삭제"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mt-4 border-t border-white/10 pt-3 text-[11px] text-slate-400">
              Source: <a href="https://www.genrank.com" target="_blank" rel="noreferrer" className="underline text-indigo-200">GenRank.com</a> · 6개 AI 서피스 교차검증 결과 기반
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {items.length > 0 ? (
              <button
                type="button"
                onClick={onClearAll}
                className="text-xs font-semibold text-slate-400 hover:text-rose-600 cursor-pointer"
              >
                전체 비우기
              </button>
            ) : (
              <span />
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={items.length === 0}
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                {copied ? '링크 복사됨!' : '공유 링크 복사'}
              </button>
              <button
                type="button"
                disabled={items.length === 0}
                onClick={() => downloadPlanCardPng(title || '오늘의 AI 교차검증 플랜', items, weekStart)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-40 cursor-pointer"
              >
                <Download className="h-4 w-4" />
                PNG 이미지 저장
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

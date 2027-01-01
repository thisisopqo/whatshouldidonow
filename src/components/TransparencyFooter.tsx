import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Database, ExternalLink } from 'lucide-react';
import type { ManifestData } from '../types/genrank';
import { getLoaderMetrics, subscribeLoaderMetrics, type LoaderMetrics } from '../lib/dataLoader';

interface TransparencyFooterProps {
  manifest: ManifestData | null;
}

export function TransparencyFooter({ manifest }: TransparencyFooterProps) {
  const [open, setOpen] = useState(false);
  const [metrics, setMetrics] = useState<LoaderMetrics>(() => getLoaderMetrics());

  useEffect(() => {
    return subscribeLoaderMetrics(() => setMetrics(getLoaderMetrics()));
  }, []);

  return (
    <footer className="mt-12 border-t border-slate-200 bg-white/80">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-slate-800">NOWRANK</span>
            <span>·</span>
            <span>
              Source:{' '}
              <a
                href="https://www.genrank.com"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-0.5 font-semibold text-indigo-600 hover:underline"
              >
                GenRank.com <ExternalLink className="h-3 w-3" />
              </a>
            </span>
            {manifest && (
              <>
                <span>·</span>
                <span>에디션 {manifest.week_start} (v{manifest.methodology_version})</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <Database className="h-3.5 w-3.5 text-indigo-600" />
            데이터 투명성 & 샤딩 캐시 ({(metrics.totalBytesLoaded / 1024).toFixed(1)} KB 로드 · 캐시 히트 {metrics.cacheHits}회)
            {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>

        {open && (
          <div className="mt-4 grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 sm:grid-cols-3">
            <div>
              <p className="font-bold text-slate-800">1. 데이터 출처 및 지표 구분</p>
              <p className="mt-1 leading-relaxed">
                모든 브랜드·매장 순위, 점수, 6개 AI 서피스별 언급 횟수, 원문 답변 및 인용 URL은{' '}
                <strong>GenRank API v2</strong> 실데이터입니다. AI 만장일치·글로벌/네이버 편차·주간 변동폭은 원수치를 바탕으로 NOWRANK가 계산한 파생 지표입니다.
              </p>
            </div>
            <div>
              <p className="font-bold text-slate-800">2. 시간대 분포 맥락 (상단 15%)</p>
              <p className="mt-1 leading-relaxed">
                상단 시간대별 활동 비율은 통계청(KOSTAT) 생활시간조사 일반 패턴을 참고한 진입 맥락이며, 가짜 실시간 접속자 수나 하드코딩 랭킹을 일절 사용하지 않습니다.
              </p>
            </div>
            <div>
              <p className="font-bold text-slate-800">3. 정적 샤딩 + 메모리 Memoization</p>
              <p className="mt-1 leading-relaxed">
                네트워크 로드: <strong>{metrics.networkFetches}개 샤드 ({(metrics.totalBytesLoaded / 1024).toFixed(1)} KB)</strong> / 메모리 캐시 적중: <strong>{metrics.cacheHits}회</strong>.
                <br />
                로드된 키: <span className="font-mono text-[10px]">{metrics.loadedKeys.join(', ') || 'none'}</span>
              </p>
            </div>
          </div>
        )}
      </div>
    </footer>
  );
}

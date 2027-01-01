import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { SlidersHorizontal } from 'lucide-react';
import type { TimeTheme } from '../data/presets';
import { EASE_ENTER, MORPH_TRANSITION } from '../lib/motion';
import { formatKstDateKo, getKstParts } from '../lib/time';

interface GalaxyClockWidgetProps {
  theme: TimeTheme;
  simulatedHour: number | null;
  onSimulatedHourChange: (hour: number | null) => void;
  isWeekend: boolean;
  onToggleWeekend: () => void;
  compact?: boolean;
  onClickIntro?: () => void;
}

export function GalaxyClockWidget({
  theme,
  simulatedHour,
  onSimulatedHourChange,
  isWeekend,
  onToggleWeekend,
  compact = false,
  onClickIntro,
}: GalaxyClockWidgetProps) {
  const [now, setNow] = useState<Date>(() => new Date());
  const [showControls, setShowControls] = useState(false);

  // Smooth 60fps sweep second hand
  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      setNow(new Date());
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const kst = getKstParts(now);
  const displayHour = simulatedHour !== null ? simulatedHour : kst.hour;
  const minutes = kst.minute;
  const seconds = kst.second + now.getMilliseconds() / 1000;

  const secondDeg = seconds * 6;
  const minuteDeg = (minutes + seconds / 60) * 6;
  const hourDeg = ((displayHour % 12) + minutes / 60) * 30;

  const dateText = formatKstDateKo(now);

  const hh = String(displayHour).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const ss = String(Math.floor(seconds)).padStart(2, '0');

  return (
    <div className="flex flex-col h-full">
      {/* Animated Date Line */}
      <motion.div
        layout="position"
        transition={MORPH_TRANSITION}
        className="mb-3.5 flex items-center justify-between px-1"
      >
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#2E7CF6] animate-pulse" />
          <span className="text-base sm:text-lg font-bold tracking-tight text-[#14161A]">
            {dateText}
          </span>
        </div>
        {simulatedHour !== null && (
          <span className="rounded-full bg-[#E2EDFF] px-3 py-1 text-[11px] font-bold text-[#2E7CF6]">
            미리보기 중
          </span>
        )}
      </motion.div>

      {/* Main Galaxy M3 Expressive Squircle Clock Container */}
      <motion.div
        layoutId="galaxy-clock-shell"
        onClick={onClickIntro}
        transition={MORPH_TRANSITION}
        style={{ borderRadius: 36 }}
        className={`relative overflow-hidden flex-1 flex flex-col justify-between ${theme.clockCardBg} ${theme.clockText} shadow-xl shadow-slate-900/12 ${
          compact ? 'p-7 sm:p-9 min-h-[450px] sm:min-h-[490px]' : 'p-9 sm:p-11 min-h-[440px]'
        } ${onClickIntro ? 'cursor-pointer' : ''}`}
      >
        {/* Soft expressive ambient glow */}
        <div
          className="pointer-events-none absolute -top-24 -right-20 h-64 w-64 rounded-full opacity-25 blur-3xl"
          style={{ backgroundColor: theme.clockAccent }}
        />
        <div
          className="pointer-events-none absolute -bottom-24 -left-20 h-64 w-64 rounded-full opacity-18 blur-3xl"
          style={{ backgroundColor: theme.clockAccent }}
        />

        {/* Top subtle label */}
        <div className="relative flex items-center justify-between text-xs font-semibold opacity-80">
          <span>NOWRANK CLOCK</span>
          <span className="font-mono">UTC+9</span>
        </div>

        {/* Analog + Digital Hybrid Galaxy Clock */}
        <div className="relative flex flex-1 flex-col items-center justify-center py-4">
          <motion.div
            layout="position"
            transition={MORPH_TRANSITION}
            className={`relative flex items-center justify-center rounded-full border backdrop-blur-xs ${theme.clockDialBg} ${
              compact ? 'h-64 w-64 sm:h-72 sm:w-72' : 'h-72 w-72 sm:h-80 sm:w-80'
            }`}
          >
            <svg viewBox="0 0 240 240" className="h-full w-full">
              {Array.from({ length: 12 }).map((_, i) => {
                const isMajor = i % 3 === 0;
                const angle = i * 30;
                return (
                  <g key={i} transform={`rotate(${angle} 120 120)`}>
                    <rect
                      x={isMajor ? 117.5 : 118.5}
                      y={16}
                      width={isMajor ? 5 : 3}
                      height={isMajor ? 16 : 9}
                      rx={3}
                      fill="currentColor"
                      opacity={isMajor ? 0.92 : 0.35}
                    />
                  </g>
                );
              })}

              {/* Hour hand */}
              <g transform={`rotate(${hourDeg} 120 120)`}>
                <line
                  x1="120"
                  y1="126"
                  x2="120"
                  y2="68"
                  stroke="currentColor"
                  strokeWidth="7"
                  strokeLinecap="round"
                />
              </g>

              {/* Minute hand */}
              <g transform={`rotate(${minuteDeg} 120 120)`}>
                <line
                  x1="120"
                  y1="128"
                  x2="120"
                  y2="46"
                  stroke="currentColor"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  opacity="0.92"
                />
              </g>

              {/* Smooth sweeping second hand */}
              <g transform={`rotate(${secondDeg} 120 120)`}>
                <line
                  x1="120"
                  y1="138"
                  x2="120"
                  y2="34"
                  stroke={theme.clockAccent}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <circle cx="120" cy="34" r="3.5" fill={theme.clockAccent} />
              </g>

              <circle cx="120" cy="120" r="6.5" fill={theme.clockAccent} />
              <circle cx="120" cy="120" r="3" fill="#0f172a" />
            </svg>

            <div className="absolute bottom-9 rounded-full bg-black/28 px-4 py-1.5 font-mono text-base font-bold tracking-wider text-white backdrop-blur-md">
              {hh}:{mm}
              <span className="ml-0.5 text-xs opacity-70">:{ss}</span>
            </div>
          </motion.div>
        </div>

        {/* Bottom bar + collapsible simulator */}
        {compact && (
          <div className="relative space-y-3">
            <div className="flex w-full items-center justify-between text-xs">
              <span className={`font-medium ${theme.clockSubText}`}>
                한국 표준시 기준 (KST)
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowControls((v) => !v);
                }}
                className="m3-press inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/24 cursor-pointer"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                {showControls ? '닫기' : '다른 시간 보기'}
              </button>
            </div>

            {showControls && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.32, ease: EASE_ENTER }}
                onClick={(e) => e.stopPropagation()}
                className="w-full rounded-2xl bg-black/22 p-3.5 backdrop-blur-sm space-y-2.5 overflow-hidden"
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-white/95">시간대 시뮬레이션 ({hh}:00)</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={onToggleWeekend}
                      className="rounded-full bg-white/16 px-2.5 py-0.5 font-semibold text-white hover:bg-white/26 cursor-pointer"
                    >
                      {isWeekend ? '주말' : '평일'}
                    </button>
                    {simulatedHour !== null && (
                      <button
                        type="button"
                        onClick={() => onSimulatedHourChange(null)}
                        className="rounded-full bg-white/22 px-2.5 py-0.5 font-semibold text-white hover:bg-white/30 cursor-pointer"
                      >
                        현재 시각
                      </button>
                    )}
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={23}
                  value={displayHour}
                  onChange={(e) => onSimulatedHourChange(Number(e.target.value))}
                  className="w-full accent-white cursor-pointer"
                />
              </motion.div>
            )}
          </div>
        )}
      </motion.div>
    </div>
  );
}

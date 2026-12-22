import { useEffect, useState } from 'react';
import { GENERATED_ASSETS } from '../game/types';

interface Props {
  onReady: () => void;
}

const TIPS = [
  'Cross the white Solaris Arch Bridge south or take the Marina ferry to reach Hole in the Wall.',
  'Rain makes coastal asphalt slick and reflective—feather the handbrake around beach turns.',
  'Switch between Sam Mercer and Harper Vale anytime inside the in-game phone.',
  'Adaptive resolution adjusts quietly to keep frame pacing smooth on mobile hardware.',
];

export function LoadingScreen({ onReady }: Props) {
  const [progress, setProgress] = useState(8);
  const [tipIdx] = useState(() => Math.floor(Math.random() * TIPS.length));

  useEffect(() => {
    const start = performance.now();
    const duration = 1250;
    let raf = 0;
    const step = () => {
      const t = Math.min(1, (performance.now() - start) / duration);
      setProgress(Math.round(8 + t * 92));
      if (t < 1) {
        raf = requestAnimationFrame(step);
      } else {
        window.setTimeout(onReady, 160);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [onReady]);

  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-end bg-[#090e14] safe-bottom safe-left safe-right">
      <img
        src={tipIdx % 2 === 0 ? GENERATED_ASSETS.holeInWallArt : GENERATED_ASSETS.keyArt}
        alt="Solaris Coast loading scenery"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#080d14] via-[#080d14]/45 to-transparent" />

      <div className="relative z-10 px-6 sm:px-10 pb-10 max-w-2xl">
        <p className="text-xs font-medium tracking-[0.2em] text-[#e6b35f]">
          SOLARIS COAST · RAY GAMES
        </p>
        <p className="mt-2 text-sm sm:text-base text-[#ebe5d9] leading-relaxed">
          {TIPS[tipIdx]}
        </p>
        <div className="mt-5 flex items-center gap-4">
          <div className="flex-1 h-1.5 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full bg-[#e6b35f] transition-all duration-100"
              style={{ width: `${progress}%` }}
            />
          </div>
          <span className="font-mono-num text-xs text-[#d6dde5] w-10 text-right">
            {progress}%
          </span>
        </div>
        <p className="mt-2 text-[11px] text-[#9eb0c2]">
          Streaming coastal terrain, ocean shaders, and nearby city sectors…
        </p>
      </div>
    </div>
  );
}

import { useEffect } from 'react';
import { GENERATED_ASSETS } from '../game/types';

interface Props {
  onDone: () => void;
}

export function RayGamesIntro({ onDone }: Props) {
  useEffect(() => {
    const t = window.setTimeout(onDone, 2400);
    return () => window.clearTimeout(t);
  }, [onDone]);

  return (
    <button
      type="button"
      onClick={onDone}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#090d13] text-[#f5efe4] cursor-pointer focus:outline-none"
      aria-label="Skip Ray Games intro"
    >
      <div className="animate-ray-reveal flex flex-col items-center gap-5 px-6">
        <div className="w-24 h-24 rounded-2xl overflow-hidden shadow-2xl border border-amber-400/20 bg-[#0e141c]">
          <img
            src={GENERATED_ASSETS.emblem}
            alt="Ray Games emblem"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="text-center">
          <p className="font-display text-3xl sm:text-4xl font-bold tracking-[0.22em] text-[#f6ead3]">
            RAY GAMES
          </p>
          <p className="mt-1 text-xs tracking-[0.28em] text-[#9aa8b8]">
            ORIGINAL OPEN WORLD
          </p>
        </div>
      </div>
    </button>
  );
}

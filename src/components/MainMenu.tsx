import { GENERATED_ASSETS } from '../game/types';

interface Props {
  hasSave: boolean;
  onContinue: () => void;
  onNewGame: () => void;
  onOpenSettings: () => void;
}

export function MainMenu({ hasSave, onContinue, onNewGame, onOpenSettings }: Props) {
  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between safe-top safe-bottom safe-left safe-right">
      {/* Subtle scrim blending key art softly into the live 3D ocean scene */}
      <div className="absolute inset-0 pointer-events-none">
        <img
          src={GENERATED_ASSETS.keyArt}
          alt="Solaris Coast coastal highway key art"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-82"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#080d14]/95 via-[#080d14]/38 to-[#080d14]/45" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#080d14]/88 via-[#080d14]/40 to-transparent" />
      </div>

      {/* Top Ray Games crest */}
      <div className="relative z-10 flex items-center justify-between px-6 sm:px-10 pt-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg overflow-hidden border border-amber-300/25 bg-[#0e141c]">
            <img
              src={GENERATED_ASSETS.emblem}
              alt="Ray Games"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <span className="text-xs font-semibold tracking-[0.22em] text-[#e8d9be]">
            RAY GAMES
          </span>
        </div>
        <div className="text-xs text-[#c7d1dc]/80">
          Sam Mercer · Harper Vale · Hole in the Wall
        </div>
      </div>

      {/* Hero Title Lockup + Primary CTA */}
      <div className="relative z-10 flex flex-col gap-6 px-6 sm:px-10 pb-8 sm:pb-12 max-w-xl">
        {/* Bespoke inline SVG Title Lockup */}
        <div>
          <svg
            viewBox="0 0 460 118"
            className="w-[290px] sm:w-[400px] h-auto"
            role="img"
            aria-label="Solaris Coast"
          >
            <defs>
              <linearGradient id="solarisGold" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fff4dc" />
                <stop offset="55%" stopColor="#e8b86b" />
                <stop offset="100%" stopColor="#c47d3d" />
              </linearGradient>
            </defs>
            <rect x="0" y="96" width="84" height="3" fill="url(#solarisGold)" rx="1.5" />
            <text
              x="0"
              y="62"
              fill="url(#solarisGold)"
              fontFamily="Barlow Condensed, sans-serif"
              fontWeight="700"
              fontSize="74"
              letterSpacing="5"
            >
              SOLARIS
            </text>
            <text
              x="100"
              y="108"
              fill="#f3efe7"
              fontFamily="Barlow Condensed, sans-serif"
              fontWeight="600"
              fontSize="36"
              letterSpacing="12"
            >
              COAST
            </text>
          </svg>
          <p className="mt-3 text-sm sm:text-base text-[#d9d4ca] leading-relaxed max-w-md">
            Drive the sunlit waterfront, cross the Arch Bridge to Hole in the Wall, and explore the coast as Sam or Harper.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {hasSave ? (
            <button
              type="button"
              onClick={onContinue}
              className="min-h-[48px] px-7 rounded-lg bg-[#e2a84b] text-[#11151b] font-semibold text-sm tracking-wide hover:bg-[#ebb760] active:scale-[0.98] transition cursor-pointer whitespace-nowrap"
            >
              Continue Game
            </button>
          ) : (
            <button
              type="button"
              onClick={onNewGame}
              className="min-h-[48px] px-7 rounded-lg bg-[#e2a84b] text-[#11151b] font-semibold text-sm tracking-wide hover:bg-[#ebb760] active:scale-[0.98] transition cursor-pointer whitespace-nowrap"
            >
              Start Game
            </button>
          )}
          {hasSave && (
            <button
              type="button"
              onClick={onNewGame}
              className="min-h-[48px] px-5 rounded-lg bg-[#16202b] border border-white/15 text-[#f2ece1] font-medium text-sm hover:bg-[#1f2d3c] transition cursor-pointer whitespace-nowrap"
            >
              New Game
            </button>
          )}
          <button
            type="button"
            onClick={onOpenSettings}
            className="min-h-[48px] px-5 rounded-lg bg-[#101822]/90 border border-white/12 text-[#d5dce3] font-medium text-sm hover:bg-[#1b2633] transition cursor-pointer whitespace-nowrap"
          >
            Settings
          </button>
        </div>

        <p className="text-xs text-[#aeb9c6]/85">
          WASD Move · Mouse / Touch Drag Camera · E Enter Vehicle or Shop · Space Jump / Handbrake · P Phone · M Map
        </p>
      </div>
    </div>
  );
}

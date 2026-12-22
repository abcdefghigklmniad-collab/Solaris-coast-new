import { HUDState } from '../game/types';
import { ROAD_EDGES, getRoadNode } from '../game/WorldData';
import { Shield, Sun, CloudRain, Cloud, DollarSign, Phone, Map as MapIcon, Pause } from 'lucide-react';

interface Props {
  hud: HUDState;
  onOpenPhone: () => void;
  onOpenMap: () => void;
  onOpenPause: () => void;
  onAdvanceCall: () => void;
  onEndCall: () => void;
  onInteract: () => void;
}

function formatClock(hour: number): string {
  const h = Math.floor(hour) % 24;
  const m = Math.floor((hour - Math.floor(hour)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function HUD({
  hud,
  onOpenPhone,
  onOpenMap,
  onOpenPause,
  onAdvanceCall,
  onEndCall,
  onInteract,
}: Props) {
  const WeatherIcon =
    hud.weather === 'rain' || hud.weather === 'heavy_rain'
      ? CloudRain
      : hud.weather === 'cloudy'
        ? Cloud
        : Sun;

  // Minimap coordinate transform (centered on player, radius 160m)
  const mapR = 54;
  const worldSpan = 165;
  const toMini = (x: number, z: number) => ({
    x: mapR + ((x - hud.playerX) / worldSpan) * mapR,
    y: mapR + ((z - hud.playerZ) / worldSpan) * mapR,
  });

  return (
    <div className="fixed inset-0 z-20 pointer-events-none safe-top safe-bottom safe-left safe-right">
      {/* Subtle hit flash on combat impact */}
      {hud.combatHitFlash > 0.01 && (
        <div
          className="absolute inset-0 bg-amber-500/20 pointer-events-none"
          style={{ opacity: Math.min(1, hud.combatHitFlash * 2.5) }}
        />
      )}

      {/* TOP LEFT: Compact Minimap & Location */}
      <div className="absolute top-3 left-3 flex items-start gap-2.5">
        <button
          type="button"
          onClick={onOpenMap}
          className="pointer-events-auto relative w-[108px] h-[108px] rounded-xl overflow-hidden bg-[#0c1a24]/92 border border-white/18 shadow-lg cursor-pointer"
          aria-label="Open full map"
        >
          <svg viewBox="0 0 108 108" className="w-full h-full">
            <rect width="108" height="108" fill="#0d2636" />
            {/* Rough shoreline bands */}
            <rect
              x="0"
              y="0"
              width="108"
              height={Math.max(0, Math.min(108, toMini(0, 125).y))}
              fill="#2a392d"
            />
            <circle
              cx={toMini(-18, 342).x}
              cy={toMini(-18, 342).y}
              r={(96 / worldSpan) * mapR}
              fill="#354632"
            />
            {/* Roads */}
            {ROAD_EDGES.map((e, i) => {
              const a = getRoadNode(e.from);
              const b = getRoadNode(e.to);
              if (!a || !b) return null;
              const p1 = toMini(a.x, a.z);
              const p2 = toMini(b.x, b.z);
              return (
                <line
                  key={i}
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={e.surface === 'dirt' ? '#9e724d' : e.surface === 'bridge' ? '#e6e0d5' : '#6c7782'}
                  strokeWidth={e.surface === 'bridge' ? 3 : 2}
                />
              );
            })}
            {/* Routed waypoint line */}
            {hud.routePoints.length > 1 && (
              <polyline
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={hud.routePoints.map((pt) => {
                  const p = toMini(pt.x, pt.z);
                  return `${p.x},${p.y}`;
                }).join(' ')}
              />
            )}
            {/* Nearby markers */}
            {hud.minimapEntities.map((m, i) => {
              const p = toMini(m.x, m.z);
              if (p.x < -4 || p.x > 112 || p.y < -4 || p.y > 112) return null;
              const col =
                m.type === 'mission'
                  ? '#f59e0b'
                  : m.type === 'waypoint'
                    ? '#38bdf8'
                    : m.type === 'police'
                      ? '#ef4444'
                      : m.type === 'shop'
                        ? '#4ade80'
                        : '#cbd5e1';
              const r = m.type === 'mission' || m.type === 'waypoint' ? 3.5 : 2.3;
              return <circle key={i} cx={p.x} cy={p.y} r={r} fill={col} />;
            })}
            {/* Player heading chevron */}
            <g transform={`translate(${mapR}, ${mapR}) rotate(${(-hud.playerYaw * 180) / Math.PI + 180})`}>
              <polygon points="0,-5 4,4 0,2 -4,4" fill="#fff7e6" stroke="#111827" strokeWidth="0.7" />
            </g>
          </svg>
        </button>

        <div className="flex flex-col gap-1 pt-0.5 text-left">
          <div className="px-2.5 py-1 rounded-md bg-[#0b121a]/88 border border-white/12">
            <div className="text-xs font-semibold text-[#f3eee4] leading-tight">
              {hud.districtName}
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#aeb9c5] font-mono-num">
              <span>{formatClock(hud.timeOfDay)}</span>
              <span aria-hidden="true">·</span>
              <WeatherIcon className="w-3 h-3 text-[#e8b86b]" />
              <span className="capitalize">{hud.protagonist}</span>
            </div>
          </div>

          {/* Health & Stamina thin bars */}
          <div className="w-32 px-2 py-1.5 rounded-md bg-[#0b121a]/86 border border-white/10 flex flex-col gap-1">
            <div className="h-1.5 w-full bg-white/12 rounded-sm overflow-hidden">
              <div className="h-full bg-[#4ca86a]" style={{ width: `${hud.health}%` }} />
            </div>
            <div className="h-1 w-full bg-white/10 rounded-sm overflow-hidden">
              <div className="h-full bg-[#e6b35f]" style={{ width: `${hud.stamina}%` }} />
            </div>
          </div>
        </div>
      </div>

      {/* TOP RIGHT: Currency, Wanted Level, Quick Actions */}
      <div className="absolute top-3 right-3 flex flex-col items-end gap-2">
        <div className="flex items-center gap-2">
          <div className="px-3 py-1.5 rounded-md bg-[#0b121a]/90 border border-white/14 flex items-center gap-1.5 text-sm font-mono-num font-semibold text-[#f2dfb5]">
            <DollarSign className="w-3.5 h-3.5 text-[#e6b35f]" />
            <span>{hud.currency.toLocaleString()}</span>
          </div>

          <button
            type="button"
            onClick={onOpenPhone}
            className="pointer-events-auto relative w-10 h-10 rounded-lg bg-[#0b121a]/92 border border-white/15 flex items-center justify-center text-[#f2ece1] hover:bg-[#162230] cursor-pointer"
            aria-label="Open phone"
          >
            <Phone className="w-4 h-4" />
            {hud.phoneUnread > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#e2a84b] text-[#11151b] text-[10px] font-bold flex items-center justify-center font-mono-num">
                {hud.phoneUnread}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenMap}
            className="pointer-events-auto w-10 h-10 rounded-lg bg-[#0b121a]/92 border border-white/15 flex items-center justify-center text-[#f2ece1] hover:bg-[#162230] cursor-pointer"
            aria-label="Open map"
          >
            <MapIcon className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenPause}
            className="pointer-events-auto w-10 h-10 rounded-lg bg-[#0b121a]/92 border border-white/15 flex items-center justify-center text-[#f2ece1] hover:bg-[#162230] cursor-pointer"
            aria-label="Pause game"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>

        {/* Wanted level indicator */}
        {hud.wantedLevel > 0 && (
          <div className="px-3 py-1 rounded-md bg-[#2b1012]/94 border border-red-400/35 flex items-center gap-1.5 text-xs text-red-100">
            <Shield className="w-3.5 h-3.5 text-red-400" />
            <span className="font-mono-num font-semibold">Wanted {hud.wantedLevel}/3</span>
            {hud.policeSearching && (
              <span className="text-red-200/80 font-mono-num">· Evading {hud.wantedCooldown}s</span>
            )}
          </div>
        )}

        {/* Active Mission Objective */}
        {hud.activeMission && (
          <div className="max-w-[235px] px-3 py-2 rounded-md bg-[#0b121a]/88 border border-amber-400/28 text-right">
            <div className="text-[11px] font-semibold text-[#ebb865]">
              {hud.activeMission.title} · <span className="font-mono-num">{hud.activeMission.distance}m</span>
            </div>
            <div className="text-xs text-[#ece6db] leading-snug mt-0.5">
              {hud.activeMission.stepLabel}
            </div>
          </div>
        )}
      </div>

      {/* TOAST NOTIFICATION */}
      {hud.toast && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 max-w-[90vw] px-4 py-2 rounded-lg bg-[#0d151f]/95 border border-white/16 text-xs sm:text-sm text-[#f5f0e6] shadow-lg text-center">
          {hud.toast.text}
        </div>
      )}

      {/* INCOMING CALL / DIALOGUE CARD */}
      {hud.callDialogue && (
        <div className="pointer-events-auto absolute top-24 right-3 w-[280px] rounded-xl bg-[#0e1722]/96 border border-amber-400/30 p-3.5 shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-[#ebb865]">{hud.callDialogue.caller}</div>
              <div className="text-[10px] text-[#9eb0c2]">{hud.callDialogue.role}</div>
            </div>
            <button
              type="button"
              onClick={onEndCall}
              className="text-xs text-red-300 hover:text-red-200 px-2 py-1 cursor-pointer"
            >
              End
            </button>
          </div>
          <p className="mt-2 text-xs text-[#f0eae0] leading-relaxed">
            “{hud.callDialogue.lines[hud.callDialogue.lineIndex]}”
          </p>
          <button
            type="button"
            onClick={onAdvanceCall}
            className="mt-2.5 w-full min-h-[34px] rounded-md bg-[#e2a84b] text-[#11151b] text-xs font-semibold cursor-pointer"
          >
            {hud.callDialogue.lineIndex + 1 < hud.callDialogue.lines.length ? 'Next' : 'Finish Call'}
          </button>
        </div>
      )}

      {/* BOTTOM CENTER: Interaction prompt & Vehicle speedometer */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
        {hud.interactPrompt && (
          <button
            type="button"
            onClick={onInteract}
            className="pointer-events-auto min-h-[42px] px-4 rounded-lg bg-[#0d1620]/94 border border-amber-300/35 text-xs sm:text-sm font-medium text-[#f7f2e8] shadow-md hover:bg-[#162435] cursor-pointer whitespace-nowrap"
          >
            <span className="font-mono-num text-[#e8b86b] mr-2">E</span>
            {hud.interactPrompt.label}
          </button>
        )}

        {hud.inVehicle && (
          <div className="px-4 py-1.5 rounded-lg bg-[#0b121a]/92 border border-white/14 flex items-baseline gap-3">
            <span className="font-mono-num text-2xl font-semibold text-[#f7f2e8] leading-none">
              {hud.speedKmh}
            </span>
            <span className="text-[10px] tracking-[0.14em] text-[#aeb9c6]">KM/H</span>
            <span className="text-[11px] text-[#cfd6df] border-l border-white/15 pl-3">
              {hud.vehicleName}
            </span>
          </div>
        )}
      </div>

      {/* Subtle top-center performance readout (real measured frame pacing) */}
      <div className="hidden sm:flex absolute top-3 left-1/2 -translate-x-1/2 items-center gap-2 text-[11px] font-mono-num text-[#d5dce3]/80 bg-[#0b121a]/70 px-2.5 py-1 rounded-md border border-white/8">
        <span>{hud.fps} FPS</span>
        <span aria-hidden="true">·</span>
        <span>{hud.frameMs} ms</span>
        <span aria-hidden="true">·</span>
        <span>Scale {Math.round(hud.renderScale * 100)}%</span>
        <span aria-hidden="true">·</span>
        <span>{hud.loadedChunks} chunks</span>
      </div>
    </div>
  );
}

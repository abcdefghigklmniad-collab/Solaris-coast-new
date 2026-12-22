import { useRef, useState } from 'react';
import { HUDState } from '../game/types';
import { InputControls } from '../game/GameEngine';
import { Lightbulb, DoorOpen, Wrench, ArrowUp, Zap, Hand } from 'lucide-react';

interface Props {
  hud: HUDState;
  touchControlsRef: React.MutableRefObject<InputControls>;
  showMode: 'auto' | 'always' | 'off';
  onRotateCamera: (dx: number, dy: number) => void;
  onJump: () => void;
  onAttack: () => void;
  onInteract: () => void;
  onToggleHeadlights: () => void;
  onToggleDoors: () => void;
  onToggleHood: () => void;
  onCycleCamera: () => void;
}

export function MobileControls({
  hud,
  touchControlsRef,
  showMode,
  onRotateCamera,
  onJump,
  onAttack,
  onInteract,
  onToggleHeadlights,
  onToggleDoors,
  onToggleHood,
  onCycleCamera,
}: Props) {
  const isTouchDevice =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 920);
  const visible = showMode === 'always' || (showMode === 'auto' && isTouchDevice);

  const [joyOffset, setJoyOffset] = useState({ x: 0, y: 0 });
  const joyOriginRef = useRef<{ x: number; y: number } | null>(null);
  const camLastRef = useRef<{ x: number; y: number } | null>(null);

  const handleCamStart = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    camLastRef.current = { x: e.clientX, y: e.clientY };
  };
  const handleCamMove = (e: React.PointerEvent) => {
    if (!camLastRef.current) return;
    const dx = e.clientX - camLastRef.current.x;
    const dy = e.clientY - camLastRef.current.y;
    camLastRef.current = { x: e.clientX, y: e.clientY };
    onRotateCamera(dx, dy);
  };
  const handleCamEnd = () => {
    camLastRef.current = null;
  };

  const handleJoyStart = (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    joyOriginRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoy(e.clientX, e.clientY);
  };
  const updateJoy = (cx: number, cy: number) => {
    if (!joyOriginRef.current) return;
    const dx = cx - joyOriginRef.current.x;
    const dy = cy - joyOriginRef.current.y;
    const maxR = 40;
    const d = Math.hypot(dx, dy);
    const clamped = Math.min(d, maxR);
    const ang = Math.atan2(dy, dx);
    const ox = d > 0 ? Math.cos(ang) * clamped : 0;
    const oy = d > 0 ? Math.sin(ang) * clamped : 0;
    setJoyOffset({ x: ox, y: oy });
    touchControlsRef.current.moveX = ox / maxR;
    touchControlsRef.current.moveY = -oy / maxR;
  };
  const handleJoyEnd = () => {
    joyOriginRef.current = null;
    setJoyOffset({ x: 0, y: 0 });
    touchControlsRef.current.moveX = 0;
    touchControlsRef.current.moveY = 0;
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none safe-bottom safe-left safe-right">
      {/* Full-canvas camera drag surface (works for both mouse & touch) */}
      <div
        className="absolute inset-0 pointer-events-auto"
        style={{ touchAction: 'none' }}
        onPointerDown={handleCamStart}
        onPointerMove={handleCamMove}
        onPointerUp={handleCamEnd}
        onPointerCancel={handleCamEnd}
      />

      {visible && (
        <>
          {hud.inVehicle ? (
            /* DRIVING TOUCH LAYOUT */
            <>
              <div className="absolute bottom-5 left-4 flex items-center gap-2.5 pointer-events-auto">
                <button
                  type="button"
                  onPointerDown={() => (touchControlsRef.current.steer = -1)}
                  onPointerUp={() => (touchControlsRef.current.steer = 0)}
                  onPointerCancel={() => (touchControlsRef.current.steer = 0)}
                  onPointerLeave={() => (touchControlsRef.current.steer = 0)}
                  className="w-16 h-16 rounded-xl bg-[#0c151f]/86 border border-white/20 text-[#f3eee4] text-xl font-bold active:bg-[#e2a84b] active:text-[#11151b]"
                  aria-label="Steer left"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onPointerDown={() => (touchControlsRef.current.steer = 1)}
                  onPointerUp={() => (touchControlsRef.current.steer = 0)}
                  onPointerCancel={() => (touchControlsRef.current.steer = 0)}
                  onPointerLeave={() => (touchControlsRef.current.steer = 0)}
                  className="w-16 h-16 rounded-xl bg-[#0c151f]/86 border border-white/20 text-[#f3eee4] text-xl font-bold active:bg-[#e2a84b] active:text-[#11151b]"
                  aria-label="Steer right"
                >
                  ›
                </button>
              </div>

              <div className="absolute bottom-5 right-4 flex items-end gap-2.5 pointer-events-auto">
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={onCycleCamera}
                    className="h-10 px-3 rounded-lg bg-[#0c151f]/88 border border-white/15 text-[11px] text-[#e5e9ee]"
                  >
                    Cam
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => (touchControlsRef.current.handbrake = true)}
                    onPointerUp={() => (touchControlsRef.current.handbrake = false)}
                    onPointerCancel={() => (touchControlsRef.current.handbrake = false)}
                    className="w-14 h-12 rounded-lg bg-[#3b1b1c]/90 border border-red-300/30 text-[11px] font-semibold text-red-100 active:bg-red-500"
                  >
                    Drift
                  </button>
                </div>

                <button
                  type="button"
                  onPointerDown={() => (touchControlsRef.current.brake = 1)}
                  onPointerUp={() => (touchControlsRef.current.brake = 0)}
                  onPointerCancel={() => (touchControlsRef.current.brake = 0)}
                  onPointerLeave={() => (touchControlsRef.current.brake = 0)}
                  className="w-14 h-20 rounded-xl bg-[#291819]/90 border border-red-300/30 text-xs font-semibold text-red-100 active:bg-red-500"
                >
                  Brake
                </button>

                <button
                  type="button"
                  onPointerDown={() => (touchControlsRef.current.throttle = 1)}
                  onPointerUp={() => (touchControlsRef.current.throttle = 0)}
                  onPointerCancel={() => (touchControlsRef.current.throttle = 0)}
                  onPointerLeave={() => (touchControlsRef.current.throttle = 0)}
                  className="w-16 h-24 rounded-xl bg-[#193026]/92 border border-emerald-300/35 text-xs font-semibold text-emerald-100 active:bg-emerald-500 active:text-[#0b1512]"
                >
                  Gas
                </button>
              </div>
            </>
          ) : (
            /* ON-FOOT TOUCH LAYOUT */
            <>
              <div
                onPointerDown={handleJoyStart}
                onPointerMove={(e) => updateJoy(e.clientX, e.clientY)}
                onPointerUp={handleJoyEnd}
                onPointerCancel={handleJoyEnd}
                className="pointer-events-auto absolute bottom-5 left-5 w-28 h-28 rounded-full bg-[#0c151f]/68 border border-white/20 flex items-center justify-center"
                style={{ touchAction: 'none' }}
                aria-label="Movement joystick"
              >
                <div
                  className="w-12 h-12 rounded-full bg-[#e2a84b]/90 border border-[#fff2d2]/60 shadow-md"
                  style={{ transform: `translate(${joyOffset.x}px, ${joyOffset.y}px)` }}
                />
              </div>

              <div className="absolute bottom-5 right-4 grid grid-cols-2 gap-2.5 pointer-events-auto">
                <button
                  type="button"
                  onPointerDown={() => (touchControlsRef.current.sprint = true)}
                  onPointerUp={() => (touchControlsRef.current.sprint = false)}
                  onPointerCancel={() => (touchControlsRef.current.sprint = false)}
                  className="w-12 h-12 rounded-full bg-[#0c151f]/88 border border-white/20 flex items-center justify-center text-[#f2ece1] active:bg-[#e2a84b] active:text-[#11151b]"
                  aria-label="Sprint"
                >
                  <Zap className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onJump}
                  className="w-12 h-12 rounded-full bg-[#0c151f]/88 border border-white/20 flex items-center justify-center text-[#f2ece1] active:bg-[#e2a84b] active:text-[#11151b]"
                  aria-label="Jump"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onAttack}
                  className="w-12 h-12 rounded-full bg-[#241617]/88 border border-red-300/25 flex items-center justify-center text-red-100 active:bg-red-500"
                  aria-label="Action"
                >
                  <Hand className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onInteract}
                  className="w-12 h-12 rounded-full bg-[#e2a84b]/92 border border-[#fff2d2]/45 flex items-center justify-center text-[#11151b] font-bold text-xs active:scale-95"
                  aria-label="Interact"
                >
                  Use
                </button>
              </div>
            </>
          )}
        </>
      )}

      {/* Compact vehicle door/hood/light buttons when driving */}
      {hud.inVehicle && (
        <div className="pointer-events-auto absolute bottom-20 left-1/2 -translate-x-1/2 flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleHeadlights}
            className={`h-8 px-2.5 rounded-md border text-[11px] flex items-center gap-1 cursor-pointer ${
              hud.headlightsOn
                ? 'bg-[#e2a84b] text-[#11151b] border-amber-200'
                : 'bg-[#0b121a]/88 text-[#dce3ea] border-white/15'
            }`}
          >
            <Lightbulb className="w-3 h-3" /> Lights
          </button>
          <button
            type="button"
            onClick={onToggleDoors}
            className={`h-8 px-2.5 rounded-md border text-[11px] flex items-center gap-1 cursor-pointer ${
              hud.doorsOpen
                ? 'bg-[#e2a84b] text-[#11151b] border-amber-200'
                : 'bg-[#0b121a]/88 text-[#dce3ea] border-white/15'
            }`}
          >
            <DoorOpen className="w-3 h-3" /> Doors
          </button>
          <button
            type="button"
            onClick={onToggleHood}
            className={`h-8 px-2.5 rounded-md border text-[11px] flex items-center gap-1 cursor-pointer ${
              hud.hoodOpen
                ? 'bg-[#e2a84b] text-[#11151b] border-amber-200'
                : 'bg-[#0b121a]/88 text-[#dce3ea] border-white/15'
            }`}
          >
            <Wrench className="w-3 h-3" /> Hood
          </button>
        </div>
      )}
    </div>
  );
}

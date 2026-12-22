import { useState } from 'react';
import { GameEngine } from '../game/GameEngine';
import { HUDState, QualityPreset, WeatherType } from '../game/types';
import { X } from 'lucide-react';

interface Props {
  engine: GameEngine;
  hud: HUDState;
  mode: 'pause' | 'settings';
  onResume: () => void;
  onMainMenu: () => void;
}

export function PauseSettingsModal({ engine, hud, mode, onResume, onMainMenu }: Props) {
  const [tab, setTab] = useState<'graphics' | 'world' | 'controls' | 'about'>(
    mode === 'pause' ? 'graphics' : 'graphics'
  );
  const s = engine.saveState.settings;

  const setQ = (quality: QualityPreset) => engine.updateSettings({ quality });
  const setW = (weather: WeatherType) => engine.setWeather(weather);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#070b10]/85 p-4 safe-top safe-bottom">
      <div className="w-full max-w-lg max-h-[88vh] rounded-2xl bg-[#0e1620] border border-white/15 flex flex-col overflow-hidden shadow-2xl">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#f5f0e6]">
              {mode === 'pause' ? 'Paused' : 'Settings'}
            </h2>
            <p className="text-xs text-[#9eb0c2]">Solaris Coast · Ray Games</p>
          </div>
          <button
            type="button"
            onClick={onResume}
            className="w-9 h-9 rounded-lg bg-[#1a2634] flex items-center justify-center text-[#f1ece2] cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 flex items-center gap-2 border-b border-white/10 pb-3 overflow-x-auto">
          {(
            [
              { id: 'graphics', label: 'Graphics' },
              { id: 'world', label: 'Time & Weather' },
              { id: 'controls', label: 'Audio & Controls' },
              { id: 'about', label: 'Build & Assets' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                tab === t.id ? 'bg-[#e2a84b] text-[#11151b]' : 'bg-[#16212e] text-[#cfd7e0]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-5 ui-scroll flex flex-col gap-4 flex-1 text-sm">
          {tab === 'graphics' && (
            <>
              <div>
                <div className="text-xs font-semibold text-[#ebb865] mb-2">Quality Preset</div>
                <div className="grid grid-cols-3 gap-2">
                  {(['high', 'balanced', 'performance'] as QualityPreset[]).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setQ(q)}
                      className={`py-2.5 rounded-lg border text-xs font-semibold capitalize cursor-pointer ${
                        s.quality === q
                          ? 'bg-[#e2a84b] text-[#11151b] border-amber-200'
                          : 'bg-[#141f2b] text-[#e5e9ee] border-white/12'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-[#9eb0c2]">
                  Performance mode preserves the animated ocean, sky, and lighting while dialing back shadow range and distant sector load for older phones such as iPhone XR.
                </p>
              </div>

              <label className="flex items-center justify-between py-2 border-t border-white/8 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-[#f1ece2]">Adaptive Resolution</div>
                  <div className="text-[11px] text-[#9eb0c2]">Adjusts internal render scale smoothly from live frame times.</div>
                </div>
                <input
                  type="checkbox"
                  checked={s.adaptiveRes}
                  onChange={(e) => engine.updateSettings({ adaptiveRes: e.target.checked })}
                  className="w-4 h-4 accent-[#e2a84b]"
                />
              </label>

              <div className="rounded-xl bg-[#131d28] border border-white/10 p-3 font-mono-num text-xs text-[#cfd7e0] grid grid-cols-2 gap-2">
                <div>Frame Rate: {hud.fps} FPS</div>
                <div>Frame Time: {hud.frameMs} ms</div>
                <div>Render Scale: {Math.round(hud.renderScale * 100)}%</div>
                <div>Chunks: {hud.loadedChunks} / {hud.totalChunks}</div>
              </div>
            </>
          )}

          {tab === 'world' && (
            <>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-semibold text-[#ebb865]">Time of Day</span>
                  <span className="font-mono-num text-xs text-[#e5e9ee]">
                    {String(Math.floor(hud.timeOfDay)).padStart(2, '0')}:
                    {String(Math.floor((hud.timeOfDay - Math.floor(hud.timeOfDay)) * 60)).padStart(2, '0')}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={23.9}
                  step={0.1}
                  value={hud.timeOfDay}
                  onChange={(e) => engine.setTimeOfDay(Number(e.target.value))}
                  className="w-full accent-[#e2a84b]"
                />
                <div className="grid grid-cols-4 gap-2 mt-2">
                  {[
                    { label: 'Sunrise', h: 6.4 },
                    { label: 'Midday', h: 12.2 },
                    { label: 'Golden', h: 16.9 },
                    { label: 'Night', h: 22.0 },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => engine.setTimeOfDay(p.h)}
                      className="py-1.5 rounded-md bg-[#162332] border border-white/10 text-[11px] text-[#e8e3d9] cursor-pointer"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-white/8">
                <div className="text-xs font-semibold text-[#ebb865] mb-2">Weather</div>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'clear', label: 'Clear Sky' },
                      { id: 'cloudy', label: 'Coastal Clouds' },
                      { id: 'rain', label: 'Rain & Wet Roads' },
                      { id: 'heavy_rain', label: 'Heavy Storm' },
                    ] as Array<{ id: WeatherType; label: string }>
                  ).map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => setW(w.id)}
                      className={`py-2 rounded-lg border text-xs font-medium cursor-pointer ${
                        hud.weather === w.id
                          ? 'bg-[#e2a84b] text-[#11151b] border-amber-200'
                          : 'bg-[#141f2b] text-[#e5e9ee] border-white/12'
                      }`}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between pt-2 border-t border-white/8 cursor-pointer">
                <span className="text-xs text-[#e5e9ee]">Automatic day/night cycle</span>
                <input
                  type="checkbox"
                  checked={s.autoTimeCycle}
                  onChange={(e) => engine.updateSettings({ autoTimeCycle: e.target.checked })}
                  className="w-4 h-4 accent-[#e2a84b]"
                />
              </label>
            </>
          )}

          {tab === 'controls' && (
            <>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs text-[#f1ece2]">Mute Audio</span>
                <input
                  type="checkbox"
                  checked={s.audioMuted}
                  onChange={(e) => engine.updateSettings({ audioMuted: e.target.checked })}
                  className="w-4 h-4 accent-[#e2a84b]"
                />
              </label>
              <div>
                <div className="flex justify-between text-xs text-[#cfd7e0] mb-1">
                  <span>Master Volume</span>
                  <span className="font-mono-num">{Math.round(s.masterVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={s.masterVolume}
                  onChange={(e) => engine.updateSettings({ masterVolume: Number(e.target.value) })}
                  className="w-full accent-[#e2a84b]"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs text-[#cfd7e0] mb-1">
                  <span>Camera Sensitivity</span>
                  <span className="font-mono-num">{s.sensitivity.toFixed(1)}×</span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.0}
                  step={0.1}
                  value={s.sensitivity}
                  onChange={(e) => engine.updateSettings({ sensitivity: Number(e.target.value) })}
                  className="w-full accent-[#e2a84b]"
                />
              </div>
              <div>
                <div className="text-xs text-[#cfd7e0] mb-1.5">Touch Controls Visibility</div>
                <div className="grid grid-cols-3 gap-2">
                  {(['auto', 'always', 'off'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => engine.updateSettings({ showTouchControls: m })}
                      className={`py-1.5 rounded-lg border text-xs capitalize cursor-pointer ${
                        s.showTouchControls === m
                          ? 'bg-[#e2a84b] text-[#11151b] border-amber-200'
                          : 'bg-[#141f2b] text-[#e5e9ee] border-white/12'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'about' && (
            <div className="flex flex-col gap-2.5 text-xs text-[#c7d1dc] leading-relaxed">
              <p className="text-[#f3eee4] font-semibold">Solaris Coast — Ray Games</p>
              <p>
                Locally bundled 3D assets (offline-safe in web &amp; mobile builds): 9 CC BY 4.0 vehicles (Aston Martin DB11, BMW X7, Jeep Wrangler, Toyota Hilux, Audi A3, Dodge Charger Police, Honda Civic EG6, Citroën H Van, Mustang Shelby GT500), 4 weathered CC BY 4.0 city buildings &amp; structures (Urban Building, Old Industrial Building, Gas Station Props, Parking Garage), 8 scanned Poly Haven CC0 street &amp; coastal props (street lamps, fire hydrants, Jersey barriers, benches, trash cans, crates, barrels, boulders), 8 photographic Poly Haven CC0 1K PBR texture sets, rigged Mixamo Sam/Harper &amp; street pedestrians, fan/canary palms &amp; cypress trees (MIT), and soaring coastal gulls (MIT). See <code>ASSET_CREDITS.md</code> for full author attributions.
              </p>
              <p>
                Ocean GLSL shader, dynamic sky &amp; weather, Solaris Arch Bridge, Hole in the Wall sea arch, selective bloom post-processing (High/Balanced), and spatial Web Audio run natively in Three.js.
              </p>
              <p>
                Mobile Packaging: Includes Capacitor configuration (<code>capacitor.config.json</code>) and a GitHub Actions workflow (<code>.github/workflows/build-mobile.yml</code>) to compile Android <code>.apk</code> and iOS <code>.ipa</code> artifacts into Release <code>v1</code>.
              </p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-white/10 flex items-center justify-between gap-2 bg-[#101822]">
          {mode === 'pause' ? (
            <>
              <button
                type="button"
                onClick={() => {
                  engine.saveProgress();
                  engine.showToast('Progress saved', 'success');
                }}
                className="min-h-[42px] px-4 rounded-lg bg-[#192635] border border-white/12 text-xs font-medium text-[#e8e3d9] cursor-pointer"
              >
                Save Game
              </button>
              <button
                type="button"
                onClick={onMainMenu}
                className="min-h-[42px] px-4 rounded-lg bg-[#271819] border border-red-300/20 text-xs font-medium text-red-100 cursor-pointer"
              >
                Main Menu
              </button>
              <button
                type="button"
                onClick={onResume}
                className="min-h-[42px] px-6 rounded-lg bg-[#e2a84b] text-[#11151b] text-xs font-semibold cursor-pointer"
              >
                Resume
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onResume}
              className="ml-auto min-h-[42px] px-6 rounded-lg bg-[#e2a84b] text-[#11151b] text-xs font-semibold cursor-pointer"
            >
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

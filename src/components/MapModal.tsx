import { useState } from 'react';
import { HUDState } from '../game/types';
import { ISLAND_CENTER, ROAD_EDGES, SHOPS, getRoadNode } from '../game/WorldData';
import { X, Navigation, ZoomIn, ZoomOut } from 'lucide-react';

interface Props {
  hud: HUDState;
  onSetWaypoint: (x: number, z: number) => void;
  onClearWaypoint: () => void;
  onFastTravel: (x: number, z: number, label: string) => void;
  onClose: () => void;
}

const WORLD_LABELS = [
  { x: 0, z: -65, label: 'Downtown Core' },
  { x: -185, z: -20, label: 'Palms Market' },
  { x: -185, z: -120, label: 'Westside Terrace' },
  { x: 185, z: -30, label: 'Harbor Docks' },
  { x: 205, z: 75, label: 'Amber Cove' },
  { x: -15, z: 82, label: 'Solaris Marina' },
  { x: -20, z: -255, label: 'Solstice Ridge' },
  { x: ISLAND_CENTER.x, z: ISLAND_CENTER.z + 20, label: 'Hole in the Wall' },
];

export function MapModal({ hud, onSetWaypoint, onClearWaypoint, onFastTravel, onClose }: Props) {
  const [zoom, setZoom] = useState(1);

  const mapW = 700;
  const mapH = 820;
  const toSvg = (x: number, z: number) => ({
    x: ((x + 360) / 720) * mapW,
    y: ((z + 360) / 840) * mapH,
  });

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const wx = nx * 720 - 360;
    const wz = ny * 840 - 360;
    onSetWaypoint(wx, wz);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#070b10]/90 p-3 sm:p-6 safe-top safe-bottom">
      <div className="w-full max-w-4xl h-[90vh] rounded-2xl bg-[#0e1620] border border-white/15 flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#f5f0e6]">Solaris Coast Map</h2>
            <p className="text-xs text-[#9eb0c2]">
              Tap anywhere to plot an A* road route · Zoom {zoom.toFixed(1)}×
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.25).toFixed(2))))}
              className="w-9 h-9 rounded-lg bg-[#16212e] border border-white/12 flex items-center justify-center text-[#dce4ec] cursor-pointer"
              aria-label="Zoom out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.25).toFixed(2))))}
              className="w-9 h-9 rounded-lg bg-[#16212e] border border-white/12 flex items-center justify-center text-[#dce4ec] cursor-pointer"
              aria-label="Zoom in"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            {hud.waypoint && (
              <button
                type="button"
                onClick={onClearWaypoint}
                className="h-9 px-3 rounded-lg bg-[#27313d] text-xs text-[#f1ece2] cursor-pointer"
              >
                Clear Route
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-lg bg-[#1c2836] flex items-center justify-center text-[#f1ece2] cursor-pointer"
              aria-label="Close map"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 flex flex-col sm:flex-row overflow-hidden">
          {/* Interactive Map Canvas */}
          <div className="flex-1 overflow-auto bg-[#0c2738] flex items-center justify-center p-2">
            <svg
              viewBox={`0 0 ${mapW} ${mapH}`}
              onClick={handleSvgClick}
              className="cursor-crosshair select-none rounded-xl border border-white/10"
              style={{ width: `${Math.round(zoom * 100)}%`, maxWidth: 'none', height: 'auto', minWidth: '320px' }}
            >
              {/* Ocean background */}
              <rect width={mapW} height={mapH} fill="#0f3448" />
              {/* Mainland landmass */}
              <path
                d="M 40,20 L 660,20 Q 680,260 645,460 Q 480,485 350,470 Q 170,490 55,450 Q 25,240 40,20 Z"
                fill="#3b4d3c"
                stroke="#d6c096"
                strokeWidth="8"
              />
              {/* Northern ridge shading */}
              <path d="M 55,25 L 645,25 L 610,160 L 90,155 Z" fill="#4f5848" opacity="0.8" />
              {/* Hole in the Wall island */}
              <ellipse
                cx={toSvg(ISLAND_CENTER.x, ISLAND_CENTER.z).x}
                cy={toSvg(ISLAND_CENTER.x, ISLAND_CENTER.z).y}
                rx="116"
                ry="92"
                fill="#4a5c44"
                stroke="#d6c096"
                strokeWidth="6"
              />
              {/* Offshore Sea Arch rock */}
              <circle
                cx={toSvg(ISLAND_CENTER.x - 102, ISLAND_CENTER.z + 62).x}
                cy={toSvg(ISLAND_CENTER.x - 102, ISLAND_CENTER.z + 62).y}
                r="18"
                fill="#7a6f61"
                stroke="#d7eceb"
                strokeWidth="3"
              />
              {/* Roads */}
              {ROAD_EDGES.map((e, i) => {
                const a = getRoadNode(e.from);
                const b = getRoadNode(e.to);
                if (!a || !b) return null;
                const p1 = toSvg(a.x, a.z);
                const p2 = toSvg(b.x, b.z);
                return (
                  <line
                    key={i}
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke={e.surface === 'bridge' ? '#ebe4d6' : e.surface === 'dirt' ? '#a6774f' : '#2a323b'}
                    strokeWidth={e.surface === 'bridge' ? 11 : e.width * 0.7}
                    strokeLinecap="round"
                  />
                );
              })}

              {/* Routed A* path */}
              {hud.routePoints.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={hud.routePoints.map((pt) => {
                    const p = toSvg(pt.x, pt.z);
                    return `${p.x},${p.y}`;
                  }).join(' ')}
                />
              )}

              {/* District Labels */}
              {WORLD_LABELS.map((dl) => {
                const p = toSvg(dl.x, dl.z);
                return (
                  <text
                    key={dl.label}
                    x={p.x}
                    y={p.y}
                    textAnchor="middle"
                    fill="#f1ece1"
                    fontSize="16"
                    fontWeight="600"
                    opacity="0.88"
                    style={{ textShadow: '0 2px 4px rgba(0,0,0,0.65)' }}
                  >
                    {dl.label}
                  </text>
                );
              })}

              {/* Shops */}
              {SHOPS.map((s) => {
                const p = toSvg(s.x, s.z);
                return (
                  <g key={s.id}>
                    <circle cx={p.x} cy={p.y} r="9" fill="#22c55e" stroke="#0c151f" strokeWidth="2" />
                    <text x={p.x} y={p.y - 14} textAnchor="middle" fill="#bbf7d0" fontSize="11">
                      {s.name.split(' ')[0]}
                    </text>
                  </g>
                );
              })}

              {/* Mission Marker */}
              {hud.activeMission && (
                <circle
                  cx={toSvg(hud.activeMission.targetX, hud.activeMission.targetZ).x}
                  cy={toSvg(hud.activeMission.targetX, hud.activeMission.targetZ).y}
                  r="11"
                  fill="#f59e0b"
                  stroke="#0c151f"
                  strokeWidth="3"
                />
              )}

              {/* Custom Waypoint */}
              {hud.waypoint && (
                <circle
                  cx={toSvg(hud.waypoint.x, hud.waypoint.z).x}
                  cy={toSvg(hud.waypoint.x, hud.waypoint.z).y}
                  r="10"
                  fill="#38bdf8"
                  stroke="#0c151f"
                  strokeWidth="2.5"
                />
              )}

              {/* Player Marker */}
              {(() => {
                const pp = toSvg(hud.playerX, hud.playerZ);
                return (
                  <g transform={`translate(${pp.x}, ${pp.y}) rotate(${(-hud.playerYaw * 180) / Math.PI + 180})`}>
                    <polygon points="0,-13 9,10 0,5 -9,10" fill="#fff7e6" stroke="#111827" strokeWidth="2" />
                  </g>
                );
              })()}
            </svg>
          </div>

          {/* Legend & Quick Travel Sidebar */}
          <div className="w-full sm:w-64 border-t sm:border-t-0 sm:border-l border-white/10 p-4 flex flex-col gap-3 ui-scroll bg-[#101924]">
            <div className="text-xs font-semibold text-[#ebb865]">Fast Travel</div>
            {[
              { label: 'Solaris Marina', x: -16, z: 96 },
              { label: 'Solstice Motors', x: 60, z: 60 },
              { label: 'Downtown Plaza', x: 0, z: -60 },
              { label: 'Solstice Ridge', x: -20, z: -238 },
              { label: 'Hole in the Wall Pier', x: -16, z: 338 },
              { label: 'Sea Arch Overlook', x: -55, z: 400 },
            ].map((loc) => (
              <button
                key={loc.label}
                type="button"
                onClick={() => {
                  onFastTravel(loc.x, loc.z, loc.label);
                  onClose();
                }}
                className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#162332] hover:bg-[#1e2f42] border border-white/10 text-xs text-[#f0eae0] cursor-pointer"
              >
                <span>{loc.label}</span>
                <Navigation className="w-3.5 h-3.5 text-[#38bdf8]" />
              </button>
            ))}

            <div className="mt-2 pt-3 border-t border-white/10 flex flex-col gap-1.5 text-[11px] text-[#aeb9c6]">
              <div><span className="inline-block w-2.5 h-2.5 rounded-full bg-[#f59e0b] mr-2" />Mission Objective</div>
              <div><span className="inline-block w-2.5 h-2.5 rounded-full bg-[#22c55e] mr-2" />Shop / Service / Ferry</div>
              <div><span className="inline-block w-2.5 h-2.5 rounded-full bg-[#38bdf8] mr-2" />Custom Waypoint Route</div>
              <div><span className="inline-block w-3 h-1 bg-[#a6774f] mr-2 align-middle" />Dirt Trail</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

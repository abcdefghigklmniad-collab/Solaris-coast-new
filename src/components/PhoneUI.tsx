import { useState } from 'react';
import { GameEngine } from '../game/GameEngine';
import { GENERATED_ASSETS, HUDState, ProtagonistId } from '../game/types';
import { MISSIONS } from '../game/MissionManager';
import { OUTFIT_CATALOG } from '../game/EconomyManager';
import {
  Phone,
  MessageSquare,
  Map as MapIcon,
  Compass,
  Shirt,
  Users,
  Settings,
  X,
  ChevronLeft,
  PhoneCall,
} from 'lucide-react';

type PhoneApp = 'home' | 'contacts' | 'messages' | 'missions' | 'wardrobe' | 'switch';

interface Props {
  engine: GameEngine;
  hud: HUDState;
  onClose: () => void;
  onOpenMap: () => void;
  onOpenSettings: () => void;
}

export function PhoneUI({ engine, hud, onClose, onOpenMap, onOpenSettings }: Props) {
  const [app, setApp] = useState<PhoneApp>('home');

  const openApp = (next: PhoneApp) => {
    engine.audio.playUiClick();
    if (next === 'messages') engine.phone.markAllRead();
    setApp(next);
  };

  const handleCall = (id: string) => {
    engine.audio.playPhoneRing();
    engine.phone.startCall(id);
    onClose();
  };

  const switchChar = (id: ProtagonistId) => {
    engine.switchProtagonist(id);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center sm:justify-end sm:pr-6 bg-black/45 p-4 safe-top safe-bottom">
      <div className="w-[318px] max-w-[94vw] h-[590px] max-h-[88vh] rounded-[34px] bg-[#0b1118] border-[3px] border-[#2d3845] shadow-2xl flex flex-col overflow-hidden">
        {/* Status Bar */}
        <div className="px-5 pt-3 pb-2 flex items-center justify-between text-[11px] font-mono-num text-[#d7e0ea] bg-[#0d141d]">
          <span>
            {String(Math.floor(hud.timeOfDay)).padStart(2, '0')}:
            {String(Math.floor((hud.timeOfDay - Math.floor(hud.timeOfDay)) * 60)).padStart(2, '0')}
          </span>
          <div className="w-16 h-3.5 rounded-full bg-[#06090d]" />
          <div className="flex items-center gap-2">
            <span>5G</span>
            <button
              type="button"
              onClick={onClose}
              className="text-[#c5d0dc] hover:text-white cursor-pointer"
              aria-label="Close phone"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-app Header */}
        {app !== 'home' && (
          <div className="px-4 py-2 border-b border-white/10 flex items-center gap-2 bg-[#101822]">
            <button
              type="button"
              onClick={() => setApp('home')}
              className="flex items-center gap-1 text-xs text-[#ebb865] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" /> Home
            </button>
            <span className="text-xs font-semibold text-[#f1ece2] capitalize ml-auto">
              {app === 'switch' ? 'Switch Lead' : app}
            </span>
          </div>
        )}

        {/* Content Body */}
        <div className="flex-1 ui-scroll p-4">
          {app === 'home' && (
            <div className="flex flex-col gap-5 h-full">
              <div className="rounded-2xl bg-gradient-to-br from-[#18293a] to-[#0f1722] border border-white/10 p-4">
                <div className="text-[11px] text-[#ebb865] font-medium">Solaris OS</div>
                <div className="mt-1 text-lg font-semibold text-[#f4efe5] capitalize">
                  {hud.protagonist === 'sam' ? 'Sam Mercer' : 'Harper Vale'}
                </div>
                <div className="text-xs text-[#a9b8c7] mt-0.5">
                  {hud.districtName} · <span className="font-mono-num">${hud.currency.toLocaleString()}</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3.5">
                <PhoneTile icon={Phone} label="Contacts" color="bg-[#2c6b4e]" onClick={() => openApp('contacts')} />
                <PhoneTile
                  icon={MessageSquare}
                  label="Messages"
                  color="bg-[#2d5d8c]"
                  badge={engine.phone.getUnreadCount()}
                  onClick={() => openApp('messages')}
                />
                <PhoneTile icon={Compass} label="Missions" color="bg-[#9e6f2d]" onClick={() => openApp('missions')} />
                <PhoneTile icon={MapIcon} label="Map" color="bg-[#2f7882]" onClick={() => { onClose(); onOpenMap(); }} />
                <PhoneTile icon={Shirt} label="Wardrobe" color="bg-[#7b4958]" onClick={() => openApp('wardrobe')} />
                <PhoneTile icon={Users} label="Lead" color="bg-[#4b516e]" onClick={() => openApp('switch')} />
                <PhoneTile icon={Settings} label="Settings" color="bg-[#39424d]" onClick={() => { onClose(); onOpenSettings(); }} />
              </div>

              <div className="mt-auto rounded-xl bg-[#131d29] border border-white/10 p-3">
                <div className="text-[11px] font-semibold text-[#ebb865]">Current Objective</div>
                <div className="text-xs text-[#e7e2d8] mt-1 leading-snug">
                  {hud.activeMission
                    ? `${hud.activeMission.title}: ${hud.activeMission.stepLabel} (${hud.activeMission.distance}m)`
                    : 'All available story missions completed — explore Solaris Coast freely.'}
                </div>
              </div>
            </div>
          )}

          {app === 'contacts' && (
            <div className="flex flex-col gap-2.5">
              {engine.phone.contacts.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center gap-3 p-2.5 rounded-xl bg-[#131d28] border border-white/8"
                >
                  {c.portrait ? (
                    <img
                      src={c.portrait}
                      alt={c.name}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-full object-cover border border-white/15 shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-[#243242] flex items-center justify-center text-xs font-semibold text-[#f1ece2] shrink-0">
                      {c.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-[#f3eee4] truncate">{c.name}</div>
                    <div className="text-[10px] text-[#9eb0c2] truncate">{c.role}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCall(c.id)}
                    className="w-8 h-8 rounded-full bg-[#2c6b4e] flex items-center justify-center text-white cursor-pointer shrink-0"
                    aria-label={`Call ${c.name}`}
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {app === 'messages' && (
            <div className="flex flex-col gap-2.5">
              {engine.phone.messages.map((m) => (
                <div key={m.id} className="p-3 rounded-xl bg-[#131d28] border border-white/8">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-[#ebb865]">{m.from}</span>
                    <span className="font-mono-num text-[#8fa1b3]">{m.time}</span>
                  </div>
                  <p className="mt-1 text-xs text-[#ebe5d9] leading-relaxed">{m.text}</p>
                </div>
              ))}
            </div>
          )}

          {app === 'missions' && (
            <div className="flex flex-col gap-2.5">
              {MISSIONS.map((m) => {
                const done = engine.missions.completedIds.includes(m.id);
                const active = engine.missions.activeMissionId === m.id;
                return (
                  <div key={m.id} className="p-3 rounded-xl bg-[#131d28] border border-white/10">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#f3eee4]">{m.title}</span>
                      <span className="text-[11px] font-mono-num text-[#ebb865]">
                        ${m.reward.toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#aeb9c6] leading-relaxed">{m.summary}</p>
                    <div className="mt-2.5 flex items-center justify-between">
                      <span className="text-[10px] text-[#8fa1b3] capitalize">
                        {m.kind} · {done ? 'Completed' : active ? 'Active' : 'Available'}
                      </span>
                      {!active && !done && (
                        <button
                          type="button"
                          onClick={() => {
                            engine.missions.startMission(m.id);
                            engine.showToast(`Tracking ${m.title}`, 'info');
                            onClose();
                          }}
                          className="px-2.5 py-1 rounded-md bg-[#e2a84b] text-[#11151b] text-[11px] font-semibold cursor-pointer"
                        >
                          Track
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {app === 'wardrobe' && (
            <div className="flex flex-col gap-2.5">
              {OUTFIT_CATALOG.filter((o) => o.protagonist === hud.protagonist || o.protagonist === 'both').map((o) => {
                const owned = engine.saveState.ownedOutfits.includes(o.id);
                const equipped = engine.saveState.equippedOutfit[hud.protagonist] === o.id;
                return (
                  <div key={o.id} className="p-3 rounded-xl bg-[#131d28] border border-white/10">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-4 h-4 rounded-sm border border-white/25"
                          style={{ backgroundColor: `#${o.topColor.toString(16).padStart(6, '0')}` }}
                        />
                        <span className="text-xs font-semibold text-[#f3eee4]">{o.name}</span>
                      </div>
                      <span className="text-[11px] font-mono-num text-[#ebb865]">
                        {owned ? 'Owned' : `$${o.price}`}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#9eb0c2]">{o.description}</p>
                    <button
                      type="button"
                      onClick={() => engine.equipOrBuyOutfit(o.id)}
                      disabled={equipped}
                      className={`mt-2 w-full py-1.5 rounded-md text-[11px] font-semibold cursor-pointer ${
                        equipped
                          ? 'bg-white/10 text-[#b7c2cd] cursor-default'
                          : 'bg-[#e2a84b] text-[#11151b]'
                      }`}
                    >
                      {equipped ? 'Equipped' : owned ? 'Equip Outfit' : `Buy · $${o.price}`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {app === 'switch' && (
            <div className="flex flex-col gap-3">
              {(
                [
                  { id: 'sam', name: 'Sam Mercer', role: 'Coastal Driver · Mechanic', img: GENERATED_ASSETS.samPortrait },
                  { id: 'harper', name: 'Harper Vale', role: 'Navigator · Field Lead', img: GENERATED_ASSETS.harperPortrait },
                ] as const
              ).map((ch) => {
                const active = hud.protagonist === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => switchChar(ch.id)}
                    className={`flex items-center gap-3 p-3 rounded-xl border text-left cursor-pointer ${
                      active
                        ? 'bg-[#1f2e3f] border-amber-400/55'
                        : 'bg-[#131d28] border-white/10 hover:bg-[#192534]'
                    }`}
                  >
                    <img
                      src={ch.img}
                      alt={ch.name}
                      referrerPolicy="no-referrer"
                      className="w-14 h-16 rounded-lg object-cover border border-white/15"
                    />
                    <div>
                      <div className="text-sm font-semibold text-[#f4efe5]">{ch.name}</div>
                      <div className="text-[11px] text-[#a5b4c4]">{ch.role}</div>
                      <div className="mt-1 text-[10px] text-[#ebb865]">
                        {active ? 'Active Lead' : 'Tap to Switch'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Home indicator */}
        <div className="py-2 flex justify-center bg-[#0d141d]">
          <button
            type="button"
            onClick={() => (app === 'home' ? onClose() : setApp('home'))}
            className="w-24 h-1 rounded-full bg-white/30 hover:bg-white/55 cursor-pointer"
            aria-label="Home button"
          />
        </div>
      </div>
    </div>
  );
}

function PhoneTile({
  icon: Icon,
  label,
  color,
  badge,
  onClick,
}: {
  icon: typeof Phone;
  label: string;
  color: string;
  badge?: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col items-center gap-1.5 cursor-pointer group"
    >
      <div className={`relative w-12 h-12 rounded-2xl ${color} flex items-center justify-center text-white shadow-md group-active:scale-95 transition`}>
        <Icon className="w-5 h-5" />
        {badge && badge > 0 ? (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full bg-[#e2a84b] text-[#11151b] text-[10px] font-bold flex items-center justify-center font-mono-num">
            {badge}
          </span>
        ) : null}
      </div>
      <span className="text-[10px] text-[#cfd7e0]">{label}</span>
    </button>
  );
}

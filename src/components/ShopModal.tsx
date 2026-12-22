import { GameEngine } from '../game/GameEngine';
import { HUDState } from '../game/types';
import { OUTFIT_CATALOG, STORE_ITEMS, VEHICLE_CATALOG } from '../game/EconomyManager';
import { SHOPS } from '../game/WorldData';
import { X, DollarSign } from 'lucide-react';

interface Props {
  shopId: string;
  engine: GameEngine;
  hud: HUDState;
  onClose: () => void;
}

export function ShopModal({ shopId, engine, hud, onClose }: Props) {
  const shop = SHOPS.find((s) => s.id === shopId);
  if (!shop) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4 safe-top safe-bottom">
      <div className="w-full max-w-xl max-h-[84vh] rounded-2xl bg-[#0e1620] border border-white/15 flex flex-col overflow-hidden shadow-2xl">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#f5f0e6]">{shop.name}</h2>
            <p className="text-xs text-[#9eb0c2]">
              Keeper: {shop.keeperName} · {shop.description}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="font-mono-num text-sm font-semibold text-[#ebb865] flex items-center gap-0.5">
              <DollarSign className="w-3.5 h-3.5" />
              {hud.currency.toLocaleString()}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-lg bg-[#1a2634] flex items-center justify-center text-[#f1ece2] cursor-pointer"
              aria-label="Close shop"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 ui-scroll flex flex-col gap-3">
          {shop.type === 'clothing' &&
            OUTFIT_CATALOG.map((o) => {
              const owned = engine.saveState.ownedOutfits.includes(o.id);
              const targetP = o.protagonist === 'both' ? hud.protagonist : o.protagonist;
              const equipped = engine.saveState.equippedOutfit[targetP] === o.id;
              return (
                <div key={o.id} className="p-3.5 rounded-xl bg-[#141f2b] border border-white/10 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-lg border border-white/20 shrink-0"
                      style={{ backgroundColor: `#${o.topColor.toString(16).padStart(6, '0')}` }}
                    />
                    <div>
                      <div className="text-sm font-semibold text-[#f3eee4]">{o.name}</div>
                      <div className="text-xs text-[#9eb0c2]">
                        {o.protagonist === 'sam' ? 'Sam' : 'Harper'} · {o.description}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => engine.equipOrBuyOutfit(o.id)}
                    className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold shrink-0 cursor-pointer ${
                      equipped ? 'bg-white/12 text-[#cfd7e0]' : 'bg-[#e2a84b] text-[#11151b]'
                    }`}
                  >
                    {equipped ? 'Equipped' : owned ? 'Equip' : `$${o.price}`}
                  </button>
                </div>
              );
            })}

          {shop.type === 'vehicles' &&
            VEHICLE_CATALOG.map((v) => {
              const owned = engine.saveState.ownedVehicles.includes(v.id);
              return (
                <div key={v.id} className="p-3.5 rounded-xl bg-[#141f2b] border border-white/10 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-semibold text-[#f3eee4]">{v.name}</div>
                    <div className="text-xs text-[#9eb0c2] mt-0.5">{v.description}</div>
                    <div className="text-[11px] font-mono-num text-[#cbd5e1] mt-1">
                      Speed {Math.round(v.topSpeed * 3.6)} km/h · Off-road {Math.round(v.offroadGrip * 100)}%
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      engine.buyVehicle(v.id);
                      onClose();
                    }}
                    className="min-h-[38px] px-4 rounded-lg bg-[#e2a84b] text-[#11151b] text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    {owned ? 'Deliver' : `$${v.price.toLocaleString()}`}
                  </button>
                </div>
              );
            })}

          {(shop.type === 'store' || shop.type === 'gas') &&
            STORE_ITEMS.map((item) => (
              <div key={item.id} className="p-3.5 rounded-xl bg-[#141f2b] border border-white/10 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-[#f3eee4]">{item.name}</div>
                  <div className="text-xs text-[#9eb0c2]">{item.description}</div>
                </div>
                <button
                  type="button"
                  onClick={() => engine.buyStoreItem(item.id)}
                  className="min-h-[38px] px-4 rounded-lg bg-[#e2a84b] text-[#11151b] text-xs font-semibold shrink-0 cursor-pointer"
                >
                  Buy · ${item.price}
                </button>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}

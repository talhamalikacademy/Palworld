import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Package, Scissors, Search, X } from 'lucide-react';
import { GameHudSnapshot, ITEM_WEIGHTS, Inventory } from '../types/aether';
import { ItemIcon } from './ItemArtwork';

const ITEM_LABELS: Partial<Record<keyof Inventory, string>> = {
  gold: 'Gold Coins',
  sticks: 'Sticks',
  flint: 'Flint',
  firstAid: 'First Aid Kit',
  wood: 'Wood',
  stone: 'Stone',
  fiber: 'Fiber',
  coal: 'Coal',
  sulfur: 'Sulfur',
  gunpowder: 'Gunpowder',
  bombs: 'Blast Bomb',
  fireBombs: 'Fire Bomb',
  aetherShard: 'Crystal Shard',
  ingot: 'Metal Ingot',
  berries: 'Wild Berries',
  apples: 'Fresh Apples',
  mushrooms: 'Mushrooms',
  cookedFood: 'Cooked Food',
  leather: 'Leather',
  wool: 'Wool',
  aquaticFluids: 'Aqua Fluid',
  flameOrgan: 'Flame Organ',
  lamballMutton: 'Mutton',
  chikipiPoultry: 'Poultry',
  ancientCivParts: 'Ancient Parts',
  preciousPelt: 'Precious Pelt',
  preciousClaw: 'Precious Claw',
  smallPalSoul: 'Pal Soul',
  venomGland: 'Venom Gland',
  eggsCommon: 'Common Egg',
  eggsWind: 'Wind Egg',
  eggsRocky: 'Rocky Egg',
  eggsFlame: 'Flame Egg',
  spheresStandard: 'Capture Sphere',
  spheresMega: 'Mega Sphere',
  spheresGiga: 'Giga Sphere',
  spheresUltra: 'Ultra Sphere',
  spheresDark: 'Dark Sphere',
  spheresTravel: 'Travel Ball',
};

const ALL_ITEM_KEYS = Object.keys(ITEM_LABELS) as (keyof Inventory)[];

interface StorageChestModalProps {
  chestId: string;
  hud: GameHudSnapshot;
  chestInventory: Partial<Inventory>;
  onDeposit: (item: keyof Inventory, amount: number) => void;
  onWithdraw: (item: keyof Inventory, amount: number) => void;
  onDepositAll: () => void;
  onWithdrawAll: () => void;
  onClose: () => void;
}

export const StorageChestModal: React.FC<StorageChestModalProps> = ({
  hud,
  chestInventory,
  onDeposit,
  onWithdraw,
  onDepositAll,
  onWithdrawAll,
  onClose,
}) => {
  const [search, setSearch] = useState('');
  const [splitTarget, setSplitTarget] = useState<{
    side: 'bag' | 'chest';
    item: keyof Inventory;
    amount: number;
    max: number;
  } | null>(null);

  const q = search.trim().toLowerCase();

  const bagItems = useMemo(
    () =>
      ALL_ITEM_KEYS.filter((k) => {
        const count = Math.floor(hud.inventory[k] ?? 0);
        if (count <= 0) return false;
        if (!q) return true;
        return (ITEM_LABELS[k] ?? k).toLowerCase().includes(q);
      }),
    [hud.inventory, q]
  );

  const chestItems = useMemo(
    () =>
      ALL_ITEM_KEYS.filter((k) => {
        const count = Math.floor(chestInventory[k] ?? 0);
        if (count <= 0) return false;
        if (!q) return true;
        return (ITEM_LABELS[k] ?? k).toLowerCase().includes(q);
      }),
    [chestInventory, q]
  );

  const totalChestUnits = useMemo(
    () => ALL_ITEM_KEYS.reduce((sum, k) => sum + Math.floor(chestInventory[k] ?? 0), 0),
    [chestInventory]
  );

  const weightPct = hud.maxBagWeight > 0 ? Math.min(100, (hud.bagWeight / hud.maxBagWeight) * 100) : 0;

  const openSplit = (side: 'bag' | 'chest', item: keyof Inventory, max: number) => {
    const half = Math.max(1, Math.floor(max / 2));
    setSplitTarget({ side, item, amount: half, max });
  };

  const confirmSplit = () => {
    if (!splitTarget) return;
    const amt = Math.max(1, Math.min(splitTarget.max, Math.floor(splitTarget.amount)));
    if (splitTarget.side === 'bag') {
      onDeposit(splitTarget.item, amt);
    } else {
      onWithdraw(splitTarget.item, amt);
    }
    setSplitTarget(null);
  };

  const renderRow = (side: 'bag' | 'chest', item: keyof Inventory, count: number) => {
    const label = ITEM_LABELS[item] ?? item;
    const unitW = ITEM_WEIGHTS[item] ?? 0.2;
    const totalW = (unitW * count).toFixed(1);
    const half = Math.max(1, Math.floor(count / 2));
    const isSplitting = splitTarget?.side === side && splitTarget.item === item;

    return (
      <div
        key={`${side}-${item}`}
        className={`rounded-xl border transition-colors ${
          isSplitting
            ? 'bg-amber-950/50 border-amber-400/70'
            : 'bg-slate-800/70 border-white/10 hover:border-white/25'
        } px-3 py-2`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-slate-900/80 border border-white/10 flex items-center justify-center shrink-0">
              <ItemIcon kind={`mat:${item}`} size={28} />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-100 truncate">{label}</div>
              <div className="text-[11px] text-slate-400">
                <span className="text-amber-300 font-bold">×{count}</span> · {totalW} kg
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => (side === 'bag' ? onDeposit(item, 1) : onWithdraw(item, 1))}
              title={side === 'bag' ? 'Put 1 in Chest' : 'Take 1 to Bag'}
              className="px-2 py-1 rounded-lg bg-slate-700/80 hover:bg-slate-600 text-[10.5px] font-bold text-slate-100 cursor-pointer"
            >
              1
            </button>
            <button
              type="button"
              onClick={() => (side === 'bag' ? onDeposit(item, half) : onWithdraw(item, half))}
              title={`Split half (${half} / ${count - half})`}
              className="px-2 py-1 rounded-lg bg-cyan-600/35 hover:bg-cyan-500/50 border border-cyan-400/40 text-[10.5px] font-bold text-cyan-100 cursor-pointer"
            >
              ½ ({half})
            </button>
            <button
              type="button"
              onClick={() => (isSplitting ? setSplitTarget(null) : openSplit(side, item, count))}
              title="Custom split amount"
              className="p-1.5 rounded-lg bg-amber-600/30 hover:bg-amber-500/45 border border-amber-400/40 text-amber-200 cursor-pointer"
            >
              <Scissors className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => (side === 'bag' ? onDeposit(item, count) : onWithdraw(item, count))}
              title={side === 'bag' ? 'Move all to Chest' : 'Take all to Bag'}
              className={`px-2 py-1 rounded-lg text-[10.5px] font-bold flex items-center gap-0.5 cursor-pointer ${
                side === 'bag'
                  ? 'bg-emerald-600/40 hover:bg-emerald-500/60 border border-emerald-400/40 text-emerald-100'
                  : 'bg-sky-600/40 hover:bg-sky-500/60 border border-sky-400/40 text-sky-100'
              }`}
            >
              {side === 'bag' ? (
                <>
                  All <ArrowRight className="w-3 h-3" />
                </>
              ) : (
                <>
                  <ArrowLeft className="w-3 h-3" /> All
                </>
              )}
            </button>
          </div>
        </div>

        {isSplitting && splitTarget && (
          <div className="mt-2.5 pt-2 border-t border-amber-400/25 flex flex-col gap-2">
            <div className="flex items-center justify-between text-[11px] font-semibold text-amber-100">
              <span>
                Move <strong>{splitTarget.amount}</strong> {side === 'bag' ? '→ Chest' : '→ Bag'}
              </span>
              <span className="text-slate-300">
                Keep: <strong>{count - splitTarget.amount}</strong> · Move:{' '}
                <strong>{splitTarget.amount}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="range"
                min={1}
                max={count}
                value={splitTarget.amount}
                onChange={(e) =>
                  setSplitTarget({ ...splitTarget, amount: Number(e.target.value) })
                }
                className="flex-1 accent-amber-400 cursor-pointer"
              />
              <input
                type="number"
                min={1}
                max={count}
                value={splitTarget.amount}
                onChange={(e) => {
                  const val = Math.max(1, Math.min(count, Math.floor(Number(e.target.value) || 1)));
                  setSplitTarget({ ...splitTarget, amount: val });
                }}
                className="w-16 px-2 py-1 rounded-lg bg-slate-950/90 border border-amber-400/40 text-xs font-bold text-amber-100 text-center"
              />
              <button
                type="button"
                onClick={confirmSplit}
                className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer"
              >
                Split
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[86vh] rounded-2xl bg-slate-900/95 border border-amber-400/35 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3 bg-gradient-to-r from-amber-950/50 via-slate-900 to-cyan-950/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-amber-100 tracking-tight">
                Base Storage Chest
              </h2>
              <p className="text-[11px] text-slate-400">
                Always saved automatically · Use <strong className="text-cyan-300">½</strong> or{' '}
                <strong className="text-amber-300">Split</strong> to divide stacks between your Bag &amp; Chest
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter items..."
                className="pl-8 pr-3 py-1.5 w-44 rounded-lg bg-slate-950/80 border border-white/15 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60"
              />
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body Dual Pane */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-white/10 min-h-0 overflow-hidden">
          {/* Bag Pane */}
          <div className="flex flex-col min-h-0 p-4 gap-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-extrabold text-emerald-200">Your Bag</div>
                <div className="text-[11px] text-slate-400">
                  Weight:{' '}
                  <span
                    className={
                      hud.isOverweight
                        ? 'text-rose-400 font-bold'
                        : 'text-emerald-300 font-bold'
                    }
                  >
                    {hud.bagWeight.toFixed(1)} / {hud.maxBagWeight.toFixed(0)} kg
                  </span>
                  {hud.isOverweight && (
                    <span className="ml-1.5 text-rose-400 font-bold">· FULL / SLOW</span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={onDepositAll}
                disabled={bagItems.length === 0}
                className="px-3 py-1.5 rounded-lg bg-emerald-600/35 hover:bg-emerald-500/55 disabled:opacity-35 border border-emerald-400/40 text-xs font-bold text-emerald-100 flex items-center gap-1 cursor-pointer"
              >
                Store All <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all ${
                  hud.isOverweight
                    ? 'bg-rose-500'
                    : weightPct > 80
                    ? 'bg-amber-400'
                    : 'bg-emerald-400'
                }`}
                style={{ width: `${weightPct}%` }}
              />
            </div>
            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
              {bagItems.length === 0 ? (
                <div className="h-36 flex items-center justify-center text-xs text-slate-500">
                  Your bag is empty.
                </div>
              ) : (
                bagItems.map((k) => renderRow('bag', k, Math.floor(hud.inventory[k] ?? 0)))
              )}
            </div>
          </div>

          {/* Chest Pane */}
          <div className="flex flex-col min-h-0 p-4 gap-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-extrabold text-amber-200">Storage Chest</div>
                <div className="text-[11px] text-slate-400">
                  Saved: <span className="text-amber-300 font-bold">{chestItems.length}</span> stacks ·{' '}
                  <span className="text-amber-300 font-bold">{totalChestUnits}</span> items
                </div>
              </div>
              <button
                type="button"
                onClick={onWithdrawAll}
                disabled={chestItems.length === 0}
                className="px-3 py-1.5 rounded-lg bg-sky-600/35 hover:bg-sky-500/55 disabled:opacity-35 border border-sky-400/40 text-xs font-bold text-sky-100 flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Take All
              </button>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-amber-400/80 transition-all"
                style={{ width: chestItems.length > 0 ? '100%' : '0%' }}
              />
            </div>
            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
              {chestItems.length === 0 ? (
                <div className="h-36 flex items-center justify-center text-xs text-slate-500 text-center px-6">
                  This chest is empty. Move or split items from your bag to keep them safely saved here!
                </div>
              ) : (
                chestItems.map((k) =>
                  renderRow('chest', k, Math.floor(chestInventory[k] ?? 0))
                )
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

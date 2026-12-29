import React, { useEffect, useRef, useState } from 'react';
import { AppScreen } from '../types';
import { LayoutGrid, PenTool, PlusCircle, Sliders, Library, Headphones, BookOpen, MoreHorizontal } from 'lucide-react';

interface MobileNavBarProps {
  currScreen: AppScreen;
  onNavigate: (screen: AppScreen) => void;
}

const PRIMARY_NAV_ITEMS: Array<{ id: AppScreen; label: string; icon: React.ComponentType<{ size?: number }> }> = [
  { id: 'dashboard', label: 'Home', icon: LayoutGrid },
  { id: 'editor', label: 'Editor', icon: PenTool },
  { id: 'create', label: 'New', icon: PlusCircle },
  { id: 'make', label: 'Make', icon: Headphones },
];

const MORE_NAV_ITEMS: Array<{ id: AppScreen; label: string; icon: React.ComponentType<{ size?: number }> }> = [
  { id: 'library', label: 'Pattern Catalog', icon: Library },
  { id: 'develop', label: 'Motif Lab', icon: Sliders },
  { id: 'handbook', label: 'Artisan Handbook', icon: BookOpen },
];

export const MobileNavBar: React.FC<MobileNavBarProps> = ({ currScreen, onNavigate }) => {
  const [moreOpen, setMoreOpen] = useState(false);
  const navRef = useRef<HTMLElement | null>(null);

  const isMoreActive = MORE_NAV_ITEMS.some((item) => item.id === currScreen);

  useEffect(() => {
    if (!moreOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [moreOpen]);

  return (
    <nav
      ref={navRef}
      aria-label="Mobile Navigation"
      className="lg:hidden print:hidden mt-1.5 shrink-0 relative z-[105]"
    >
      {moreOpen && (
        <div
          role="menu"
          aria-label="More Studio Screens"
          className="absolute bottom-full right-2 mb-2 w-52 bg-[#041d20]/95 backdrop-blur-lg border border-white/15 rounded-2xl p-1.5 shadow-2xl space-y-1"
        >
          {MORE_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = currScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                onClick={() => {
                  onNavigate(item.id);
                  setMoreOpen(false);
                }}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-teal-600/30 text-teal-200 border border-teal-500/35'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <Icon size={16} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="bg-[#03171a]/92 backdrop-blur-md border-t border-white/10 px-2 pt-1.5 safe-bottom flex items-center justify-around gap-1 shadow-[0_-4px_20px_rgba(0,0,0,0.3)]">
        {PRIMARY_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = currScreen === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMoreOpen(false);
                onNavigate(item.id);
              }}
              aria-label={item.label}
              aria-current={active ? 'page' : undefined}
              className={`flex-1 min-h-[44px] flex flex-col items-center justify-center py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                active ? 'bg-teal-600/30 text-teal-200 border border-teal-500/30' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon size={17} />
              <span className="mt-0.5 leading-none">{item.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setMoreOpen((v) => !v)}
          aria-label="More studio tools"
          aria-expanded={moreOpen}
          aria-haspopup="menu"
          className={`flex-1 min-h-[44px] flex flex-col items-center justify-center py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
            moreOpen || isMoreActive
              ? 'bg-teal-600/30 text-teal-200 border border-teal-500/30'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <MoreHorizontal size={17} />
          <span className="mt-0.5 leading-none">More</span>
        </button>
      </div>
    </nav>
  );
};

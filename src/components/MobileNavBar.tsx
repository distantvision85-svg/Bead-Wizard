import React from 'react';
import { AppScreen } from '../types';
import { LayoutGrid, PenTool, PlusCircle, Sliders, Library, Headphones, BookOpen } from 'lucide-react';

interface MobileNavBarProps {
  currScreen: AppScreen;
  onNavigate: (screen: AppScreen) => void;
}

const MOBILE_NAV_ITEMS: Array<{ id: AppScreen; label: string; icon: React.ComponentType<{ size?: number }> }> = [
  { id: 'dashboard', label: 'Home', icon: LayoutGrid },
  { id: 'editor', label: 'Editor', icon: PenTool },
  { id: 'create', label: 'New', icon: PlusCircle },
  { id: 'develop', label: 'Lab', icon: Sliders },
  { id: 'library', label: 'Catalog', icon: Library },
  { id: 'make', label: 'Make', icon: Headphones },
  { id: 'handbook', label: 'Guide', icon: BookOpen },
];

export const MobileNavBar: React.FC<MobileNavBarProps> = ({ currScreen, onNavigate }) => {
  return (
    <nav
      aria-label="Mobile Navigation"
      className="lg:hidden mt-2 shrink-0 glass-panel border border-white/10 px-1.5 py-1 flex items-center justify-around gap-1 z-[105]"
    >
      {MOBILE_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = currScreen === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigate(item.id)}
            aria-label={item.label}
            aria-current={active ? 'page' : undefined}
            className={`flex-1 flex flex-col items-center justify-center py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
              active ? 'bg-teal-600/30 text-teal-200 border border-teal-500/30' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Icon size={15} />
            <span className="mt-0.5 leading-none">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};

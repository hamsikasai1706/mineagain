import React from 'react';
import {
  Bell,
  Bot,
  FileSearch,
  FolderHeart,
  LayoutDashboard,
  Menu,
  PlusCircle,
} from 'lucide-react';
import { NavPage } from '../types/mineagain';
import { MineAgainLogo } from './MineAgainLogo';

interface MobileChromeProps {
  activePage: NavPage;
  unreadNotifications: number;
  onNavigate: (page: NavPage) => void;
  onOpenSidebar: () => void;
  onOpenNotifications: () => void;
}

/**
 * Compact header for mobile (< md) + comfortable thumb-friendly bottom bar for mobile (< md).
 */
export const MobileHeader: React.FC<MobileChromeProps> = ({
  unreadNotifications,
  onNavigate,
  onOpenSidebar,
  onOpenNotifications,
}) => {
  return (
    <header className="md:hidden sticky top-0 z-40 px-4 py-2.5 bg-white/90 backdrop-blur-md border-b border-[#DCC5FA]/45">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenSidebar}
            aria-label="Open navigation menu"
            className="w-10 h-10 rounded-xl bg-[#F4ECFE] text-[#29243D] flex items-center justify-center hover:bg-[#DCC5FA]/50 transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-2 whitespace-nowrap"
            aria-label="MineAgain Dashboard"
          >
            <MineAgainLogo size={28} />
            <span className="font-display text-lg font-bold tracking-tight text-[#29243D]">
              MineAgain
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenNotifications}
          aria-label={`Notifications${unreadNotifications > 0 ? `, ${unreadNotifications} unread` : ''}`}
          className="relative w-10 h-10 rounded-xl bg-[#FDF1F8] text-[#29243D] flex items-center justify-center border border-[#F5A9D6]/45"
        >
          <Bell className="w-4 h-4" />
          {unreadNotifications > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-gradient-to-r from-[#B77BEA] to-[#EB65C5] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
              {unreadNotifications > 9 ? '9+' : unreadNotifications}
            </span>
          )}
        </button>
      </div>
    </header>
  );
};

export const MobileBottomNav: React.FC<{
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
}> = ({ activePage, onNavigate }) => {
  const items: {
    page: NavPage;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { page: 'home', label: 'Home', icon: LayoutDashboard },
    { page: 'report-lost', label: 'Report', icon: PlusCircle },
    { page: 'discover', label: 'Matches', icon: FileSearch },
    { page: 'my-reports', label: 'Reports', icon: FolderHeart },
    { page: 'assistant', label: 'AI Help', icon: Bot },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#DCC5FA]/50 px-2 py-1.5 shadow-[0_-8px_24px_-12px_rgba(41,36,61,0.12)]"
    >
      <div className="grid grid-cols-5 gap-1">
        {items.map((item) => {
          const Icon = item.icon;
          const active =
            activePage === item.page ||
            (item.page === 'report-lost' && activePage === 'report-found');
          return (
            <button
              key={item.page}
              type="button"
              onClick={() => onNavigate(item.page)}
              className={`flex flex-col items-center justify-center min-h-[46px] rounded-2xl transition-all ${
                active
                  ? 'bg-gradient-to-r from-[#B77BEA] to-[#EB65C5] text-white shadow-xs'
                  : 'text-[#6E6882] hover:text-[#29243D]'
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span className="text-[10px] font-semibold leading-none whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

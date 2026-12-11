import React, { useState } from 'react';
import {
  Archive,
  Bookmark,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Feather,
  FileText,
  Home,
  LogIn,
  LogOut,
  Moon,
  Plus,
  Star,
  Sun,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import type { AuthUser } from './AuthPage';
import { Label, LABEL_COLOR_PALETTE, NavSection } from '../types/note';

interface SidebarProps {
  activeNav: NavSection;
  onSelectNav: (nav: NavSection) => void;
  onCreateNote: () => void;
  counts: {
    all: number;
    favorites: number;
    archive: number;
    trash: number;
    byLabel: Record<string, number>;
  };
  labels: Label[];
  onAddLabel: (name: string, color: string) => void;
  onDeleteLabel: (id: string) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  authUser?: AuthUser | null;
  guestMode?: boolean;
  onOpenLogin?: () => void;
  onOpenSignUp?: () => void;
  onLogout?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeNav,
  onSelectNav,
  onCreateNote,
  counts,
  labels,
  onAddLabel,
  onDeleteLabel,
  collapsed,
  onToggleCollapse,
  theme,
  onToggleTheme,
  mobileOpen,
  onCloseMobile,
  authUser,
  guestMode,
  onOpenLogin,
  onOpenSignUp,
  onLogout,
}) => {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [guestAuthCollapsed, setGuestAuthCollapsed] = useState(false);
  const [addingLabel, setAddingLabel] = useState(false);
  const [newLabelName, setNewLabelName] = useState('');
  const [newLabelColor, setNewLabelColor] = useState(LABEL_COLOR_PALETTE[0].hex);

  const handleSubmitLabel = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newLabelName.trim();
    if (!trimmed) return;
    onAddLabel(trimmed, newLabelColor);
    setNewLabelName('');
    setNewLabelColor(LABEL_COLOR_PALETTE[0].hex);
    setAddingLabel(false);
  };

  const isNavActive = (type: NavSection['type'], labelId?: string) => {
    if (activeNav.type !== type) return false;
    if (type === 'label' && activeNav.type === 'label') {
      return activeNav.labelId === labelId;
    }
    return true;
  };

  const navItemClass = (active: boolean) =>
    `flex items-center rounded-lg text-[13.5px] font-medium select-none cursor-default transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CE6] ${
      collapsed
        ? 'w-10 h-10 mx-auto justify-center p-0'
        : 'w-full justify-between gap-2.5 px-3 py-2'
    } ${
      active
        ? 'bg-[#EAE4FA] text-[#5B3FD4] dark:bg-[#2B2444] dark:text-[#C8B9FA]'
        : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
    }`;

  const handleNavClick = (nav: NavSection) => {
    onSelectNav(nav);
    onCloseMobile();
  };

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/40 backdrop-blur-[1px] lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        onCopy={(e) => {
          if ((e.target as HTMLElement)?.tagName !== 'INPUT') {
            e.preventDefault();
          }
        }}
        className={`fixed inset-y-0 left-0 z-40 flex flex-col shrink-0 select-none cursor-default border-r border-slate-200/90 bg-[#F7F7F9] transition-transform duration-200 dark:border-slate-800 dark:bg-[#16181E] lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'w-[72px]' : 'w-[248px]'}`}
      >
        {/* Top Brand + New Note */}
        <div className={`px-3.5 pt-4 pb-3 ${collapsed ? 'items-center flex flex-col' : ''}`}>
          <div
            className={`flex items-center mb-3.5 ${
              collapsed ? 'justify-center' : 'justify-between gap-2'
            }`}
          >
            <button
              type="button"
              onClick={() => handleNavClick({ type: 'home' })}
              className={`flex items-center text-left group select-none cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CE6] rounded-lg ${
                collapsed ? 'justify-center' : 'gap-2.5'
              }`}
              title="margin — Không gian cá nhân"
            >
              <div className="w-9 h-9 rounded-xl bg-[#7C5CE6] text-white flex items-center justify-center shadow-xs shrink-0 transition-transform duration-150 group-hover:scale-[1.03]">
                <Feather className="w-4 h-4" />
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <div className="text-[15px] font-bold tracking-tight text-slate-900 dark:text-white leading-tight whitespace-nowrap">
                    margin
                  </div>
                  <div className="text-[11.5px] text-slate-500 dark:text-slate-400 leading-tight whitespace-nowrap">
                    Không gian cá nhân
                  </div>
                </div>
              )}
            </button>

            <button
              type="button"
              onClick={onCloseMobile}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-800 lg:hidden"
              aria-label="Đóng thanh menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onCreateNote();
              onCloseMobile();
            }}
            title="Ghi chú mới"
            className={`flex items-center justify-center gap-2 rounded-xl bg-[#7C5CE6] hover:bg-[#6A48D8] active:scale-[0.99] text-white font-semibold text-[13.5px] select-none cursor-default transition-all duration-150 shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#7C5CE6] whitespace-nowrap shrink-0 ${
              collapsed ? 'w-10 h-10 p-0' : 'w-full py-2.5 px-4'
            }`}
          >
            <Plus className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Ghi chú mới</span>}
          </button>
        </div>

        {/* Main Navigation */}
        <nav className="flex-1 overflow-y-auto thin-scrollbar px-2.5 py-2 space-y-1">
          <button
            type="button"
            onClick={() => handleNavClick({ type: 'home' })}
            className={navItemClass(isNavActive('home'))}
            title="Trang chủ"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Home className="w-4 h-4 shrink-0" />
              {!collapsed && <span className="truncate whitespace-nowrap">Trang chủ</span>}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleNavClick({ type: 'all' })}
            className={navItemClass(isNavActive('all'))}
            title="Tất cả ghi chú"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <FileText className="w-4 h-4 shrink-0" />
              {!collapsed && <span className="truncate whitespace-nowrap">Tất cả ghi chú</span>}
            </span>
            {!collapsed && (
              <span className="text-[12px] font-medium tabular-nums opacity-75 shrink-0">
                {counts.all}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleNavClick({ type: 'favorites' })}
            className={navItemClass(isNavActive('favorites'))}
            title="Ưa thích"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Star className="w-4 h-4 shrink-0" />
              {!collapsed && <span className="truncate whitespace-nowrap">Ưa thích</span>}
            </span>
            {!collapsed && (
              <span className="text-[12px] font-medium tabular-nums opacity-75 shrink-0">
                {counts.favorites}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleNavClick({ type: 'archive' })}
            className={navItemClass(isNavActive('archive'))}
            title="Lưu trữ"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Archive className="w-4 h-4 shrink-0" />
              {!collapsed && <span className="truncate whitespace-nowrap">Lưu trữ</span>}
            </span>
            {!collapsed && (
              <span className="text-[12px] font-medium tabular-nums opacity-75 shrink-0">
                {counts.archive}
              </span>
            )}
          </button>

          {/* Labels section */}
          {!collapsed && (
            <div className="pt-5 pb-1">
              <div className="flex items-center justify-between px-3 mb-1.5">
                <span className="text-[12px] font-semibold text-slate-500 dark:text-slate-400">
                  Nhãn
                </span>
                <button
                  type="button"
                  onClick={() => setAddingLabel((prev) => !prev)}
                  className="p-1 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors"
                  title="Tạo nhãn mới"
                  aria-label="Tạo nhãn mới"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {addingLabel && (
                <form
                  onSubmit={handleSubmitLabel}
                  className="mx-1.5 mb-2 p-2.5 rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900 space-y-2 overflow-hidden"
                >
                  <input
                    type="text"
                    value={newLabelName}
                    onChange={(e) => setNewLabelName(e.target.value)}
                    placeholder="Tên nhãn mới..."
                    autoFocus
                    maxLength={28}
                    className="w-full px-2.5 py-1.5 text-[12.5px] select-text cursor-text rounded-md border border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#7C5CE6] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                  <div className="w-full overflow-x-auto thin-scrollbar py-1 px-0.5">
                    <div className="flex items-center gap-2 w-max">
                      {LABEL_COLOR_PALETTE.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setNewLabelColor(c.hex)}
                          className={`w-4 h-4 rounded-full shrink-0 transition-transform cursor-pointer ${
                            newLabelColor === c.hex
                              ? 'scale-125 ring-2 ring-offset-1 ring-slate-400 dark:ring-offset-slate-900'
                              : 'hover:scale-110'
                          }`}
                          style={{ backgroundColor: c.hex }}
                          title={c.name}
                          aria-label={c.name}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAddingLabel(false)}
                      className="px-2.5 py-1 text-[11.5px] rounded-md text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      className="px-2.5 py-1 text-[11.5px] font-semibold rounded-md bg-[#7C5CE6] text-white hover:bg-[#6A48D8] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Thêm
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-0.5">
                {labels.length === 0 ? (
                  <p className="px-3 py-1.5 text-[12px] text-slate-400 dark:text-slate-500">
                    Chưa có nhãn nào
                  </p>
                ) : (
                  labels.map((label) => {
                    const active = isNavActive('label', label.id);
                    const count = counts.byLabel[label.id] || 0;
                    return (
                      <div
                        key={label.id}
                        className={`group flex items-center justify-between rounded-lg transition-colors duration-150 ${
                          active
                            ? 'bg-[#EAE4FA] text-[#5B3FD4] dark:bg-[#2B2444] dark:text-[#C8B9FA]'
                            : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleNavClick({ type: 'label', labelId: label.id })}
                          className="flex-1 flex items-center gap-2.5 px-3 py-1.5 text-[13.5px] font-medium min-w-0 text-left select-none cursor-default focus-visible:outline-none"
                        >
                          <Bookmark
                            className="w-4 h-4 shrink-0"
                            style={{ color: label.color }}
                          />
                          <span className="truncate whitespace-nowrap">{label.name}</span>
                        </button>
                        <div className="flex items-center gap-1 pr-2.5 shrink-0">
                          <span className="text-[12px] tabular-nums opacity-70 group-hover:hidden">
                            {count}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteLabel(label.id);
                            }}
                            className="hidden group-hover:inline-flex p-1 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-default"
                            title={`Xóa nhãn ${label.name}`}
                            aria-label={`Xóa nhãn ${label.name}`}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </nav>

        {/* Bottom Sidebar Footer */}
        <div className="border-t border-slate-200/80 dark:border-slate-800 px-2.5 py-2.5 space-y-1">
          <button
            type="button"
            onClick={onToggleCollapse}
            className={`hidden lg:flex items-center rounded-lg text-[13px] font-medium select-none cursor-default text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white transition-colors ${
              collapsed ? 'w-10 h-10 mx-auto justify-center p-0' : 'w-full gap-2.5 px-3 py-2'
            }`}
            title={collapsed ? 'Mở rộng thanh menu' : 'Thu gọn thanh menu'}
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4 shrink-0" />
            ) : (
              <>
                <ChevronLeft className="w-4 h-4 shrink-0" />
                <span className="truncate whitespace-nowrap">Thu gọn thanh menu</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleNavClick({ type: 'trash' })}
            className={navItemClass(isNavActive('trash'))}
            title="Thùng rác"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Trash2 className="w-4 h-4 shrink-0" />
              {!collapsed && <span className="truncate whitespace-nowrap">Thùng rác</span>}
            </span>
            {!collapsed && counts.trash > 0 && (
              <span className="text-[12px] font-medium tabular-nums opacity-75 shrink-0">
                {counts.trash}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className={`flex items-center rounded-lg text-[13px] font-medium select-none cursor-default text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white transition-colors ${
              collapsed
                ? 'w-10 h-10 mx-auto justify-center p-0'
                : 'w-full gap-2.5 px-3 py-2'
            }`}
            title={theme === 'light' ? 'Chuyển sang chế độ tối' : 'Chuyển sang chế độ sáng'}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              {theme === 'light' ? (
                <Sun className="w-4 h-4 shrink-0 text-amber-500" />
              ) : (
                <Moon className="w-4 h-4 shrink-0 text-[#A78BFA]" />
              )}
              {!collapsed && (
                <span className="truncate whitespace-nowrap">
                  {theme === 'light' ? 'Chế độ: Sáng' : 'Chế độ: Tối'}
                </span>
              )}
            </span>
          </button>

          {/* Account / Auth Footer */}
          {(onOpenLogin || onOpenSignUp || authUser || guestMode) && (
            <div className="pt-1.5 mt-1 border-t border-slate-200/70 dark:border-slate-800/90 space-y-1">
              {authUser ? (
                <div
                  className={`flex items-center ${
                    collapsed ? 'flex-col gap-1 py-1' : 'justify-between gap-2 px-2.5 py-1.5'
                  }`}
                >
                  <div
                    className={`flex items-center min-w-0 ${collapsed ? 'justify-center' : 'gap-2.5'}`}
                    title={`${authUser.name}${authUser.email ? ` (${authUser.email})` : ''}`}
                  >
                    {authUser.avatarUrl && !avatarFailed ? (
                      <img
                        src={authUser.avatarUrl}
                        alt={authUser.name}
                        referrerPolicy="no-referrer"
                        onError={() => setAvatarFailed(true)}
                        className="w-7 h-7 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                      />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-[#EAE4FA] text-[#5B3FD4] dark:bg-[#2B2444] dark:text-[#C8B9FA] text-[12px] font-bold flex items-center justify-center shrink-0 uppercase">
                        {authUser.name.charAt(0) || 'U'}
                      </div>
                    )}
                    {!collapsed && (
                      <div className="min-w-0">
                        <div className="text-[12.5px] font-semibold text-slate-800 dark:text-slate-100 truncate">
                          {authUser.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {authUser.email || authUser.provider}
                        </div>
                      </div>
                    )}
                  </div>
                  {onLogout && (
                    <button
                      type="button"
                      onClick={() => {
                        onLogout();
                        onCloseMobile();
                      }}
                      title="Đăng xuất"
                      aria-label="Đăng xuất"
                      className={`p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:text-rose-400 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer ${
                        collapsed ? 'w-9 h-9 flex items-center justify-center' : ''
                      }`}
                    >
                      <LogOut className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {guestMode && !collapsed && (
                    <div className="flex items-center justify-between gap-2 px-3 py-1 text-[11.5px] text-slate-500 dark:text-slate-400">
                      <span className="truncate">Chế độ không tài khoản</span>
                      <button
                        type="button"
                        onClick={() => setGuestAuthCollapsed((prev) => !prev)}
                        title={guestAuthCollapsed ? 'Mở rộng' : 'Thu gọn'}
                        aria-label={guestAuthCollapsed ? 'Mở rộng' : 'Thu gọn'}
                        aria-expanded={!guestAuthCollapsed}
                        className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
                      >
                        {guestAuthCollapsed ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  )}
                  {!(guestMode && !collapsed && guestAuthCollapsed) && (
                    <>
                      {onOpenLogin && (
                        <button
                          type="button"
                          onClick={() => {
                            onOpenLogin();
                            onCloseMobile();
                          }}
                          title="Đăng nhập"
                          className={`flex items-center rounded-lg text-[13px] font-medium select-none cursor-pointer text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white transition-colors ${
                            collapsed
                              ? 'w-10 h-10 mx-auto justify-center p-0'
                              : 'w-full gap-2.5 px-3 py-2'
                          }`}
                        >
                          <LogIn className="w-4 h-4 shrink-0" />
                          {!collapsed && <span className="truncate whitespace-nowrap">Đăng nhập</span>}
                        </button>
                      )}
                      {onOpenSignUp && (
                        <button
                          type="button"
                          onClick={() => {
                            onOpenSignUp();
                            onCloseMobile();
                          }}
                          title="Đăng ký"
                          className={`flex items-center rounded-lg text-[13px] font-medium select-none cursor-pointer text-[#5B3FD4] hover:bg-[#EAE4FA]/80 dark:text-[#C8B9FA] dark:hover:bg-[#2B2444]/80 transition-colors ${
                            collapsed
                              ? 'w-10 h-10 mx-auto justify-center p-0'
                              : 'w-full gap-2.5 px-3 py-2'
                          }`}
                        >
                          <UserPlus className="w-4 h-4 shrink-0" />
                          {!collapsed && <span className="truncate whitespace-nowrap">Đăng ký</span>}
                        </button>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </aside>
    </>
  );
};

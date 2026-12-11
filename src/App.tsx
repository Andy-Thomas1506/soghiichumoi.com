import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Feather, FileText, Loader2, Menu, X } from 'lucide-react';
import { ArchiveView } from './components/ArchiveView';
import { AuthPage, AuthUser } from './components/AuthPage';
import { HomeView } from './components/HomeView';
import { NoteEditor } from './components/NoteEditor';
import { NoteList } from './components/NoteList';
import { Sidebar } from './components/Sidebar';
import { Label, NavSection, Note, SortOption } from './types/note';
import {
  createId,
  extractPlainText,
  getAccountStorageScope,
  GUEST_STORAGE_SCOPE,
  isNoteEmpty,
  loadGuestAccess,
  loadLabels,
  loadNotes,
  loadTheme,
  loadZoom,
  saveGuestAccess,
  saveLabels,
  saveNotes,
  saveTheme,
  saveZoom,
} from './utils/storage';

type AppRoute =
  | '/'
  | '/all-notes'
  | '/favorites'
  | '/archive'
  | '/deleted-notes'
  | '/login'
  | '/sign-up';

function normalizeRoute(pathname: string): AppRoute {
  let clean = pathname.replace(/^\/soghiichu2\.com(?=\/|$)/, '');
  clean = clean.replace(/\/+$/, '') || '/';
  if (clean === '/all-notes') return '/all-notes';
  if (clean === '/favorites') return '/favorites';
  if (clean === '/archive') return '/archive';
  if (clean === '/deleted-notes') return '/deleted-notes';
  if (clean === '/login') return '/login';
  if (clean === '/sign-up') return '/sign-up';
  return '/';
}

function isWorkspaceRoute(route: AppRoute): boolean {
  return route !== '/login' && route !== '/sign-up';
}

function routeToNav(route: AppRoute): NavSection | null {
  switch (route) {
    case '/':
      return { type: 'home' };
    case '/all-notes':
      return { type: 'all' };
    case '/favorites':
      return { type: 'favorites' };
    case '/archive':
      return { type: 'archive' };
    case '/deleted-notes':
      return { type: 'trash' };
    default:
      return null;
  }
}

function navToRoute(nav: NavSection): AppRoute {
  switch (nav.type) {
    case 'home':
      return '/';
    case 'all':
      return '/all-notes';
    case 'favorites':
      return '/favorites';
    case 'archive':
      return '/archive';
    case 'trash':
      return '/deleted-notes';
    case 'label':
      return '/';
  }
}

function isSameNav(a: NavSection, b: NavSection): boolean {
  if (a.type !== b.type) return false;
  if (a.type === 'label' && b.type === 'label') {
    return a.labelId === b.labelId;
  }
  return true;
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== 'undefined' ? normalizeRoute(window.location.pathname) : '/'
  );
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [guestMode, setGuestMode] = useState<boolean>(() => loadGuestAccess());
  const [authChecked, setAuthChecked] = useState<boolean>(false);
  const canAccessHome = Boolean(authUser) || guestMode;
  const authUserRef = useRef<AuthUser | null>(authUser);
  authUserRef.current = authUser;
  const canAccessHomeRef = useRef<boolean>(canAccessHome);
  canAccessHomeRef.current = canAccessHome;
  const activeScope = authUser ? getAccountStorageScope(authUser.id) : GUEST_STORAGE_SCOPE;
  const [loadedScope, setLoadedScope] = useState<string>(activeScope);

  const [notes, setNotes] = useState<Note[]>(() => loadNotes(activeScope));
  const [labels, setLabels] = useState<Label[]>(() => loadLabels(activeScope));
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadTheme());
  const [zoom, setZoom] = useState<number>(() => loadZoom());

  const [activeNav, setActiveNav] = useState<NavSection>(
    () => routeToNav(route) ?? { type: 'home' }
  );
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(() => {
    const initial = loadNotes(activeScope).filter((n) => !n.isTrashed && !n.isArchived);
    const sorted = [...initial].sort((a, b) => b.updatedAt - a.updatedAt);
    return sorted[0]?.id ?? null;
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('updated_desc');
  const [prioritizeFavorites, setPrioritizeFavorites] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [listCollapsed, setListCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobilePane, setMobilePane] = useState<'list' | 'editor'>('list');
  const [focusTitleSignal, setFocusTitleSignal] = useState(0);
  const [archiveOpenedNoteId, setArchiveOpenedNoteId] = useState<string | null>(null);
  const [returnNavFromAllNotes, setReturnNavFromAllNotes] = useState<NavSection | null>(null);

  // Sync theme class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    saveTheme(theme);
  }, [theme]);

  // Sync browser back/forward history with route and active workspace section
  useEffect(() => {
    const handlePopState = () => {
      const nextRoute = normalizeRoute(window.location.pathname);
      setRoute(nextRoute);
      const mappedNav = routeToNav(nextRoute);
      if (mappedNav) {
        setReturnNavFromAllNotes(null);
        setArchiveOpenedNoteId(null);
        setActiveNav(mappedNav);
        setMobilePane('list');
        if (mappedNav.type !== 'home' && mappedNav.type !== 'archive') {
          setListCollapsed(false);
        }
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Load current auth session from server (never use cached status; retry transient failures)
  useEffect(() => {
    let active = true;
    const loadAuthStatus = async () => {
      for (let attempt = 0; attempt < 3; attempt++) {
        if (!active) return;
        try {
          const res = await fetch('/api/auth/status', {
            credentials: 'include',
            cache: 'no-store',
          });
          if (!res.ok) {
            if (res.status >= 500 && attempt < 2) {
              await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
              continue;
            }
            return;
          }
          const data = (await res.json()) as { connected: boolean; user: AuthUser | null };
          if (!active) return;
          const nextUser = data.connected ? data.user : null;
          authUserRef.current = nextUser;
          if (nextUser) {
            canAccessHomeRef.current = true;
            saveGuestAccess(false);
            setGuestMode(false);
            const currentRoute = normalizeRoute(window.location.pathname);
            if (currentRoute === '/login' || currentRoute === '/sign-up') {
              window.history.replaceState({}, '', '/');
              setActiveNav({ type: 'home' });
              setRoute('/');
            }
          }
          setAuthUser(nextUser);
          return;
        } catch {
          if (attempt < 2) {
            await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
            continue;
          }
        }
      }
    };

    void loadAuthStatus().finally(() => {
      if (active) setAuthChecked(true);
    });

    return () => {
      active = false;
    };
  }, []);

  // Redirect signed-in users away from /login or /sign-up to "/", and unauthenticated users away from workspace routes
  useEffect(() => {
    if (!authChecked) return;
    if (authUser && (route === '/login' || route === '/sign-up')) {
      if (typeof window !== 'undefined' && window.location.pathname !== '/') {
        window.history.replaceState({}, '', '/');
      }
      setActiveNav({ type: 'home' });
      setRoute('/');
      return;
    }
    if (!canAccessHome && isWorkspaceRoute(route)) {
      if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
        window.history.replaceState({}, '', '/login');
      }
      setRoute('/login');
    }
  }, [authChecked, authUser, canAccessHome, route]);

  const navigate = useCallback((target: AppRoute) => {
    let resolvedTarget: AppRoute = target;
    if (authUserRef.current && (target === '/login' || target === '/sign-up')) {
      resolvedTarget = '/';
    } else if (!canAccessHomeRef.current && isWorkspaceRoute(target)) {
      resolvedTarget = '/login';
    }
    if (typeof window !== 'undefined' && window.location.pathname !== resolvedTarget) {
      window.history.pushState({}, '', resolvedTarget);
    }
    setRoute(resolvedTarget);
  }, []);

  const handleAuthSuccess = useCallback((user: AuthUser | null) => {
    authUserRef.current = user;
    canAccessHomeRef.current = true;
    saveGuestAccess(false);
    setGuestMode(false);
    setAuthUser(user);
    setActiveNav({ type: 'home' });
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    setRoute('/');
  }, []);

  const handleContinueWithoutAccount = useCallback(() => {
    authUserRef.current = null;
    canAccessHomeRef.current = true;
    saveGuestAccess(true);
    setGuestMode(true);
    setActiveNav({ type: 'home' });
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    setRoute('/');
  }, []);

  const handleLogout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });
    } catch {
      // Clear local session state even if network fails
    }
    authUserRef.current = null;
    canAccessHomeRef.current = false;
    saveGuestAccess(false);
    setAuthUser(null);
    setGuestMode(false);
    setArchiveOpenedNoteId(null);
    setReturnNavFromAllNotes(null);
    if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
      window.history.replaceState({}, '', '/login');
    }
    setRoute('/login');
  }, []);

  // Reload notes and labels whenever active account/guest scope changes
  useEffect(() => {
    if (loadedScope === activeScope) return;
    const nextNotes = loadNotes(activeScope);
    const nextLabels = loadLabels(activeScope);
    setNotes(nextNotes);
    setLabels(nextLabels);
    const firstVisible = nextNotes
      .filter((n) => !n.isTrashed && !n.isArchived)
      .sort((a, b) => b.updatedAt - a.updatedAt)[0];
    setSelectedNoteId(firstVisible?.id ?? null);
    setArchiveOpenedNoteId(null);
    setReturnNavFromAllNotes(null);
    setLoadedScope(activeScope);
  }, [activeScope, loadedScope]);

  // Persist notes and labels to localStorage for the active scope only
  useEffect(() => {
    if (loadedScope !== activeScope) return;
    saveNotes(notes, activeScope);
  }, [notes, activeScope, loadedScope]);

  useEffect(() => {
    if (loadedScope !== activeScope) return;
    saveLabels(labels, activeScope);
  }, [labels, activeScope, loadedScope]);

  useEffect(() => {
    saveZoom(zoom);
  }, [zoom]);

  // Compute live sidebar counts
  const counts = useMemo(() => {
    let all = 0;
    let favorites = 0;
    let archive = 0;
    let trash = 0;
    const byLabel: Record<string, number> = {};

    for (const l of labels) {
      byLabel[l.id] = 0;
    }

    for (const n of notes) {
      if (n.isTrashed) {
        trash += 1;
        continue;
      }
      if (n.isArchived) {
        archive += 1;
        continue;
      }
      all += 1;
      if (n.isFavorite) favorites += 1;
      for (const lid of n.labelIds) {
        if (byLabel[lid] !== undefined) {
          byLabel[lid] += 1;
        }
      }
    }

    return { all, favorites, archive, trash, byLabel };
  }, [notes, labels]);

  // Filter & sort notes for the active section
  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const labelMap: Record<string, string> = {};
    for (const l of labels) labelMap[l.id] = l.name.toLowerCase();

    const list = notes.filter((n) => {
      if (activeNav.type === 'trash') {
        if (!n.isTrashed) return false;
      } else if (activeNav.type === 'archive') {
        if (n.isTrashed || !n.isArchived) return false;
      } else if (activeNav.type === 'favorites') {
        if (n.isTrashed || n.isArchived || !n.isFavorite) return false;
      } else if (activeNav.type === 'label') {
        if (n.isTrashed || n.isArchived || !n.labelIds.includes(activeNav.labelId)) return false;
      } else {
        if (n.isTrashed || n.isArchived) return false;
      }

      if (!q) return true;
      const inTitle = n.title.toLowerCase().includes(q);
      const inBody = extractPlainText(n.contentHtml).toLowerCase().includes(q);
      const inTags = n.labelIds.some((lid) => (labelMap[lid] || '').includes(q));
      return inTitle || inBody || inTags;
    });

    list.sort((a, b) => {
      if (prioritizeFavorites && activeNav.type === 'all' && a.isFavorite !== b.isFavorite) {
        return a.isFavorite ? -1 : 1;
      }
      switch (sortBy) {
        case 'updated_asc':
          return a.updatedAt - b.updatedAt;
        case 'created_desc':
          return b.createdAt - a.createdAt;
        case 'title_asc':
          return (a.title || 'Chưa đặt tiêu đề').localeCompare(
            b.title || 'Chưa đặt tiêu đề',
            'vi'
          );
        case 'updated_desc':
        default:
          return b.updatedAt - a.updatedAt;
      }
    });

    return list;
  }, [notes, labels, activeNav, searchQuery, sortBy, prioritizeFavorites]);

  // Active section title
  const listTitle = useMemo(() => {
    switch (activeNav.type) {
      case 'home':
        return 'Trang chủ';
      case 'favorites':
        return 'Ưa thích';
      case 'archive':
        return 'Lưu trữ';
      case 'trash':
        return 'Thùng rác';
      case 'label': {
        const found = labels.find((l) => l.id === activeNav.labelId);
        return found ? found.name : 'Nhãn';
      }
      case 'all':
      default:
        return 'Tất cả ghi chú';
    }
  }, [activeNav, labels]);

  // Ensure selectedNoteId remains sensible when switching views or deleting
  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedNoteId) ?? null,
    [notes, selectedNoteId]
  );

  const purgeEmptyNotes = useCallback((keepId?: string | null) => {
    setNotes((prev) => {
      const next = prev.filter(
        (n) => n.id === keepId || n.isTrashed || !isNoteEmpty(n)
      );
      return next.length === prev.length ? prev : next;
    });
  }, []);

  const handleSelectNav = (nav: NavSection) => {
    if (!isSameNav(nav, activeNav) || (activeNav.type === 'archive' && archiveOpenedNoteId)) {
      purgeEmptyNotes();
    }
    setReturnNavFromAllNotes(null);
    setActiveNav(nav);
    navigate(navToRoute(nav));
    setMobilePane('list');
    setArchiveOpenedNoteId(null);
    if (nav.type === 'home' || nav.type === 'archive') return;

    // Auto-select first note in the newly chosen section if current isn't visible there
    setListCollapsed(false);
  };

  const handleEnterAllNotesFromHeader = () => {
    if (activeNav.type !== 'all') {
      purgeEmptyNotes();
      setReturnNavFromAllNotes(activeNav);
      setActiveNav({ type: 'all' });
      navigate('/all-notes');
      setArchiveOpenedNoteId(null);
    }
    setListCollapsed(false);
    setMobilePane('list');
  };

  const handleExitAllNotesFromHeader = () => {
    if (returnNavFromAllNotes) {
      purgeEmptyNotes();
      const target = returnNavFromAllNotes;
      setReturnNavFromAllNotes(null);
      setActiveNav(target);
      navigate(navToRoute(target));
      setMobilePane('list');
      setArchiveOpenedNoteId(null);
      if (target.type !== 'home' && target.type !== 'archive') {
        setListCollapsed(false);
      }
      return;
    }

    if (selectedNote) {
      setMobilePane('editor');
      setListCollapsed(true);
    } else {
      purgeEmptyNotes();
      setActiveNav({ type: 'home' });
      navigate('/');
      setMobilePane('list');
    }
  };

  useEffect(() => {
    if (activeNav.type === 'home' || activeNav.type === 'archive') return;
    const isCurrentInList = filteredNotes.some((n) => n.id === selectedNoteId);
    if (!isCurrentInList) {
      setSelectedNoteId(filteredNotes[0]?.id ?? null);
    }
  }, [activeNav, filteredNotes, selectedNoteId]);

  const openedArchiveNote = useMemo(() => {
    if (activeNav.type !== 'archive' || !archiveOpenedNoteId) return null;
    const found = notes.find((n) => n.id === archiveOpenedNoteId);
    if (!found || !found.isArchived || found.isTrashed) return null;
    return found;
  }, [activeNav.type, archiveOpenedNoteId, notes]);

  const handleCreateNote = useCallback(
    (initialTitle = '', initialContentHtml = '') => {
      const now = Date.now();
      const attachedLabelIds =
        activeNav.type === 'label' ? [activeNav.labelId] : [];
      const newNote: Note = {
        id: createId('note'),
        title: initialTitle,
        contentHtml: initialContentHtml,
        color: 'default',
        labelIds: attachedLabelIds,
        isFavorite: activeNav.type === 'favorites',
        isArchived: false,
        isTrashed: false,
        createdAt: now,
        updatedAt: now,
      };
      setNotes((prev) => [newNote, ...prev.filter((n) => n.isTrashed || !isNoteEmpty(n))]);
      if (activeNav.type === 'home' || activeNav.type === 'archive' || activeNav.type === 'trash') {
        setActiveNav({ type: 'all' });
        navigate('/all-notes');
      }
      setSearchQuery('');
      setReturnNavFromAllNotes(null);
      setSelectedNoteId(newNote.id);
      setMobilePane('editor');
      setFocusTitleSignal((s) => s + 1);
    },
    [activeNav, navigate]
  );

  const handleUpdateNote = useCallback((id: string, patch: Partial<Note>) => {
    const patchKeys = Object.keys(patch) as Array<keyof Note>;
    const isMetadataOnly =
      patchKeys.length > 0 &&
      patchKeys.every((key) => key === 'isFavorite' || key === 'isArchived');

    setNotes((prev) =>
      prev.map((n) => {
        if (n.id !== id) return n;
        const nextNote = { ...n, ...patch };
        if (patch.isArchived === true && isNoteEmpty(nextNote)) {
          return n;
        }
        return isMetadataOnly ? nextNote : { ...nextNote, updatedAt: Date.now() };
      })
    );
  }, []);

  const handleToggleFavorite = useCallback((id: string) => {
    setNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isFavorite: !n.isFavorite } : n))
    );
  }, []);

  const handleDuplicateNote = useCallback((id: string) => {
    setNotes((prev) => {
      const target = prev.find((n) => n.id === id);
      if (!target || isNoteEmpty(target)) return prev;
      const now = Date.now();
      const copy: Note = {
        ...target,
        id: createId('note'),
        title: target.title ? `${target.title} (Bản sao)` : 'Bản sao ghi chú',
        isTrashed: false,
        createdAt: now,
        updatedAt: target.updatedAt,
      };
      setSelectedNoteId(copy.id);
      return [copy, ...prev];
    });
  }, []);

  const handleTrashNote = useCallback((id: string) => {
    setNotes((prev) =>
      prev.map((n) => {
        if (n.id !== id || n.isFavorite || isNoteEmpty(n)) return n;
        return { ...n, isTrashed: true, isFavorite: false };
      })
    );
  }, []);

  const handleRestoreNote = useCallback((id: string) => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === id ? { ...n, isTrashed: false, isArchived: false, updatedAt: Date.now() } : n
      )
    );
  }, []);

  const handlePermanentDelete = useCallback((id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id || n.isFavorite));
  }, []);

  const handleEmptyTrash = useCallback(() => {
    setNotes((prev) => prev.filter((n) => !n.isTrashed));
  }, []);

  const handleAddLabel = useCallback((name: string, color: string) => {
    const exists = labels.some((l) => l.name.toLowerCase() === name.toLowerCase());
    if (exists) return;
    const created: Label = { id: createId('lbl'), name, color };
    setLabels((prev) => [...prev, created]);
  }, [labels]);

  const handleDeleteLabel = useCallback(
    (labelId: string) => {
      setLabels((prev) => prev.filter((l) => l.id !== labelId));
      setNotes((prev) =>
        prev.map((n) =>
          n.labelIds.includes(labelId)
            ? { ...n, labelIds: n.labelIds.filter((id) => id !== labelId) }
            : n
        )
      );
      if (activeNav.type === 'label' && activeNav.labelId === labelId) {
        purgeEmptyNotes();
        setActiveNav({ type: 'all' });
        navigate('/all-notes');
      }
    },
    [activeNav, purgeEmptyNotes, navigate]
  );

  const handleToggleNoteLabel = useCallback((noteId: string, labelId: string) => {
    setNotes((prev) =>
      prev.map((n) => {
        if (n.id !== noteId) return n;
        const has = n.labelIds.includes(labelId);
        return {
          ...n,
          labelIds: has ? n.labelIds.filter((id) => id !== labelId) : [...n.labelIds, labelId],
          updatedAt: Date.now(),
        };
      })
    );
  }, []);

  const handleCreateAndAttachLabel = useCallback(
    (noteId: string, name: string, color: string) => {
      const existing = labels.find((l) => l.name.toLowerCase() === name.toLowerCase());
      if (existing) {
        handleToggleNoteLabel(noteId, existing.id);
        return;
      }
      const created: Label = { id: createId('lbl'), name, color };
      setLabels((prev) => [...prev, created]);
      setNotes((prev) =>
        prev.map((n) =>
          n.id === noteId
            ? { ...n, labelIds: [...n.labelIds, created.id], updatedAt: Date.now() }
            : n
        )
      );
    },
    [labels, handleToggleNoteLabel]
  );

  const handleOpenNoteFromHome = useCallback((id: string) => {
    purgeEmptyNotes(id);
    setActiveNav({ type: 'all' });
    navigate('/all-notes');
    setSelectedNoteId(id);
    setMobilePane('editor');
  }, [purgeEmptyNotes, navigate]);

  if (
    (!authChecked && (!guestMode || route === '/login' || route === '/sign-up')) ||
    (authUser && (route === '/login' || route === '/sign-up'))
  ) {
    return (
      <div className="min-h-dvh w-screen flex flex-col items-center justify-center gap-3 bg-[#F4F4F6] text-slate-600 dark:bg-[#111216] dark:text-slate-300">
        <Loader2 className="w-6 h-6 animate-spin text-[#7C5CE6]" />
        <span className="text-[13.5px] font-medium">Đang kiểm tra phiên đăng nhập...</span>
      </div>
    );
  }

  if (!authUser && (!canAccessHome || route === '/login' || route === '/sign-up')) {
    return (
      <AuthPage
        mode={route === '/sign-up' ? 'sign-up' : 'login'}
        theme={theme}
        canAccessHome={canAccessHome}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        onNavigate={(target) => {
          if (target === '/') {
            setActiveNav({ type: 'home' });
          }
          navigate(target);
        }}
        onAuthSuccess={handleAuthSuccess}
        onContinueWithoutAccount={handleContinueWithoutAccount}
      />
    );
  }

  return (
    <div className="h-dvh w-screen overflow-hidden flex flex-col bg-[#F4F4F6] text-slate-900 dark:bg-[#111216] dark:text-slate-100">
      {/* Compact Mobile Header */}
      <header className="flex items-center justify-between px-3.5 h-12 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-[#16181E] lg:hidden shrink-0">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="inline-flex items-center gap-2 p-1.5 -ml-1.5 rounded-lg text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          aria-label="Mở menu"
        >
          <Menu className="w-5 h-5" />
          <span className="inline-flex items-center gap-1.5 font-bold text-[15px] text-slate-900 dark:text-white">
            <span className="w-6 h-6 rounded-lg bg-[#7C5CE6] text-white inline-flex items-center justify-center">
              <Feather className="w-3.5 h-3.5" />
            </span>
            margin
          </span>
        </button>

        {activeNav.type === 'all' && !listCollapsed ? (
          mobilePane === 'list' ? (
            <button
              type="button"
              onClick={handleExitAllNotesFromHeader}
              className="w-8 h-8 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 inline-flex items-center justify-center shrink-0 transition-colors"
              aria-label="Thoát Tất cả ghi chú"
              title="Thoát Tất cả ghi chú"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleEnterAllNotesFromHeader}
                className="md:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#7C5CE6] hover:bg-[#6A48D8] text-white text-[12.5px] font-semibold whitespace-nowrap shrink-0"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Tất cả ghi chú</span>
              </button>
              <button
                type="button"
                onClick={handleExitAllNotesFromHeader}
                className="hidden md:inline-flex w-8 h-8 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 items-center justify-center shrink-0 transition-colors"
                aria-label="Thoát Tất cả ghi chú"
                title="Thoát Tất cả ghi chú"
              >
                <X className="w-4 h-4" />
              </button>
            </>
          )
        ) : (
          <button
            type="button"
            onClick={handleEnterAllNotesFromHeader}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#7C5CE6] hover:bg-[#6A48D8] text-white text-[12.5px] font-semibold whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Tất cả ghi chú</span>
          </button>
        )}
      </header>

      {/* Main Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <Sidebar
          activeNav={activeNav}
          onSelectNav={handleSelectNav}
          onCreateNote={() => handleCreateNote()}
          counts={counts}
          labels={labels}
          onAddLabel={handleAddLabel}
          onDeleteLabel={handleDeleteLabel}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          authUser={authUser}
          guestMode={guestMode}
          onOpenLogin={() => navigate('/login')}
          onOpenSignUp={() => navigate('/sign-up')}
          onLogout={handleLogout}
        />

        {activeNav.type === 'home' ? (
          <HomeView
            notes={notes}
            labels={labels}
            onOpenNote={handleOpenNoteFromHome}
            onToggleFavorite={handleToggleFavorite}
            onCreateFromTemplate={(title, html) => handleCreateNote(title, html)}
            onCreateBlank={() => handleCreateNote()}
          />
        ) : activeNav.type === 'archive' ? (
          openedArchiveNote ? (
            <NoteEditor
              note={openedArchiveNote}
              labels={labels}
              onUpdateNote={handleUpdateNote}
              onToggleLabel={handleToggleNoteLabel}
              onCreateAndAttachLabel={handleCreateAndAttachLabel}
              onDuplicateNote={handleDuplicateNote}
              onTrashNote={handleTrashNote}
              onRestoreNote={handleRestoreNote}
              onPermanentDelete={handlePermanentDelete}
              onCreateNote={() => handleCreateNote()}
              listCollapsed={false}
              onExpandList={() => {
                purgeEmptyNotes();
                setArchiveOpenedNoteId(null);
              }}
              onBackToListMobile={() => {
                purgeEmptyNotes();
                setArchiveOpenedNoteId(null);
              }}
              onBackFromArchive={() => {
                purgeEmptyNotes();
                setArchiveOpenedNoteId(null);
              }}
              zoom={zoom}
              onZoomChange={setZoom}
              focusTitleSignal={focusTitleSignal}
            />
          ) : (
            <ArchiveView
              notes={filteredNotes}
              labels={labels}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              sortBy={sortBy}
              onSortChange={setSortBy}
              onOpenNote={(id) => {
                purgeEmptyNotes(id);
                setArchiveOpenedNoteId(id);
              }}
              onUnarchiveNote={(id) => handleUpdateNote(id, { isArchived: false })}
              onToggleFavorite={handleToggleFavorite}
              onDuplicateNote={handleDuplicateNote}
              onTrashNote={handleTrashNote}
            />
          )
        ) : (
          <div className="flex-1 flex min-w-0 h-full overflow-hidden">
            {/* Middle Note List Pane */}
            {!listCollapsed && (
              <div
                className={`${
                  mobilePane === 'list' ? 'flex w-full md:w-auto' : 'hidden md:flex'
                } h-full shrink-0`}
              >
                <NoteList
                  title={listTitle}
                  notes={filteredNotes}
                  labels={labels}
                  selectedNoteId={selectedNoteId}
                  onSelectNote={(id) => {
                    if (id !== selectedNoteId) {
                      purgeEmptyNotes(id);
                    }
                    setReturnNavFromAllNotes(null);
                    setSelectedNoteId(id);
                    setMobilePane('editor');
                  }}
                  onToggleFavorite={handleToggleFavorite}
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                  sortBy={sortBy}
                  onSortChange={setSortBy}
                  showFavoritePriority={activeNav.type === 'all'}
                  prioritizeFavorites={prioritizeFavorites}
                  onTogglePrioritizeFavorites={() => setPrioritizeFavorites((prev) => !prev)}
                  onCollapseList={() => setListCollapsed(true)}
                  onCreateNote={() => handleCreateNote()}
                  isTrashView={activeNav.type === 'trash'}
                  onEmptyTrash={handleEmptyTrash}
                />
              </div>
            )}

            {/* Right Editor Pane */}
            <div
              className={`${
                mobilePane === 'editor' || listCollapsed ? 'flex' : 'hidden md:flex'
              } flex-1 min-w-0 h-full`}
            >
              <NoteEditor
                note={selectedNote}
                labels={labels}
                onUpdateNote={handleUpdateNote}
                onToggleLabel={handleToggleNoteLabel}
                onCreateAndAttachLabel={handleCreateAndAttachLabel}
                onDuplicateNote={handleDuplicateNote}
                onTrashNote={handleTrashNote}
                onRestoreNote={handleRestoreNote}
                onPermanentDelete={handlePermanentDelete}
                onCreateNote={() => handleCreateNote()}
                listCollapsed={listCollapsed}
                onExpandList={() => {
                  setListCollapsed(false);
                  setMobilePane('list');
                }}
                onBackToListMobile={() => {
                  setListCollapsed(false);
                  setMobilePane('list');
                }}
                zoom={zoom}
                onZoomChange={setZoom}
                focusTitleSignal={focusTitleSignal}
                isTrashView={activeNav.type === 'trash'}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

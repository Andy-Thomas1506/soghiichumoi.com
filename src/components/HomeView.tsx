import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  CalendarDays,
  Check,
  CheckSquare,
  Feather,
  FilePlus2,
  Plus,
  Star,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { getCustomNoteSurface, Label, Note, NOTE_COLOR_THEMES } from '../types/note';
import { formatShortDate } from '../utils/storage';
import { NotePreviewBody } from './NotePreviewBody';

export interface NoteTemplate {
  id: string;
  name: string;
  description: string;
  title: string;
  contentHtml: string;
  icon: React.ReactNode;
}

interface HomeViewProps {
  notes: Note[];
  labels: Label[];
  onOpenNote: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onCreateFromTemplate: (title: string, contentHtml: string) => void;
  onCreateBlank: () => void;
}

interface LabelFilterControlProps {
  labels: Label[];
  selectedIds: string[];
  isOpen: boolean;
  onToggleOpen: () => void;
  onClose: () => void;
  onToggleLabel: (id: string) => void;
  onClear: () => void;
}

const LabelFilterControl: React.FC<LabelFilterControlProps> = ({
  labels,
  selectedIds,
  isOpen,
  onToggleOpen,
  onClose,
  onToggleLabel,
  onClear,
}) => {
  const selectedLabels = selectedIds
    .map((id) => labels.find((l) => l.id === id))
    .filter((l): l is Label => Boolean(l));

  return (
    <div className="relative flex flex-wrap items-center gap-1.5">
      <div className="relative">
        <button
          type="button"
          onClick={onToggleOpen}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            selectedLabels.length > 0
              ? 'border-[#7C5CE6]/40 bg-[#EAE4FA]/60 text-[#5B3FD4] hover:bg-[#EAE4FA] dark:border-[#7C5CE6]/50 dark:bg-[#2B2444]/70 dark:text-[#C8B9FA] dark:hover:bg-[#2B2444]'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-[#171920] dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          {selectedLabels.length > 0 ? (
            <>
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm nhãn</span>
            </>
          ) : (
            <>
              <Tag className="w-3.5 h-3.5" />
              <span>Lọc theo nhãn</span>
            </>
          )}
        </button>

        {isOpen && (
          <>
            <div className="fixed inset-0 z-20" onClick={onClose} aria-hidden="true" />
            <div className="absolute left-0 mt-1.5 z-30 w-60 rounded-xl border border-slate-200 bg-white p-2.5 shadow-xl dark:border-slate-700 dark:bg-[#1E2028] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-slate-700 dark:text-slate-200">
                  Chọn nhiều nhãn để lọc
                </span>
                {selectedLabels.length > 0 && (
                  <button
                    type="button"
                    onClick={onClear}
                    className="text-[11.5px] font-medium text-[#6A48D8] hover:underline dark:text-[#C8B9FA] cursor-pointer"
                  >
                    Xóa lọc
                  </button>
                )}
              </div>

              {labels.length === 0 ? (
                <p className="text-[12px] text-slate-500 dark:text-slate-400 py-2">
                  Chưa có nhãn nào. Hãy tạo nhãn ở thanh menu bên trái.
                </p>
              ) : (
                <div className="max-h-48 overflow-y-auto thin-scrollbar space-y-1">
                  {labels.map((lbl) => {
                    const active = selectedIds.includes(lbl.id);
                    return (
                      <button
                        key={lbl.id}
                        type="button"
                        onClick={() => onToggleLabel(lbl.id)}
                        className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-[12.5px] transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#EAE4FA]/70 text-[#5B3FD4] font-medium dark:bg-[#2B2444]/80 dark:text-[#C8B9FA]'
                            : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <Bookmark
                            className="w-3.5 h-3.5 shrink-0"
                            style={{ color: lbl.color }}
                          />
                          <span className="truncate">{lbl.name}</span>
                        </span>
                        {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {selectedLabels.map((lbl) => (
        <span
          key={lbl.id}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-[12px] font-medium text-slate-700 dark:border-slate-700 dark:bg-[#171920] dark:text-slate-200"
        >
          <Bookmark className="w-3 h-3 shrink-0" style={{ color: lbl.color }} />
          <span className="max-w-[120px] truncate">{lbl.name}</span>
          <button
            type="button"
            onClick={() => onToggleLabel(lbl.id)}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-white ml-0.5 cursor-pointer"
            aria-label={`Bỏ lọc nhãn ${lbl.name}`}
            title={`Bỏ lọc nhãn ${lbl.name}`}
          >
            <X className="w-3 h-3" />
          </button>
        </span>
      ))}

      {selectedLabels.length > 0 && (
        <button
          type="button"
          onClick={onClear}
          className="px-2 py-1 rounded-lg text-[12px] text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
        >
          Xóa lọc
        </button>
      )}
    </div>
  );
};

const getHomeColumnCount = (): number => {
  if (typeof window === 'undefined') return 3;
  if (window.matchMedia('(min-width: 1024px)').matches) return 3;
  if (window.matchMedia('(min-width: 640px)').matches) return 2;
  return 1;
};

export const HomeView: React.FC<HomeViewProps> = ({
  notes,
  labels,
  onOpenNote,
  onToggleFavorite,
  onCreateFromTemplate,
  onCreateBlank,
}) => {
  const [selectedFavLabelIds, setSelectedFavLabelIds] = useState<string[]>([]);
  const [selectedRecentLabelIds, setSelectedRecentLabelIds] = useState<string[]>([]);
  const [openFilterTarget, setOpenFilterTarget] = useState<'favorites' | 'recent' | null>(null);
  const [columnCount, setColumnCount] = useState<number>(getHomeColumnCount);

  useEffect(() => {
    const lgQuery = window.matchMedia('(min-width: 1024px)');
    const smQuery = window.matchMedia('(min-width: 640px)');
    const updateColumns = () => setColumnCount(getHomeColumnCount());
    updateColumns();
    lgQuery.addEventListener('change', updateColumns);
    smQuery.addEventListener('change', updateColumns);
    return () => {
      lgQuery.removeEventListener('change', updateColumns);
      smQuery.removeEventListener('change', updateColumns);
    };
  }, []);

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Chào buổi sáng' : hour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
  const todayLabel = new Date().toLocaleDateString('vi-VN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const labelMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const l of labels) map[l.id] = l.name;
    return map;
  }, [labels]);

  const validFavLabelIds = useMemo(
    () => selectedFavLabelIds.filter((id) => Boolean(labelMap[id])),
    [selectedFavLabelIds, labelMap]
  );

  const validRecentLabelIds = useMemo(
    () => selectedRecentLabelIds.filter((id) => Boolean(labelMap[id])),
    [selectedRecentLabelIds, labelMap]
  );

  const activeNotes = useMemo(
    () =>
      notes
        .filter((n) => !n.isTrashed && !n.isArchived)
        .sort((a, b) => b.updatedAt - a.updatedAt),
    [notes]
  );

  const allFavoriteNotes = useMemo(
    () => activeNotes.filter((n) => n.isFavorite),
    [activeNotes]
  );

  const allNonFavoriteRecentNotes = useMemo(
    () => activeNotes.filter((n) => !n.isFavorite),
    [activeNotes]
  );

  const favoriteNotes = useMemo(() => {
    if (validFavLabelIds.length === 0) return allFavoriteNotes;
    return allFavoriteNotes.filter((n) =>
      validFavLabelIds.every((lid) => n.labelIds.includes(lid))
    );
  }, [allFavoriteNotes, validFavLabelIds]);

  const recentNotes = useMemo(() => {
    if (validRecentLabelIds.length === 0) return allNonFavoriteRecentNotes;
    return allNonFavoriteRecentNotes.filter((n) =>
      validRecentLabelIds.every((lid) => n.labelIds.includes(lid))
    );
  }, [allNonFavoriteRecentNotes, validRecentLabelIds]);

  const toggleFavFilterLabel = (id: string) => {
    setSelectedFavLabelIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleRecentFilterLabel = (id: string) => {
    setSelectedRecentLabelIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const templates: NoteTemplate[] = [
    {
      id: 'blank',
      name: 'Trang viết trống',
      description: 'Bắt đầu ghi chép tự do từ trang trắng.',
      title: '',
      contentHtml: '',
      icon: <FilePlus2 className="w-4 h-4 text-[#7C5CE6]" />,
    },
    {
      id: 'journal',
      name: 'Nhật ký hôm nay',
      description: 'Tổng kết cảm xúc và 3 điều đáng nhớ.',
      title: `Nhật ký ngày ${new Date().toLocaleDateString('vi-VN')}`,
      contentHtml:
        '<h2>Tâm trạng hôm nay</h2><p>Ghi lại một vài dòng suy nghĩ đầu ngày hoặc cuối ngày...</p><h3>3 điều đáng ghi nhận</h3><ul><li>Điều thứ nhất...</li><li>Điều thứ hai...</li><li>Điều thứ ba...</li></ul>',
      icon: <Feather className="w-4 h-4 text-emerald-600" />,
    },
    {
      id: 'todo',
      name: 'Việc cần làm',
      description: 'Danh sách kiểm tra có thể đánh dấu hoàn thành.',
      title: 'Danh sách việc cần làm',
      contentHtml:
        '<h3>Ưu tiên hôm nay</h3><div class="note-todo-item" data-checked="false"><input type="checkbox" class="note-todo-checkbox" /><span class="note-todo-text">Việc quan trọng nhất trong ngày</span></div><div class="note-todo-item" data-checked="false"><input type="checkbox" class="note-todo-checkbox" /><span class="note-todo-text">Kiểm tra tiến độ công việc</span></div><div class="note-todo-item" data-checked="false"><input type="checkbox" class="note-todo-checkbox" /><span class="note-todo-text">Chuẩn bị cho ngày mai</span></div>',
      icon: <CheckSquare className="w-4 h-4 text-amber-600" />,
    },
    {
      id: 'meeting',
      name: 'Ghi chép cuộc họp',
      description: 'Nội dung thảo luận và hành động tiếp theo.',
      title: 'Biên bản trao đổi',
      contentHtml:
        '<h2>Thông tin chung</h2><p>Thành phần tham gia · Thời gian · Chủ đề chính</p><h2>Nội dung thảo luận</h2><ul><li>Điểm thống nhất...</li></ul><h2>Việc cần làm tiếp theo</h2><div class="note-todo-item" data-checked="false"><input type="checkbox" class="note-todo-checkbox" /><span class="note-todo-text">Gửi tóm tắt cho mọi người</span></div>',
      icon: <Users className="w-4 h-4 text-blue-600" />,
    },
  ];

  const renderNoteCard = (note: Note, isFavoriteSection: boolean) => {
    const theme = NOTE_COLOR_THEMES[note.color] || NOTE_COLOR_THEMES.default;
    const customSurface = getCustomNoteSurface(note.customColor);
    const hasCover = Boolean(note.coverImage);
    const lblNames = note.labelIds
      .map((id) => labelMap[id])
      .filter(Boolean)
      .slice(0, 2);

    return (
      <div
        key={note.id}
        role="button"
        tabIndex={0}
        onClick={() => onOpenNote(note.id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenNote(note.id);
          }
        }}
        style={customSurface.style}
        className={`group w-full flex flex-col text-left rounded-xl border overflow-hidden transition-all duration-150 cursor-pointer hover:border-[#7C5CE6]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CE6] ${
          customSurface.style ? customSurface.toneClass : theme.cardClass
        }`}
      >
        {hasCover && (
          <div className="w-full overflow-hidden bg-slate-950/[0.04] dark:bg-white/[0.05] shrink-0">
            <img
              src={note.coverImage}
              alt={note.title || 'Ảnh bìa'}
              referrerPolicy="no-referrer"
              className="w-full h-auto block"
            />
          </div>
        )}
        <div className="flex-1 flex flex-col justify-between p-4 w-full">
          <div>
            <div className="flex items-start justify-between gap-2 mb-1.5">
              <h3
                className={`leading-snug ${
                  customSurface.style ? '' : 'text-slate-900 dark:text-white'
                } ${
                  hasCover
                    ? 'text-[15px] font-semibold truncate'
                    : 'text-[16.5px] font-bold line-clamp-2'
                }`}
              >
                {note.title.trim() || 'Chưa đặt tiêu đề'}
              </h3>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFavorite(note.id);
                }}
                className={
                  isFavoriteSection
                    ? 'p-1 -m-1 rounded-md text-amber-500 hover:bg-amber-500/10 shrink-0 mt-0.5 cursor-pointer'
                    : 'p-1 -m-1 rounded-md text-slate-400 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 hover:text-amber-500 transition-all shrink-0 mt-0.5 cursor-pointer'
                }
                title={isFavoriteSection ? 'Bỏ ưa thích' : 'Thêm vào ưa thích'}
                aria-label={isFavoriteSection ? 'Bỏ ưa thích' : 'Đánh dấu ưa thích'}
              >
                <Star className="w-4 h-4" fill={isFavoriteSection ? 'currentColor' : 'none'} />
              </button>
            </div>
            <NotePreviewBody
              html={note.contentHtml}
              fadeOverflow
              className={`font-normal leading-relaxed mb-3 overflow-hidden ${
                customSurface.style
                  ? 'note-meta-muted'
                  : 'text-slate-600 dark:text-slate-400'
              } ${
                hasCover
                  ? 'text-[13px] max-h-[96px]'
                  : isFavoriteSection
                    ? 'text-[13.5px] max-h-[140px]'
                    : 'text-[13.5px] max-h-[156px]'
              }`}
            />
          </div>
          <div
            className={`flex items-center gap-1.5 text-[11.5px] truncate pt-1 ${
              customSurface.style
                ? 'note-meta-muted'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <span className="tabular-nums shrink-0">
              {formatShortDate(note.updatedAt)}
            </span>
            {lblNames.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate">{lblNames.join(' · ')}</span>
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderMasonryColumns = (items: Note[], isFavoriteSection: boolean) => {
    const columns: Note[][] = Array.from({ length: columnCount }, () => []);
    items.forEach((item, idx) => {
      columns[idx % columnCount].push(item);
    });

    return (
      <div className="flex items-start gap-3.5">
        {columns.map((colItems, colIdx) => (
          <div key={colIdx} className="flex-1 min-w-0 flex flex-col gap-3.5">
            {colItems.map((note) => renderNoteCard(note, isFavoriteSection))}
          </div>
        ))}
      </div>
    );
  };

  return (
    <main className="flex-1 h-full overflow-y-auto thin-scrollbar bg-[#F9F9FB] dark:bg-[#111216]">
      <div className="max-w-5xl mx-auto px-5 sm:px-8 md:px-12 py-8 md:py-10 space-y-10">
        {/* Greeting Header */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200/80 dark:border-slate-800">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-[12.5px] font-medium text-slate-500 dark:text-slate-400">
              <CalendarDays className="w-3.5 h-3.5" />
              <span className="capitalize">{todayLabel}</span>
            </div>
            <h1 className="text-[28px] sm:text-[34px] font-bold tracking-tight text-slate-900 dark:text-white text-balance">
              {greeting}
            </h1>
            <p className="text-[13.5px] text-slate-500 dark:text-slate-400 tabular-nums">
              {activeNotes.length} ghi chú đang hoạt động · {allFavoriteNotes.length} ưa thích ·{' '}
              {labels.length} nhãn phân loại
            </p>
          </div>

          <button
            type="button"
            onClick={onCreateBlank}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#7C5CE6] hover:bg-[#6A48D8] text-white text-[13.5px] font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <FilePlus2 className="w-4 h-4" />
            <span>Viết ghi chú mới</span>
          </button>
        </header>

        {/* Quick Templates */}
        <section className="space-y-3.5">
          <h2 className="text-[15px] font-bold text-slate-800 dark:text-slate-100">
            Bắt đầu nhanh với mẫu có sẵn
          </h2>
          <div className="flex flex-wrap gap-3">
            {templates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() =>
                  tpl.id === 'blank'
                    ? onCreateBlank()
                    : onCreateFromTemplate(tpl.title, tpl.contentHtml)
                }
                className="w-full sm:w-[calc((100%-0.75rem-1px)/2)] lg:w-[calc((100%-2.25rem-1px)/4)] text-left p-4 rounded-xl border border-slate-200/90 bg-white hover:border-[#7C5CE6]/60 hover:bg-[#FAF9FE] transition-all duration-150 dark:border-slate-800 dark:bg-[#171920] dark:hover:border-[#7C5CE6]/50 dark:hover:bg-[#1D1F28] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CE6]"
              >
                <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-3">
                  {tpl.icon}
                </div>
                <div className="text-[14px] font-semibold text-slate-900 dark:text-white mb-1">
                  {tpl.name}
                </div>
                <p className="text-[12.5px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  {tpl.description}
                </p>
              </button>
            ))}
          </div>
        </section>

        {/* Favorites */}
        {allFavoriteNotes.length > 0 && (
          <section className="space-y-3.5">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-[15px] font-bold text-slate-800 dark:text-slate-100 shrink-0">
                Ghi chú ưa thích
              </h2>
              <LabelFilterControl
                labels={labels}
                selectedIds={validFavLabelIds}
                isOpen={openFilterTarget === 'favorites'}
                onToggleOpen={() =>
                  setOpenFilterTarget((prev) => (prev === 'favorites' ? null : 'favorites'))
                }
                onClose={() => setOpenFilterTarget(null)}
                onToggleLabel={toggleFavFilterLabel}
                onClear={() => {
                  setSelectedFavLabelIds([]);
                  setOpenFilterTarget(null);
                }}
              />
            </div>

            {favoriteNotes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center space-y-2.5">
                <p className="text-[13.5px] text-slate-500 dark:text-slate-400">
                  Không có ghi chú ưa thích nào khớp với các nhãn đã chọn.
                </p>
                <button
                  type="button"
                  onClick={() => setSelectedFavLabelIds([])}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-[12.5px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Xóa bộ lọc
                </button>
              </div>
            ) : (
              renderMasonryColumns(favoriteNotes, true)
            )}
          </section>
        )}

        {/* Recent Notes (all active non-favorite notes) */}
        <section className="space-y-3.5">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-[15px] font-bold text-slate-800 dark:text-slate-100 shrink-0">
              Chỉnh sửa gần đây
            </h2>
            <LabelFilterControl
              labels={labels}
              selectedIds={validRecentLabelIds}
              isOpen={openFilterTarget === 'recent'}
              onToggleOpen={() =>
                setOpenFilterTarget((prev) => (prev === 'recent' ? null : 'recent'))
              }
              onClose={() => setOpenFilterTarget(null)}
              onToggleLabel={toggleRecentFilterLabel}
              onClear={() => {
                setSelectedRecentLabelIds([]);
                setOpenFilterTarget(null);
              }}
            />
          </div>

          {recentNotes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center space-y-2.5">
              <p className="text-[14px] text-slate-500 dark:text-slate-400">
                {validRecentLabelIds.length > 0
                  ? 'Không có ghi chú nào khớp với các nhãn đã chọn.'
                  : activeNotes.length > 0 && allNonFavoriteRecentNotes.length === 0
                    ? 'Tất cả ghi chú đang hoạt động đều nằm trong mục Ghi chú ưa thích.'
                    : 'Bạn chưa có ghi chú nào. Nhấn "Viết ghi chú mới" để bắt đầu.'}
              </p>
              {validRecentLabelIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedRecentLabelIds([])}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-[12.5px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Xóa bộ lọc
                </button>
              )}
            </div>
          ) : (
            renderMasonryColumns(recentNotes, false)
          )}
        </section>
      </div>
    </main>
  );
};

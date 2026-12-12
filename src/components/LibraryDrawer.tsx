import { useState } from 'react';
import { Bookmark, Clock, Trash2, X } from 'lucide-react';
import type { BookmarkItem, HistoryItem } from '../types/browser';

interface LibraryDrawerProps {
  isOpen: boolean;
  bookmarks: BookmarkItem[];
  history: HistoryItem[];
  onClose: () => void;
  onOpenUrl: (url: string) => void;
  onRemoveBookmark: (url: string) => void;
  onClearHistory: () => void;
}

export function LibraryDrawer({
  isOpen,
  bookmarks,
  history,
  onClose,
  onOpenUrl,
  onRemoveBookmark,
  onClearHistory,
}: LibraryDrawerProps) {
  const [mode, setMode] = useState<'bookmarks' | 'history'>('bookmarks');
  const [filter, setFilter] = useState('');

  if (!isOpen) return null;

  const q = filter.trim().toLowerCase();
  const filteredBookmarks = bookmarks.filter(
    (b) => !q || b.title.toLowerCase().includes(q) || b.url.toLowerCase().includes(q)
  );
  const filteredHistory = history.filter(
    (h) => !q || h.title.toLowerCase().includes(q) || h.url.toLowerCase().includes(q)
  );

  return (
    <aside
      className="w-72 shrink-0 border-r border-[#2e234e] bg-[#130e22] flex flex-col"
      aria-label="Bookmarks and History"
    >
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-[#2e234e]">
        <div className="flex items-center gap-1 rounded-lg bg-[#0b0814] p-1 border border-[#2a2048]">
          <button
            type="button"
            onClick={() => setMode('bookmarks')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
              mode === 'bookmarks' ? 'bg-purple-600 text-white' : 'text-[#a696ca] hover:text-white'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" />
            Bookmarks
          </button>
          <button
            type="button"
            onClick={() => setMode('history')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
              mode === 'history' ? 'bg-purple-600 text-white' : 'text-[#a696ca] hover:text-white'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            History
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close Library"
          className="rounded-md p-1 text-[#a696ca] hover:bg-[#231942] hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="p-2.5 border-b border-[#231a3d] flex items-center gap-2">
        <input
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder={mode === 'bookmarks' ? 'Filter bookmarks…' : 'Filter history…'}
          aria-label="Filter library items"
          className="w-full rounded-lg border border-[#2e234e] bg-[#0b0814] px-2.5 py-1.5 text-xs text-white placeholder-[#7d6da6] outline-none focus:border-purple-500"
        />
        {mode === 'history' && history.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            title="Clear history"
            aria-label="Clear history"
            className="rounded-lg border border-[#2e234e] p-1.5 text-[#a696ca] hover:border-rose-400/50 hover:text-rose-300 cursor-pointer shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {mode === 'bookmarks' ? (
          filteredBookmarks.length === 0 ? (
            <p className="px-2 py-6 text-center text-xs text-[#8d7db5]">
              No bookmarks saved yet. Click the star button in the toolbar to bookmark a page.
            </p>
          ) : (
            filteredBookmarks.map((item) => (
              <div
                key={item.url}
                className="group flex items-center gap-2 rounded-lg border border-[#251c40] bg-[#18112d] px-2.5 py-2 hover:border-purple-500/50"
              >
                <button
                  type="button"
                  onClick={() => onOpenUrl(item.url)}
                  className="flex-1 min-w-0 text-left cursor-pointer"
                >
                  <div className="truncate text-xs font-medium text-[#f4efff]">{item.title}</div>
                  <div className="truncate text-[11px] font-mono-tabular text-[#8d7db5]">
                    {item.url}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveBookmark(item.url)}
                  aria-label={`Remove bookmark ${item.title}`}
                  className="rounded p-1 text-[#8d7db5] hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer shrink-0"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )
        ) : filteredHistory.length === 0 ? (
          <p className="px-2 py-6 text-center text-xs text-[#8d7db5]">
            Your browsing history is empty.
          </p>
        ) : (
          filteredHistory.slice(0, 100).map((item, idx) => (
            <button
              key={`${item.url}-${idx}`}
              type="button"
              onClick={() => onOpenUrl(item.url)}
              className="w-full rounded-lg border border-[#251c40] bg-[#18112d] px-2.5 py-2 text-left hover:border-purple-500/50 cursor-pointer block"
            >
              <div className="truncate text-xs font-medium text-[#f4efff]">{item.title}</div>
              <div className="truncate text-[11px] font-mono-tabular text-[#8d7db5]">
                {item.url}
              </div>
            </button>
          ))
        )}
      </div>
    </aside>
  );
}

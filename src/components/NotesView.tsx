import React, { useMemo, useState } from 'react';
import { Pencil, Pin, Plus, Search, Trash2 } from 'lucide-react';
import { NoteItem } from '../types/planner';
import { formatTimestamp } from '../utils/dateUtils';
import { ConfirmDialog } from './ConfirmDialog';
import { CollapsiblePanel, SectionEntrance } from './MotionPrimitives';

interface NotesViewProps {
  notes: NoteItem[];
  onAddNote: (data: { title: string; description: string; pinned?: boolean }) => Promise<NoteItem>;
  onUpdateNote: (
    id: number,
    data: Partial<{ title: string; description: string; pinned: boolean }>,
    successMsg?: string
  ) => Promise<NoteItem>;
  onDeleteNote: (id: number) => Promise<void>;
}

export const NotesView: React.FC<NotesViewProps> = ({
  notes,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
}) => {
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<NoteItem | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [pinned, setPinned] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<NoteItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.description.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [notes, search]);

  const openCreateForm = () => {
    setEditingNote(null);
    setTitle('');
    setDescription('');
    setPinned(false);
    setFormError(null);
    setFormOpen(true);
  };

  const openEditForm = (note: NoteItem) => {
    setEditingNote(note);
    setTitle(note.title);
    setDescription(note.description);
    setPinned(note.pinned);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setFormError('Please enter a note title.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      if (editingNote) {
        await onUpdateNote(editingNote.id, {
          title: trimmedTitle,
          description: description.trim(),
          pinned,
        });
      } else {
        await onAddNote({
          title: trimmedTitle,
          description: description.trim(),
          pinned,
        });
      }
      setFormOpen(false);
      setEditingNote(null);
      setTitle('');
      setDescription('');
      setPinned(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save note.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteNote(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Search + Add Note Bar */}
      <SectionEntrance>
        <div className="paper-sheet rounded-lg p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#77736B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes by title or details..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-md border border-[#D8CCB7] bg-[#F2EBDD]/40 text-[#252525] placeholder:text-[#77736B]"
            />
          </div>
          <button
            type="button"
            onClick={openCreateForm}
            className="btn-amber px-4 py-2 rounded-md text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <Plus className="w-4 h-4" />
            <span>New Note</span>
          </button>
        </div>
      </SectionEntrance>

      {/* Smoothly Expanding Note Editor */}
      <CollapsiblePanel open={formOpen}>
        <form onSubmit={handleSubmit} className="paper-sheet rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-[#D8CCB7]">
            <h2 className="font-editorial text-xl font-semibold text-[#243653]">
              {editingNote ? 'Edit Note' : 'Create Note'}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="btn-icon-soft px-2.5 py-1 text-xs font-medium"
            >
              Cancel
            </button>
          </div>

          {formError && (
            <p className="text-xs font-medium text-[#991B1B] bg-[#FEE2E2] border border-[#FECACA] px-3 py-2 rounded">
              {formError}
            </p>
          )}

          <div>
            <label htmlFor="note-title" className="block text-xs font-medium text-[#243653] mb-1">
              Note Title
            </label>
            <input
              id="note-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Monthly expense details"
              className="w-full px-3 py-2 text-sm rounded-md border border-[#D8CCB7] bg-[#F2EBDD]/40 text-[#252525]"
            />
          </div>

          <div>
            <label htmlFor="note-desc" className="block text-xs font-medium text-[#243653] mb-1">
              Description
            </label>
            <textarea
              id="note-desc"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Write your note details here..."
              className="w-full px-3 py-2 text-sm rounded-md border border-[#D8CCB7] bg-[#F2EBDD]/40 text-[#252525]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-sm text-[#243653] cursor-pointer">
              <input
                type="checkbox"
                checked={pinned}
                onChange={(e) => setPinned(e.target.checked)}
                className="w-4 h-4 accent-[#243653]"
              />
              <span>Pin this note to the top</span>
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="btn-outline px-4 py-2 rounded-md text-sm font-medium min-h-[40px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-amber px-5 py-2 rounded-md text-sm font-semibold disabled:opacity-60 min-h-[40px]"
              >
                {saving ? 'Saving...' : editingNote ? 'Save Changes' : 'Save Note'}
              </button>
            </div>
          </div>
        </form>
      </CollapsiblePanel>

      {/* Notes Grid with Subtle Card Hover Lift */}
      {filteredNotes.length === 0 ? (
        <SectionEntrance delay={0.05}>
          <div className="paper-sheet rounded-lg p-10 text-center">
            <p className="font-editorial text-lg font-semibold text-[#243653]">
              {search.trim() ? 'No matching notes found' : 'No notes yet'}
            </p>
            <p className="text-sm text-[#77736B] mt-1">
              {search.trim()
                ? 'Try searching with a different keyword or clear the search box.'
                : 'Create your first note to keep shopping lists, meeting points, or important info handy.'}
            </p>
            {!search.trim() && (
              <button
                type="button"
                onClick={openCreateForm}
                className="btn-amber mt-4 px-4 py-2 rounded-md text-xs font-semibold"
              >
                Create First Note
              </button>
            )}
          </div>
        </SectionEntrance>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
          {filteredNotes.map((note, idx) => (
            <SectionEntrance key={note.id} delay={Math.min(idx * 0.03, 0.15)}>
              <article className="paper-sheet paper-card-hover rounded-lg p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-3 pb-2.5 border-b border-[#D8CCB7]/70">
                    <h3 className="font-editorial text-lg font-semibold text-[#243653] leading-snug">
                      {note.title}
                    </h3>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          void onUpdateNote(
                            note.id,
                            { pinned: !note.pinned },
                            note.pinned ? 'Note unpinned.' : 'Note pinned.'
                          )
                        }
                        aria-label={note.pinned ? 'Unpin note' : 'Pin note'}
                        title={note.pinned ? 'Unpin note' : 'Pin note'}
                        className={`p-1.5 rounded transition-colors ${
                          note.pinned
                            ? 'text-[#FFB020] bg-[#243653] hover:bg-[#2E4468]'
                            : 'btn-icon-soft'
                        }`}
                      >
                        <Pin className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditForm(note)}
                        aria-label="Edit note"
                        className="btn-icon-soft p-1.5"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(note)}
                        aria-label="Delete note"
                        className="btn-icon-soft p-1.5"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <p className="mt-3 text-sm text-[#252525] whitespace-pre-line leading-relaxed">
                    {note.description || 'No additional description.'}
                  </p>
                </div>

                <div className="pt-2.5 border-t border-[#D8CCB7]/60 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-[#77736B] tabular-nums">
                  <span>
                    {note.pinned ? 'Pinned · ' : ''}Created {formatTimestamp(note.createdAt)}
                  </span>
                  <span>Modified {formatTimestamp(note.updatedAt)}</span>
                </div>
              </article>
            </SectionEntrance>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Note?"
        message={`Are you sure you want to delete "${deleteTarget?.title ?? ''}"? This cannot be undone.`}
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useJanus } from '../context/JanusContext';
import {
  BLUEPRINT_LIMITS,
  VALID_CATEGORIES,
  VALID_MASTERY_STATUSES,
  VALID_SOURCE_TYPES,
} from '../services/firebase/validation';
import type {
  KnowledgeMaterial,
  MasteryStatus,
  MaterialCategory,
  SourceType,
} from '../types/janus';

interface MaterialModalProps {
  open: boolean;
  editingMaterial: KnowledgeMaterial | null;
  onClose: () => void;
}

export function MaterialModal({
  open,
  editingMaterial,
  onClose,
}: MaterialModalProps) {
  const { saveMaterial } = useJanus();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MaterialCategory>('Architecture');
  const [sourceType, setSourceType] = useState<SourceType>('note');
  const [masteryStatus, setMasteryStatus] = useState<MasteryStatus>('captured');
  const [sourceInfo, setSourceInfo] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [content, setContent] = useState('');
  const [pinned, setPinned] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingMaterial) {
      setTitle(editingMaterial.title);
      setCategory(editingMaterial.category);
      setSourceType(editingMaterial.sourceType);
      setMasteryStatus(editingMaterial.masteryStatus);
      setSourceInfo(editingMaterial.sourceInfo ?? '');
      setTagsText(editingMaterial.tags.join(', '));
      setContent(editingMaterial.content);
      setPinned(Boolean(editingMaterial.pinned));
    } else {
      setTitle('');
      setCategory('Architecture');
      setSourceType('note');
      setMasteryStatus('captured');
      setSourceInfo('');
      setTagsText('');
      setContent('');
      setPinned(false);
    }
    setError(null);
  }, [open, editingMaterial]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim() || !content.trim()) {
      setError('Both a title and material content are required.');
      return;
    }

    const tags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    setIsSaving(true);
    try {
      await saveMaterial(
        {
          title,
          category,
          sourceType,
          content,
          sourceInfo: sourceInfo.trim() || undefined,
          summary: editingMaterial?.summary,
          pinned,
          tags,
          masteryStatus,
        },
        editingMaterial?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save material.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 dark:bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="material-modal-title"
    >
      <div className="w-full max-w-2xl bg-white dark:bg-[#0C1324] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between">
          <h2
            id="material-modal-title"
            className="text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            {editingMaterial ? 'Edit Knowledge Material' : 'Capture Knowledge Material'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {error && (
            <div className="p-3 rounded-lg border border-rose-500/40 bg-rose-500/10 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="mat-title" className="font-medium text-slate-700 dark:text-slate-300">
                Title
              </label>
              <span className="font-mono tabular-nums text-slate-500">
                {title.length}/{BLUEPRINT_LIMITS.TITLE_MAX}
              </span>
            </div>
            <input
              id="mat-title"
              type="text"
              required
              maxLength={BLUEPRINT_LIMITS.TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Distributed Consensus with Raft"
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-[#070B16] border border-slate-300 dark:border-slate-800 focus:border-violet-500 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="mat-category"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Category
              </label>
              <select
                id="mat-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as MaterialCategory)}
                className="w-full px-3 py-2.5 bg-slate-50 dark:bg-[#070B16] border border-slate-300 dark:border-slate-800 focus:border-violet-500 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
              >
                {VALID_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="mat-source"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Source Format
              </label>
              <select
                id="mat-source"
                value={sourceType}
                onChange={(e) => setSourceType(e.target.value as SourceType)}
                className="w-full px-3 py-2.5 bg-slate-50 dark:bg-[#070B16] border border-slate-300 dark:border-slate-800 focus:border-violet-500 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
              >
                {VALID_SOURCE_TYPES.map((s) => (
                  <option key={s} value={s}>
                    {s.charAt(0).toUpperCase() + s.slice(1)}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="mat-mastery"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Mastery State
              </label>
              <select
                id="mat-mastery"
                value={masteryStatus}
                onChange={(e) => setMasteryStatus(e.target.value as MasteryStatus)}
                className="w-full px-3 py-2.5 bg-slate-50 dark:bg-[#070B16] border border-slate-300 dark:border-slate-800 focus:border-violet-500 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
              >
                {VALID_MASTERY_STATUSES.map((m) => (
                  <option key={m} value={m}>
                    {m.charAt(0).toUpperCase() + m.slice(1)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="mat-source-info"
                  className="font-medium text-slate-700 dark:text-slate-300"
                >
                  Source Reference / Citation (optional)
                </label>
                <span className="font-mono tabular-nums text-slate-500">
                  {sourceInfo.length}/{BLUEPRINT_LIMITS.MATERIAL_SOURCE_INFO_MAX}
                </span>
              </div>
              <input
                id="mat-source-info"
                type="text"
                maxLength={BLUEPRINT_LIMITS.MATERIAL_SOURCE_INFO_MAX}
                value={sourceInfo}
                onChange={(e) => setSourceInfo(e.target.value)}
                placeholder="e.g. Ongaro & Ousterhout (2014) or URL"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-[#070B16] border border-slate-300 dark:border-slate-800 focus:border-violet-500 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="mat-tags"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Tags (comma-separated, max {BLUEPRINT_LIMITS.MAX_TAGS})
              </label>
              <input
                id="mat-tags"
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="consensus, distributed-systems, raft"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-[#070B16] border border-slate-300 dark:border-slate-800 focus:border-violet-500 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label
                htmlFor="mat-content"
                className="font-medium text-slate-700 dark:text-slate-300"
              >
                Content
              </label>
              <span className="font-mono tabular-nums text-slate-500">
                {content.length}/{BLUEPRINT_LIMITS.MATERIAL_CONTENT_MAX}
              </span>
            </div>
            <textarea
              id="mat-content"
              required
              rows={8}
              maxLength={BLUEPRINT_LIMITS.MATERIAL_CONTENT_MAX}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Paste notes, research excerpts, architecture specs, or lecture transcripts..."
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-[#070B16] border border-slate-300 dark:border-slate-800 focus:border-violet-500 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none leading-relaxed"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={pinned}
              onChange={(e) => setPinned(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-violet-600 focus:ring-violet-500"
            />
            <span>Pin this material to the top of Knowledge Vault</span>
          </label>

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-800/70">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {isSaving
                ? 'Saving...'
                : editingMaterial
                  ? 'Save Changes'
                  : 'Save Material'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

import {
  Edit3,
  GraduationCap,
  MessageSquareCode,
  Pin,
  PinOff,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useJanus } from '../context/JanusContext';
import { VALID_CATEGORIES } from '../services/firebase/validation';
import type { KnowledgeMaterial, MaterialCategory } from '../types/janus';
import { MaterialModal } from './MaterialModal';

const VAULT_EMPTY_SRC = '/src/assets/images/janus_vault_prism_1796021987545.jpg';

function formatTimestamp(ms: number): string {
  try {
    return new Date(ms).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export function KnowledgeVaultView() {
  const {
    materials,
    materialsLoading,
    removeMaterial,
    setMaterialMastery,
    toggleMaterialPin,
    setSelectedSourceIds,
    setActiveView,
  } = useJanus();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | MaterialCategory>('All');
  const [selectedTag, setSelectedTag] = useState<string>('All');
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<KnowledgeMaterial | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [emptyImgError, setEmptyImgError] = useState(false);

  const allTags = useMemo(() => {
    const tagSet = new Set<string>();
    for (const mat of materials) {
      for (const t of mat.tags) {
        tagSet.add(t);
      }
    }
    return Array.from(tagSet).sort();
  }, [materials]);

  const filteredMaterials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return materials
      .filter((item) => {
        if (pinnedOnly && !item.pinned) {
          return false;
        }
        if (selectedCategory !== 'All' && item.category !== selectedCategory) {
          return false;
        }
        if (selectedTag !== 'All' && !item.tags.includes(selectedTag)) {
          return false;
        }
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          item.content.toLowerCase().includes(q) ||
          (item.sourceInfo?.toLowerCase().includes(q) ?? false) ||
          item.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort(
        (a, b) =>
          Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
          b.updatedAtMs - a.updatedAtMs
      );
  }, [materials, searchQuery, selectedCategory, selectedTag, pinnedOnly]);

  const handleOpenCreate = () => {
    setEditingMaterial(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (material: KnowledgeMaterial) => {
    setEditingMaterial(material);
    setModalOpen(true);
  };

  const handleAskAboutMaterial = (materialId: string) => {
    setSelectedSourceIds([materialId]);
    setActiveView('assistant');
  };

  const handleConfirmDelete = async (id: string) => {
    await removeMaterial(id);
    setConfirmDeleteId(null);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-50 tracking-tight">
            Knowledge Vault
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Organize saved notes, specifications, and references for grounded hybrid inference.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenCreate}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
        >
          <Plus className="w-4 h-4" />
          <span>New Material</span>
        </button>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="bg-white dark:bg-[#0C1324] border border-slate-200 dark:border-slate-800/80 rounded-xl p-4 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search titles, content, references, or tags..."
              aria-label="Search Knowledge Vault"
              className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-[#070B16] border border-slate-300 dark:border-slate-800 focus:border-violet-500 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by tag"
            value={selectedTag}
            onChange={(e) => setSelectedTag(e.target.value)}
            className="px-3.5 py-2 bg-slate-50 dark:bg-[#070B16] border border-slate-300 dark:border-slate-800 focus:border-violet-500 rounded-lg text-sm text-slate-800 dark:text-slate-200 focus:outline-none md:w-48"
          >
            <option value="All">All Tags ({allTags.length})</option>
            {allTags.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setPinnedOnly((prev) => !prev)}
            aria-pressed={pinnedOnly}
            className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              pinnedOnly
                ? 'bg-violet-600 text-white border-violet-600'
                : 'bg-slate-50 dark:bg-[#070B16] text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-700'
            }`}
          >
            <Pin className="w-3.5 h-3.5" />
            <span>Pinned Only</span>
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Category filters">
          {(['All', ...VALID_CATEGORIES] as const).map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-violet-600 text-white'
                    : 'bg-slate-100 dark:bg-[#070B16] text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-100 border border-slate-200 dark:border-slate-800/80'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Loading State */}
      {materialsLoading ? (
        <div className="space-y-3" aria-label="Loading materials">
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-28 bg-white dark:bg-[#0C1324] border border-slate-200 dark:border-slate-800/80 rounded-xl animate-pulse"
            />
          ))}
        </div>
      ) : filteredMaterials.length === 0 ? (
        /* Empty State */
        <div className="bg-white dark:bg-[#0C1324] border border-slate-200 dark:border-slate-800/80 rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
          <div className="md:col-span-5 bg-slate-950 dark:bg-[#070B16] min-h-[200px]">
            {!emptyImgError ? (
              <img
                src={VAULT_EMPTY_SRC}
                alt="Minimalist dark obsidian crystal archive block representing the JANUS Knowledge Vault"
                referrerPolicy="no-referrer"
                onError={() => setEmptyImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-6 text-xs text-slate-500">
                Knowledge Vault Archive
              </div>
            )}
          </div>
          <div className="md:col-span-7 p-8 flex flex-col justify-center space-y-4">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              {materials.length === 0
                ? 'Your Knowledge Vault is ready'
                : 'No materials match your filters'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-md">
              {materials.length === 0
                ? 'Capture technical specifications, research papers, or study notes. Selected materials become direct grounding context for the AI Assistant and Learning Studio.'
                : 'Try clearing your search query or switching category, tag, and pin filters.'}
            </p>
            <div>
              {materials.length === 0 ? (
                <button
                  type="button"
                  onClick={handleOpenCreate}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Capture First Material</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('All');
                    setSelectedTag('All');
                    setPinnedOnly(false);
                  }}
                  className="px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg transition-colors"
                >
                  Reset Filters
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Material List */
        <div className="space-y-3">
          {filteredMaterials.map((item) => {
            const isExpanded = expandedId === item.id;
            const isConfirmingDelete = confirmDeleteId === item.id;
            return (
              <article
                key={item.id}
                className="bg-white dark:bg-[#0C1324] border border-slate-200 dark:border-slate-800/80 rounded-xl p-5 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="min-w-0 space-y-1.5">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : item.id)}
                      className="text-left font-display text-base font-semibold text-slate-900 hover:text-violet-700 dark:text-slate-100 dark:hover:text-violet-300 transition-colors"
                    >
                      {item.pinned ? 'Pinned · ' : ''}
                      {item.title}
                    </button>

                    {/* Unboxed Metadata Line (Zero-Pill Discipline) */}
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{item.sourceType}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{item.wordCount} words</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        Updated {formatTimestamp(item.updatedAtMs)}
                      </span>
                      {item.tags.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-slate-500">{item.tags.join(', ')}</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <select
                      aria-label={`Mastery status for ${item.title}`}
                      value={item.masteryStatus}
                      onChange={(e) =>
                        void setMaterialMastery(
                          item.id,
                          e.target.value as KnowledgeMaterial['masteryStatus']
                        )
                      }
                      className="px-2.5 py-1.5 bg-slate-50 dark:bg-[#070B16] border border-slate-300 dark:border-slate-800 rounded-md text-xs text-slate-700 dark:text-slate-300 focus:outline-none focus:border-violet-500"
                    >
                      <option value="captured">Captured</option>
                      <option value="reviewed">Reviewed</option>
                      <option value="mastered">Mastered</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => void toggleMaterialPin(item.id, !item.pinned)}
                      aria-label={item.pinned ? `Unpin ${item.title}` : `Pin ${item.title}`}
                      title={item.pinned ? 'Unpin material' : 'Pin material'}
                      className={`p-1.5 rounded-md border transition-colors ${
                        item.pinned
                          ? 'text-violet-700 dark:text-violet-300 bg-violet-500/12 border-violet-500/30'
                          : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 border-transparent'
                      }`}
                    >
                      {item.pinned ? (
                        <PinOff className="w-4 h-4" />
                      ) : (
                        <Pin className="w-4 h-4" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleAskAboutMaterial(item.id)}
                      title="Query in AI Assistant"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/25 rounded-md transition-colors whitespace-nowrap shrink-0"
                    >
                      <MessageSquareCode className="w-3.5 h-3.5" />
                      <span>Ask AI</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveView('studio')}
                      title="Open Learning Studio"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-violet-700 dark:text-violet-300 bg-violet-500/10 hover:bg-violet-500/20 border border-violet-500/25 rounded-md transition-colors whitespace-nowrap shrink-0"
                    >
                      <GraduationCap className="w-3.5 h-3.5" />
                      <span>Study</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenEdit(item)}
                      aria-label={`Edit ${item.title}`}
                      className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 rounded-md transition-colors"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>

                    {!isConfirmingDelete ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        aria-label={`Delete ${item.title}`}
                        className="p-1.5 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 rounded-md transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ) : (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleConfirmDelete(item.id)}
                          className="px-2.5 py-1 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-md transition-colors"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {item.sourceInfo && (
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    Source: {item.sourceInfo}
                  </div>
                )}

                {item.summary && isExpanded && (
                  <div className="p-3.5 rounded-lg bg-violet-50 dark:bg-violet-500/10 border border-violet-200 dark:border-violet-500/25 space-y-1">
                    <div className="text-xs font-semibold text-violet-700 dark:text-violet-300">
                      Saved AI Summary
                    </div>
                    <div className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                      {item.summary}
                    </div>
                  </div>
                )}

                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                  {isExpanded
                    ? item.content
                    : item.content.length > 260
                      ? `${item.content.slice(0, 260)}...`
                      : item.content}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  {(item.content.length > 260 || item.summary) ? (
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : item.id)}
                      className="font-medium text-violet-600 hover:text-violet-500 dark:text-violet-400 dark:hover:text-violet-300"
                    >
                      {isExpanded ? 'Show less' : 'Read full material'}
                    </button>
                  ) : (
                    <span />
                  )}

                  {isExpanded && (
                    <span className="font-mono tabular-nums text-slate-400 dark:text-slate-500">
                      Created {formatTimestamp(item.createdAtMs)}
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <MaterialModal
        open={modalOpen}
        editingMaterial={editingMaterial}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
}

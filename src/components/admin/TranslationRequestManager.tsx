import React, { useCallback, useEffect, useState } from 'react';
import {
  ExternalLink,
  Loader2,
  Search,
  Trash2,
  ThumbsUp,
  AlertTriangle,
  HeartHandshake,
  Plus,
  X,
  Check,
} from 'lucide-react';
import type { Game } from '../../types/game';
import { ApiError } from '../../services/apiClient';
import {
  addManualDonation,
  deleteManualDonation,
  deleteTranslationRequest,
  getRequestDonations,
  getTranslationRequests,
  updateTranslationRequest,
  type TranslationRequestFilter,
} from '../../services/translationRequestsService';
import {
  TRANSLATION_REQUEST_STATUS_LABELS,
  steamStoreUrl,
  type TranslationDonation,
  type TranslationRequest,
  type TranslationRequestStatus,
} from '../../types/translationRequest';

const FILTERS: Array<[TranslationRequestFilter, string]> = [
  ['all', 'Barchasi'],
  ['open', TRANSLATION_REQUEST_STATUS_LABELS.open],
  ['accepted', TRANSLATION_REQUEST_STATUS_LABELS.accepted],
  ['done', TRANSLATION_REQUEST_STATUS_LABELS.done],
  ['rejected', TRANSLATION_REQUEST_STATUS_LABELS.rejected],
];

const STATUSES = Object.keys(TRANSLATION_REQUEST_STATUS_LABELS) as TranslationRequestStatus[];

const errorText = (err: unknown) => (err instanceof ApiError ? err.message : 'Nimadir xato ketdi.');

/** Admin view of the players' translation requests: change status, link the site game, delete. */
export const TranslationRequestManager: React.FC<{ games: Game[] }> = ({ games }) => {
  const [filter, setFilter] = useState<TranslationRequestFilter>('all');
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [items, setItems] = useState<TranslationRequest[]>([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [goalDrafts, setGoalDrafts] = useState<Record<number, string>>({});

  // Donation management modal state
  const [donationModalItem, setDonationModalItem] = useState<TranslationRequest | null>(null);
  const [donationsList, setDonationsList] = useState<TranslationDonation[]>([]);
  const [donationsLoading, setDonationsLoading] = useState(false);
  const [manualAmount, setManualAmount] = useState('25000');
  const [manualDonorName, setManualDonorName] = useState('');
  const [manualNote, setManualNote] = useState('');
  const [submittingDonation, setSubmittingDonation] = useState(false);
  const [donationError, setDonationError] = useState<string | null>(null);

  const load = useCallback(async (which: TranslationRequestFilter, text: string, nextPage: number) => {
    setLoading(true);
    setError(null);
    try {
      const data = await getTranslationRequests(which, nextPage, text);
      setItems((prev) => (nextPage === 1 ? data.results : [...prev, ...data.results]));
      setCount(data.count);
      setPage(data.page);
      setHasMore(data.hasMore);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const openDonationsModal = async (item: TranslationRequest) => {
    setDonationModalItem(item);
    setDonationError(null);
    setDonationsLoading(true);
    try {
      const data = await getRequestDonations(item.id);
      setDonationsList(data.donations);
    } catch (err) {
      setDonationError(errorText(err));
    } finally {
      setDonationsLoading(false);
    }
  };

  const handleAddManualDonation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!donationModalItem) return;
    const amt = parseInt(manualAmount.replace(/[^0-9]/g, ''), 10) || 0;
    if (amt < 1000) {
      setDonationError('Donat summasi kamida 1 000 so‘m bo‘lishi kerak.');
      return;
    }

    setSubmittingDonation(true);
    setDonationError(null);
    try {
      const res = await addManualDonation(donationModalItem.id, {
        amount: amt,
        donorName: manualDonorName.trim(),
        note: manualNote.trim(),
      });
      setDonationsList((prev) => [res.donation, ...prev]);
      setItems((prev) =>
        prev.map((row) => (row.id === donationModalItem.id ? { ...res.request, rank: row.rank } : row))
      );
      setDonationModalItem((prev) => (prev ? { ...res.request, rank: prev.rank } : null));
      setManualDonorName('');
      setManualNote('');
    } catch (err) {
      setDonationError(errorText(err));
    } finally {
      setSubmittingDonation(false);
    }
  };

  const handleDeleteDonation = async (donationId: number) => {
    if (!donationModalItem || !window.confirm('Ushbu donat yozuvi o‘chirilsinmi?')) return;
    setDonationError(null);
    try {
      const res = await deleteManualDonation(donationId);
      setDonationsList((prev) => prev.filter((d) => d.id !== donationId));
      setItems((prev) =>
        prev.map((row) => (row.id === donationModalItem.id ? { ...res.request, rank: row.rank } : row))
      );
      setDonationModalItem((prev) => (prev ? { ...res.request, rank: prev.rank } : null));
    } catch (err) {
      setDonationError(errorText(err));
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => setAppliedSearch(search), 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    void load(filter, appliedSearch, 1);
  }, [filter, appliedSearch, load]);

  const save = async (item: TranslationRequest, changes: Parameters<typeof updateTranslationRequest>[1]) => {
    setSavingId(item.id);
    setError(null);
    try {
      const updated = await updateTranslationRequest(item.id, changes);
      // The list's own rank stays; the server returns none for a single item.
      setItems((prev) => prev.map((row) => (row.id === item.id ? { ...updated, rank: row.rank } : row)));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSavingId(null);
    }
  };

  const remove = async (item: TranslationRequest) => {
    if (!window.confirm(`"${item.title}" taklifi va uning ${item.votes} ta ovozi o‘chirilsinmi?`)) return;
    setSavingId(item.id);
    setError(null);
    try {
      await deleteTranslationRequest(item.id);
      setItems((prev) => prev.filter((row) => row.id !== item.id));
      setCount((n) => Math.max(0, n - 1));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSavingId(null);
    }
  };

  const openTopDonationModal = () => {
    if (items.length === 0) return;
    void openDonationsModal(items[0]);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-white">O‘yin takliflari & Donatlar</h2>
          <p className="text-xs text-gray-400 mt-1">
            Ovozlar, donat limiti va Taps.uz / qo‘lda kelgan donatlarni boshqarish. Jami: {count} ta
          </p>
        </div>
        <div className="flex flex-col sm:flex-row flex-wrap gap-2">
          {items.length > 0 && (
            <button
              type="button"
              onClick={openTopDonationModal}
              className="h-10 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0B0D12] text-xs font-extrabold cursor-pointer transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Taps / Qo‘lda donat qo‘shish</span>
            </button>
          )}
          <div className="relative">
            <Search className="w-4 h-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nomi bo‘yicha qidirish"
              className="w-full sm:w-56 h-10 pl-9 pr-3 rounded-xl bg-[#141821] border border-[#2A3245] text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-[#A3E635]/60"
            />
          </div>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as TranslationRequestFilter)}
            className="h-10 px-3 rounded-xl bg-[#141821] border border-[#2A3245] text-sm text-white focus:outline-none"
          >
            {FILTERS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-300">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {items.length === 0 && loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-gray-500" />
        </div>
      ) : items.length === 0 ? (
        <div className="p-8 rounded-2xl border border-dashed border-[#2A3245] text-center text-sm text-gray-400">
          Takliflar topilmadi.
        </div>
      ) : (
        <ul className="space-y-2.5">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-col lg:flex-row lg:items-center gap-3 p-3 sm:p-4 rounded-2xl bg-[#141821] border border-[#2A3245]"
            >
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <span className="w-7 text-center text-sm font-black text-gray-500 tabular-nums shrink-0">{item.rank ?? '—'}</span>
                <img
                  src={item.imageUrl}
                  alt=""
                  loading="lazy"
                  className="w-20 sm:w-24 aspect-[460/215] object-cover rounded-lg bg-[#0B0D12] border border-[#2A3245] shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white truncate">{item.title}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-400">
                    <span className="inline-flex items-center gap-1 text-[#A3E635] font-bold">
                      <ThumbsUp className="w-3.5 h-3.5" />
                      {item.votes}
                    </span>
                    <span className={`inline-flex items-center gap-1 font-bold ${item.isFunded ? 'text-[#A3E635]' : 'text-amber-300'}`}>
                      <HeartHandshake className="w-3.5 h-3.5" />
                      {item.donatedAmount.toLocaleString('ru-RU')} / {item.donationGoal.toLocaleString('ru-RU')} so‘m ({item.donationPercent}%)
                    </span>
                    <a
                      href={steamStoreUrl(item.steamAppId)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 py-2 -my-1 hover:text-white"
                    >
                      Steam {item.steamAppId}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] lg:flex lg:flex-wrap items-center gap-2">
                {/* Editable Donation Goal */}
                <div className="flex items-center gap-1.5 col-span-2 sm:col-span-1">
                  <span className="text-[11px] text-gray-400 whitespace-nowrap">Limit:</span>
                  <input
                    type="number"
                    min={1000}
                    step={5000}
                    value={goalDrafts[item.id] ?? String(item.donationGoal)}
                    onChange={(e) => setGoalDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))}
                    disabled={savingId === item.id}
                    aria-label="Donat limiti (so‘m)"
                    title="Donat limiti (so‘m)"
                    className="h-10 lg:h-9 w-24 px-2.5 rounded-lg bg-[#0B0D12] border border-[#2A3245] focus:border-[#A3E635]/60 text-xs text-white focus:outline-none tabular-nums"
                  />
                  {goalDrafts[item.id] !== undefined && Number(goalDrafts[item.id]) !== item.donationGoal && (
                    <button
                      type="button"
                      disabled={savingId === item.id}
                      onClick={async () => {
                        const nextGoal = parseInt(goalDrafts[item.id], 10);
                        if (!nextGoal || nextGoal < 1000) {
                          setError('Donat limiti kamida 1 000 so‘m bo‘lishi kerak.');
                          return;
                        }
                        await save(item, { donationGoal: nextGoal });
                        setGoalDrafts((prev) => {
                          const copy = { ...prev };
                          delete copy[item.id];
                          return copy;
                        });
                      }}
                      title="Limitni saqlash"
                      className="h-10 w-10 lg:h-9 lg:w-9 flex items-center justify-center rounded-lg bg-[#A3E635] text-[#0B0D12] hover:bg-[#84CC16] cursor-pointer shrink-0"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => void openDonationsModal(item)}
                  className="h-10 lg:h-9 px-2.5 inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Donat qo‘shish</span>
                </button>
                <select
                  value={item.status}
                  disabled={savingId === item.id}
                  onChange={(e) => save(item, { status: e.target.value as TranslationRequestStatus })}
                  aria-label="Holati"
                  className="h-10 lg:h-9 w-full lg:w-auto min-w-0 px-2.5 rounded-lg bg-[#0B0D12] border border-[#2A3245] text-xs text-white focus:outline-none disabled:opacity-60"
                >
                  {STATUSES.map((value) => (
                    <option key={value} value={value}>
                      {TRANSLATION_REQUEST_STATUS_LABELS[value]}
                    </option>
                  ))}
                </select>
                <select
                  value={item.game?.slug ?? ''}
                  disabled={savingId === item.id}
                  onChange={(e) => save(item, { gameSlug: e.target.value || null })}
                  aria-label="Saytdagi o‘yin"
                  className="h-10 lg:h-9 w-full lg:w-auto min-w-0 lg:max-w-[12rem] px-2.5 rounded-lg bg-[#0B0D12] border border-[#2A3245] text-xs text-white focus:outline-none disabled:opacity-60"
                >
                  <option value="">Saytdagi o‘yin: yo‘q</option>
                  {games.map((game) => (
                    <option key={game.slug} value={game.slug}>
                      {game.title}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => remove(item)}
                  disabled={savingId === item.id}
                  aria-label="O‘chirish"
                  title="O‘chirish"
                  className="h-10 w-10 lg:h-9 lg:w-9 flex items-center
 justify-center rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-500/10 cursor-pointer disabled:opacity-60"
                >
                  {savingId === item.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {hasMore && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => void load(filter, appliedSearch, page + 1)}
            disabled={loading}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#141821] border border-[#2A3245] text-sm font-semibold text-white cursor-pointer disabled:opacity-60"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            Yana ko‘rsatish
          </button>
        </div>
      )}

      {/* Donations Management Modal */}
      {donationModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="fixed inset-0" onClick={() => setDonationModalItem(null)} aria-hidden="true" />
          <div className="relative z-10 w-full max-w-lg bg-[#141821] border border-[#2A3245] rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            <div className="p-4 sm:p-5 border-b border-[#2A3245] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-white truncate">{donationModalItem.title}</h3>
                <p className="text-xs text-amber-300 font-semibold mt-0.5">
                  To‘plangan: {donationModalItem.donatedAmount.toLocaleString('ru-RU')} /{' '}
                  {donationModalItem.donationGoal.toLocaleString('ru-RU')} so‘m ({donationModalItem.donationPercent}%)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDonationModalItem(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
              {/* Quick Game Selector when switching between games */}
              {items.length > 1 && (
                <div>
                  <label className="block text-[11px] font-semibold text-gray-400 mb-1">
                    O‘yinni tanlang:
                  </label>
                  <select
                    value={donationModalItem.id}
                    onChange={(e) => {
                      const nextItem = items.find((row) => row.id === Number(e.target.value));
                      if (nextItem) void openDonationsModal(nextItem);
                    }}
                    className="w-full h-9 px-3 rounded-xl bg-[#0B0D12] border border-[#2A3245] text-xs text-white focus:outline-none focus:border-[#A3E635]/60"
                  >
                    {items.map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.title} ({row.donatedAmount.toLocaleString('ru-RU')} / {row.donationGoal.toLocaleString('ru-RU')} so‘m)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Add Manual Donation Form */}
              <form onSubmit={handleAddManualDonation} className="p-3.5 rounded-xl bg-[#0B0D12] border border-[#2A3245] space-y-2.5">
                <p className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5 text-[#A3E635]" />
                  Taps.uz yoki qo‘lda kelgan donatni qo‘shish
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {['Taps.uz orqali donat', 'Karta orqali donat', 'Telegram orqali donat'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setManualNote(preset)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-semibold border cursor-pointer transition-colors ${
                        manualNote === preset
                          ? 'bg-amber-400/20 text-amber-300 border-amber-400/50'
                          : 'bg-[#141821] text-gray-400 border-[#2A3245] hover:text-white'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={1000}
                    step={1000}
                    required
                    value={manualAmount}
                    onChange={(e) => setManualAmount(e.target.value)}
                    placeholder="Summa (so‘m)"
                    className="h-9 px-3 rounded-lg bg-[#141821] border border-[#2A3245] text-xs text-white focus:outline-none focus:border-[#A3E635]/60"
                  />
                  <input
                    type="text"
                    value={manualDonorName}
                    onChange={(e) => setManualDonorName(e.target.value)}
                    placeholder="Homiy ismi (ixtiyoriy)"
                    maxLength={120}
                    className="h-9 px-3 rounded-lg bg-[#141821] border border-[#2A3245] text-xs text-white focus:outline-none focus:border-[#A3E635]/60"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={manualNote}
                    onChange={(e) => setManualNote(e.target.value)}
                    placeholder="Izoh (masalan: Taps.uz / Karta donat)"
                    maxLength={255}
                    className="flex-1 h-9 px-3 rounded-lg bg-[#141821] border border-[#2A3245] text-xs text-white focus:outline-none focus:border-[#A3E635]/60"
                  />
                  <button
                    type="submit"
                    disabled={submittingDonation}
                    className="h-9 px-4 rounded-lg bg-[#A3E635] hover:bg-[#84CC16] text-[#0B0D12] text-xs font-extrabold cursor-pointer disabled:opacity-60 shrink-0"
                  >
                    {submittingDonation ? 'Saqlanmoqda...' : 'Qo‘shish'}
                  </button>
                </div>
              </form>

              {donationError && (
                <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-300">
                  {donationError}
                </div>
              )}

              {/* Existing Donations List */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-gray-300">Donatlar tarixi ({donationsList.length})</p>
                {donationsLoading ? (
                  <div className="flex justify-center py-6">
                    <Loader2 className="w-5 h-5 animate-spin text-gray-500" />
                  </div>
                ) : donationsList.length === 0 ? (
                  <p className="text-xs text-gray-500 py-4 text-center border border-dashed border-[#2A3245] rounded-xl">
                    Hozircha donatlar yo‘q.
                  </p>
                ) : (
                  <ul className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {donationsList.map((d) => (
                      <li
                        key={d.id}
                        className="p-2.5 rounded-xl bg-[#0B0D12] border border-[#2A3245] flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#A3E635]">
                              +{d.amount.toLocaleString('ru-RU')} so‘m
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                d.source === 'click'
                                  ? 'bg-sky-500/15 text-sky-300'
                                  : 'bg-amber-500/15 text-amber-300'
                              }`}
                            >
                              {d.source === 'click' ? 'Click' : 'Qo‘lda'}
                            </span>
                            <span className="text-white font-semibold truncate">{d.donorName}</span>
                          </div>
                          {(d.note || d.donorEmail) && (
                            <p className="text-[11px] text-gray-400 truncate mt-0.5">
                              {d.donorEmail ? `${d.donorEmail} • ` : ''}
                              {d.note}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleDeleteDonation(d.id)}
                          title="O‘chirish"
                          className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Gift,
  Copy,
  Check,
  Send,
  Clock,
  CheckCircle2,
  Loader2,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { SEO } from '../components/common/SEO';
import { useAuth } from '../context/AuthContext';
import { fetchMyGifts, type GiftItem } from '../services/paymentService';

export const MyGiftsPage: React.FC = () => {
  const { user, loading: authLoading, signInWithGoogle } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const paymentSuccess = searchParams.get('payment') === 'success';
  const recentOrderId = searchParams.get('orderId') || '';

  const [gifts, setGifts] = useState<GiftItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [waitingForOrder, setWaitingForOrder] = useState(paymentSuccess && Boolean(recentOrderId));

  const loadGifts = useCallback(async () => {
    try {
      const data = await fetchMyGifts();
      setGifts(data || []);
      return data || [];
    } catch {
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    let attempts = 0;

    const sync = async () => {
      const list = await loadGifts();
      if (cancelled) return;

      // If redirected back from Click, wait briefly for webhook to finalize the gift
      if (recentOrderId && !list.some((g) => g.orderId === recentOrderId) && attempts < 5) {
        attempts += 1;
        setTimeout(sync, 2000);
      } else {
        setWaitingForOrder(false);
        if (paymentSuccess) {
          const next = new URLSearchParams(searchParams);
          next.delete('payment');
          setSearchParams(next, { replace: true });
        }
      }
    };

    sync();
    return () => {
      cancelled = true;
    };
  }, [authLoading, user, recentOrderId, paymentSuccess, loadGifts, searchParams, setSearchParams]);

  const getGiftUrl = (code: string) => `${window.location.origin}/gift/${code}`;

  const handleCopy = (code: string) => {
    navigator.clipboard?.writeText(getGiftUrl(code)).then(() => {
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2500);
    });
  };

  const getTelegramShareUrl = (gift: GiftItem) => {
    const url = getGiftUrl(gift.code);
    const text = `Senga SubGame'da "${gift.gameTitle}" o‘yinini sovg‘a qildim! Havola orqali kirib 1 bosishda qabul qilib ol:`;
    return `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
  };

  return (
    <div className="min-h-screen bg-[#0B0D12] pt-24 pb-20 px-4">
      <SEO
        title="Sovg‘alarim — SubGame"
        description="Do‘stlaringizga yuborgan SubGame o‘yin sovg‘alari va ularning holati."
      />

      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-pink-500/15 text-pink-300 border border-pink-500/30 text-xs font-bold mb-3">
              <Gift className="w-3.5 h-3.5" />
              <span>Sovg‘a markazi</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight">
              Yuborilgan sovg‘alarim
            </h1>
            <p className="text-xs sm:text-sm text-gray-400 mt-1.5">
              Sotib olgan sovg‘a havolalaringizni nusxalab, Telegram orqali do‘stlaringizga ulashing.
            </p>
          </div>

          <Link
            to="/games"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A3E635] hover:bg-[#84CC16] text-[#0B0D12] text-xs sm:text-sm font-bold transition-all self-start sm:self-auto"
          >
            <span>Yangi sovg‘a tanlash</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Waiting for Click webhook banner */}
        {waitingForOrder && (
          <div className="p-4 rounded-2xl bg-sky-500/10 border border-sky-500/30 flex items-center gap-3 text-xs sm:text-sm text-sky-300">
            <Loader2 className="w-5 h-5 animate-spin shrink-0" />
            <span>To‘lov tasdiqlanmoqda va sovg‘a havolangiz tayyorlanmoqda...</span>
          </div>
        )}

        {/* Body */}
        {authLoading || loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3 rounded-3xl bg-[#141821] border border-[#2A3245]">
            <Loader2 className="w-8 h-8 text-pink-400 animate-spin" />
            <p className="text-xs text-gray-400">Sovg‘alar yuklanmoqda...</p>
          </div>
        ) : !user ? (
          <div className="p-10 rounded-3xl bg-[#141821] border border-[#2A3245] text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-pink-500/15 border border-pink-500/30 text-pink-400 flex items-center justify-center mx-auto">
              <Gift className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-bold text-white">Hisobingizga kiring</h2>
            <p className="text-xs sm:text-sm text-gray-400 max-w-md mx-auto">
              Yuborgan sovg‘alaringiz ro‘yxati va havolalarini ko‘rish uchun Google hisobingiz bilan kiring.
            </p>
            <button
              onClick={signInWithGoogle}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white hover:bg-gray-100 text-[#0B0D12] font-bold text-sm transition-all cursor-pointer"
            >
              <span>Google bilan kirish</span>
            </button>
          </div>
        ) : gifts.length === 0 ? (
          <div className="p-10 rounded-3xl bg-[#141821] border border-[#2A3245] text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-pink-500/15 border border-pink-500/30 text-pink-400 flex items-center justify-center mx-auto">
              <Gift className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-bold text-white">Hozircha sovg‘alar yo‘q</h2>
            <p className="text-xs sm:text-sm text-gray-400 max-w-md mx-auto">
              Istalgan pullik o‘yin sahifasiga kirib, «Sovg‘a qilish» tugmasi orqali do‘stingizga o‘yin sovg‘a qilishingiz mumkin.
            </p>
            <Link
              to="/games"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#A3E635] hover:bg-[#84CC16] text-[#0B0D12] font-bold text-xs sm:text-sm transition-all"
            >
              <span>Katalogga o‘tish</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {gifts.map((gift) => {
              const isHighlighted = recentOrderId && gift.orderId === recentOrderId;
              const isActive = gift.status === 'active';
              const isCopied = copiedCode === gift.code;

              return (
                <div
                  key={gift.code}
                  className={`rounded-2xl bg-[#141821] border p-4 sm:p-5 transition-all ${
                    isHighlighted
                      ? 'border-pink-400/70 shadow-lg shadow-pink-500/10'
                      : 'border-[#2A3245]'
                  }`}
                >
                  {isHighlighted && (
                    <div className="mb-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-pink-500/20 text-pink-300 border border-pink-500/30 text-[11px] font-bold">
                      <Sparkles className="w-3 h-3" />
                      <span>Yangi tayyor sovg‘a — do‘stingizga yuboring!</span>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-4">
                    <Link
                      to={`/games/${gift.gameSlug}`}
                      className="w-full sm:w-32 h-28 sm:h-24 rounded-xl overflow-hidden bg-[#0B0D12] shrink-0 block"
                    >
                      <img
                        src={gift.gameCardImage || gift.gameCover}
                        alt={gift.gameTitle}
                        className="w-full h-full object-cover"
                      />
                    </Link>

                    <div className="flex-1 min-w-0 space-y-2.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            to={`/games/${gift.gameSlug}`}
                            className="text-base sm:text-lg font-extrabold text-white hover:text-[#A3E635] transition-colors truncate block"
                          >
                            {gift.gameTitle}
                          </Link>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-gray-400 mt-0.5">
                            <span className="font-mono text-gray-300">{gift.code}</span>
                            <span>•</span>
                            <span>{gift.edition === 'dubbing' ? 'Dublyaj + Subtitr' : 'Subtitr'}</span>
                            {gift.recipientName && (
                              <>
                                <span>•</span>
                                <span className="text-pink-300">Kimga: {gift.recipientName}</span>
                              </>
                            )}
                          </div>
                        </div>

                        {isActive ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[11px] font-bold shrink-0">
                            <Clock className="w-3 h-3" />
                            <span>Qabul qilinishini kutmoqda</span>
                          </span>
                        ) : gift.status === 'claimed' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold shrink-0">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Qabul qilingan</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 text-[11px] font-bold shrink-0">
                            Bekor qilingan
                          </span>
                        )}
                      </div>

                      {gift.message && (
                        <p className="text-xs text-gray-300 bg-[#0B0D12] border border-[#2A3245] rounded-xl px-3 py-2 italic">
                          “{gift.message}”
                        </p>
                      )}

                      {isActive ? (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            onClick={() => handleCopy(gift.code)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#A3E635] hover:bg-[#84CC16] text-[#0B0D12] text-xs font-extrabold transition-all cursor-pointer"
                          >
                            {isCopied ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>Havola nusxalandi!</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>Havolani nusxalash</span>
                              </>
                            )}
                          </button>

                          <a
                            href={getTelegramShareUrl(gift)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#229ED9]/20 hover:bg-[#229ED9]/30 text-sky-300 border border-[#229ED9]/40 text-xs font-bold transition-all"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Telegramda yuborish</span>
                          </a>

                          <Link
                            to={`/gift/${gift.code}`}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#1A1F2A] hover:bg-[#232A38] text-gray-300 border border-[#2A3245] text-xs font-semibold transition-all"
                          >
                            <span>Ko‘rish</span>
                          </Link>
                        </div>
                      ) : gift.status === 'claimed' ? (
                        <div className="text-xs text-gray-400 pt-1">
                          Qabul qildi: <strong className="text-gray-200">{gift.claimedByName || gift.claimedByEmail}</strong>
                          {gift.claimedAt && (
                            <span> • {new Date(gift.claimedAt).toLocaleDateString('uz-UZ')}</span>
                          )}
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Gift,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Play,
  Sparkles,
  ArrowRight,
  Quote,
  Copy,
  Check,
} from 'lucide-react';
import { SEO } from '../components/common/SEO';
import { useAuth } from '../context/AuthContext';
import {
  fetchGiftByCode,
  claimGiftByCode,
  type PublicGiftInfo,
} from '../services/paymentService';

export const GiftClaimPage: React.FC = () => {
  const { code = '' } = useParams<{ code: string }>();
  const { user, signInWithGoogle } = useAuth();

  const [gift, setGift] = useState<PublicGiftInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [claimSuccessMsg, setClaimSuccessMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!code) {
      setError('Sovg‘a kodi ko‘rsatilmagan.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    fetchGiftByCode(code)
      .then((data) => setGift(data))
      .catch((err: any) => {
        setError(err?.message || 'Sovg‘a kodi topilmadi yoki yaroqsiz.');
      })
      .finally(() => setLoading(false));
  }, [code, user?.uid]);

  const handleClaim = async () => {
    if (!gift) return;
    if (!user) {
      try {
        await signInWithGoogle();
      } catch {
        return;
      }
      return;
    }

    setClaiming(true);
    setClaimError(null);
    try {
      const res = await claimGiftByCode(gift.code);
      setGift(res.gift);
      setClaimSuccessMsg(res.message);
      // Prompt AuthContext to refresh user's licenses immediately
      window.dispatchEvent(new Event('focus'));
    } catch (err: any) {
      setClaimError(err?.message || 'Sovg‘ani qabul qilishda xatolik yuz berdi.');
    } finally {
      setClaiming(false);
    }
  };

  const handleCopyLink = () => {
    if (!gift) return;
    const shareUrl = `${window.location.origin}/gift/${gift.code}`;
    navigator.clipboard?.writeText(shareUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  return (
    <div className="min-h-screen bg-[#0B0D12] pt-24 pb-20 px-4 relative overflow-hidden">
      <SEO
        title={gift ? `Sovg‘a: ${gift.gameTitle} — SubGame` : 'O‘yin sovg‘asi — SubGame'}
        description="SubGame platformasida do‘stingiz yuborgan o‘zbekcha subtitr yoki dublyaj litsenziyasini qabul qilib oling."
      />

      {/* Ambient glow */}
      <div className="absolute top-24 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-pink-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-24 left-1/2 -translate-x-1/2 w-[500px] h-[250px] bg-[#A3E635]/5 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-lg mx-auto relative z-10">
        {loading ? (
          <div className="rounded-3xl bg-[#141821] border border-[#2A3245] p-12 flex flex-col items-center justify-center gap-4 text-center">
            <Loader2 className="w-9 h-9 text-pink-400 animate-spin" />
            <p className="text-sm text-gray-400">Sovg‘a ma’lumotlari tekshirilmoqda...</p>
          </div>
        ) : error || !gift ? (
          <div className="rounded-3xl bg-[#141821] border border-[#2A3245] p-8 sm:p-10 text-center space-y-5">
            <div className="w-16 h-16 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h1 className="text-xl sm:text-2xl font-black text-white">Sovg‘a topilmadi</h1>
              <p className="text-sm text-gray-400 leading-relaxed">
                {error || 'Ushbu havola noto‘g‘ri yoki eskirgan bo‘lishi mumkin.'}
              </p>
            </div>
            <Link
              to="/games"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#A3E635] hover:bg-[#84CC16] text-[#0B0D12] font-bold text-sm transition-all"
            >
              <span>Katalogga o‘tish</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="rounded-3xl bg-[#141821] border border-[#2A3245] overflow-hidden shadow-2xl">
            {/* Game Banner */}
            <div className="relative h-48 sm:h-56 bg-[#0B0D12]">
              <img
                src={gift.gameCardImage || gift.gameCover}
                alt={gift.gameTitle}
                className="w-full h-full object-cover opacity-65"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#141821] via-[#141821]/50 to-transparent" />

              <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-pink-500/20 backdrop-blur-md text-pink-300 border border-pink-500/40 text-xs font-bold">
                  <Gift className="w-3.5 h-3.5" />
                  <span>SubGame Sovg‘asi</span>
                </span>
                <span className="px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-gray-300 border border-white/10 text-[11px] font-mono">
                  {gift.code}
                </span>
              </div>

              <div className="absolute bottom-4 left-5 right-5">
                <span className="text-[11px] uppercase tracking-wider font-bold text-[#A3E635]">
                  {gift.edition === 'dubbing' ? 'O‘zbekcha Dublyaj + Subtitr' : 'O‘zbekcha Subtitr Litsenziyasi'}
                </span>
                <h1 className="text-2xl sm:text-3xl font-black text-white leading-tight mt-0.5">
                  {gift.gameTitle}
                </h1>
              </div>
            </div>

            {/* Content */}
            <div className="p-5 sm:p-7 space-y-5">
              {/* Sender & Recipient Info */}
              <div className="p-4 rounded-2xl bg-[#0B0D12] border border-[#2A3245] space-y-2.5">
                <div className="flex items-center gap-2 text-sm text-gray-200">
                  <Sparkles className="w-4 h-4 text-pink-400 shrink-0" />
                  <span>
                    <strong className="text-white">{gift.senderName || 'Do‘stingiz'}</strong>
                    {gift.recipientName ? (
                      <>
                        {' '}
                        <strong className="text-pink-300">{gift.recipientName}</strong> uchun sovg‘a yubordi!
                      </>
                    ) : (
                      ' sizga ushbu o‘yinni sovg‘a qildi!'
                    )}
                  </span>
                </div>

                {gift.message && (
                  <div className="p-3 rounded-xl bg-[#141821] border border-pink-500/20 flex items-start gap-2.5">
                    <Quote className="w-4 h-4 text-pink-400 shrink-0 mt-0.5" />
                    <p className="text-xs sm:text-sm text-gray-300 italic leading-relaxed">
                      {gift.message}
                    </p>
                  </div>
                )}
              </div>

              {/* Claimed Success Banner */}
              {claimSuccessMsg && (
                <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  <div className="text-xs sm:text-sm text-emerald-200 leading-relaxed">
                    <strong className="block text-emerald-300 mb-0.5">Tabriklaymiz!</strong>
                    {claimSuccessMsg}
                  </div>
                </div>
              )}

              {/* Error Banner */}
              {claimError && (
                <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs sm:text-sm leading-relaxed">
                  {claimError}
                </div>
              )}

              {/* Status-based CTA */}
              {gift.status === 'active' ? (
                <div className="space-y-3">
                  {!user ? (
                    <button
                      onClick={signInWithGoogle}
                      className="w-full h-12 flex items-center justify-center gap-2.5 rounded-2xl bg-white hover:bg-gray-100 text-[#0B0D12] font-extrabold text-sm transition-all cursor-pointer shadow-lg"
                    >
                      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                      </svg>
                      <span>Google orqali kirish va sovg‘ani olish</span>
                    </button>
                  ) : (
                    <button
                      onClick={handleClaim}
                      disabled={claiming}
                      className="w-full h-12 flex items-center justify-center gap-2 rounded-2xl bg-[#A3E635] hover:bg-[#84CC16] text-[#0B0D12] font-extrabold text-sm sm:text-base transition-all shadow-accent-glow cursor-pointer disabled:opacity-60"
                    >
                      {claiming ? (
                        <>
                          <Loader2 className="w-5 h-5 animate-spin" />
                          <span>Faollashtirilmoqda...</span>
                        </>
                      ) : (
                        <>
                          <Gift className="w-5 h-5" />
                          <span>Sovg‘ani qabul qilish</span>
                        </>
                      )}
                    </button>
                  )}

                  {gift.isSender && (
                    <button
                      onClick={handleCopyLink}
                      className="w-full h-11 flex items-center justify-center gap-2 rounded-2xl bg-[#1A1F2A] hover:bg-[#232A38] text-gray-200 border border-[#2A3245] text-xs sm:text-sm font-bold transition-all cursor-pointer"
                    >
                      {copied ? (
                        <>
                          <Check className="w-4 h-4 text-[#A3E635]" />
                          <span className="text-[#A3E635]">Havola nusxalandi!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          <span>Sovg‘a havolasini nusxalash</span>
                        </>
                      )}
                    </button>
                  )}

                  <p className="text-[11px] text-gray-400 text-center leading-relaxed">
                    Sovg‘ani qabul qilganingizdan so‘ng litsenziya darhol Google hisobingizga biriktiriladi va SubGame Launcher orqali o‘ynashingiz mumkin.
                  </p>
                </div>
              ) : gift.claimedByMe ? (
                <div className="space-y-2.5">
                  <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-center text-xs sm:text-sm text-emerald-300 font-semibold">
                    Bu sovg‘a sizning hisobingizga muvaffaqiyatli biriktirilgan.
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <Link
                      to="/launcher"
                      className="h-11 flex items-center justify-center gap-2 rounded-xl bg-[#A3E635] hover:bg-[#84CC16] text-[#0B0D12] font-extrabold text-xs sm:text-sm transition-all"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Launcherni ochish</span>
                    </Link>
                    <Link
                      to={`/games/${gift.gameSlug}`}
                      className="h-11 flex items-center justify-center gap-2 rounded-xl bg-[#1A1F2A] hover:bg-[#232A38] text-white border border-[#2A3245] font-bold text-xs sm:text-sm transition-all"
                    >
                      <span>O‘yin sahifasi</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 text-center">
                  <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs sm:text-sm">
                    {gift.status === 'claimed'
                      ? 'Bu sovg‘a allaqachon boshqa foydalanuvchi tomonidan qabul qilingan.'
                      : 'Bu sovg‘a kodi bekor qilingan.'}
                  </div>
                  <Link
                    to={`/games/${gift.gameSlug}`}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1A1F2A] hover:bg-[#232A38] text-white border border-[#2A3245] text-xs sm:text-sm font-bold transition-all"
                  >
                    <span>O‘yin sahifasiga o‘tish</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

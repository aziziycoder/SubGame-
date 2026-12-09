import React, { useState } from 'react';
import { X, Loader2, ExternalLink, Lock, HeartHandshake, Sparkles, Copy, Check } from 'lucide-react';
import { ClickLogo, ClickBadge } from '../common/BrandLogos';
import { SITE_CONFIG } from '../../config/site';
import { createDonationOrder } from '../../services/translationRequestsService';
import { DonationProgress, formatSum } from './DonationProgress';

export interface DonationTarget {
  requestId?: number;
  steamAppId: number;
  title: string;
  imageUrl: string;
  donatedAmount: number;
  donationGoal: number;
  donationPercent: number;
  isFunded: boolean;
}

interface DonationModalProps {
  target: DonationTarget;
  onClose: () => void;
}

const PRESET_AMOUNTS = [5000, 10000, 25000, 50000, 100000];
const MIN_AMOUNT = 1000;
const MAX_AMOUNT = 50_000_000;

export const DonationModal: React.FC<DonationModalProps> = ({ target, onClose }) => {
  const remaining = Math.max(0, target.donationGoal - target.donatedAmount);
  const initialAmount = remaining > 0 && remaining < 10000 ? Math.max(MIN_AMOUNT, remaining) : 10000;

  const [amountInput, setAmountInput] = useState<string>(String(initialAmount));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedTitle, setCopiedTitle] = useState(false);

  const handleCopyTitle = () => {
    navigator.clipboard?.writeText(target.title).then(() => {
      setCopiedTitle(true);
      setTimeout(() => setCopiedTitle(false), 2500);
    });
  };

  const numericAmount = parseInt(amountInput.replace(/[^0-9]/g, ''), 10) || 0;
  const projectedTotal = target.donatedAmount + numericAmount;
  const projectedPercent =
    target.donationGoal > 0 ? Math.min(100, Math.round((projectedTotal * 100) / target.donationGoal)) : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (numericAmount < MIN_AMOUNT || numericAmount > MAX_AMOUNT) {
      setError(`Donat summasi kamida ${MIN_AMOUNT.toLocaleString('ru-RU')} so‘m bo‘lishi kerak.`);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const order = await createDonationOrder({
        ...(target.requestId ? { requestId: target.requestId } : { steamAppId: target.steamAppId }),
        amount: numericAmount,
      });

      const parsed = new URL(order.clickUrl);
      const allowedClickHosts = ['my.click.uz', 'checkout.click.uz'];
      if (parsed.protocol !== 'https:' || !allowedClickHosts.includes(parsed.hostname.toLowerCase())) {
        throw new Error('To‘lov havolasi noto‘g‘ri manzilga yo‘naltirildi.');
      }

      window.location.href = parsed.toString();
    } catch (err: any) {
      setError(err?.message || 'Donat buyurtmasini yaratishda xatolik yuz berdi.');
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="fixed inset-0 cursor-pointer" onClick={onClose} aria-hidden="true" />

      <div className="relative w-full max-w-md bg-[#121620] border-t sm:border border-[#2A3245] rounded-t-[28px] sm:rounded-3xl overflow-hidden shadow-2xl z-10 flex flex-col max-h-[95vh] animate-in slide-in-from-bottom-4 duration-200">
        <div className="sm:hidden w-12 h-1 rounded-full bg-white/20 mx-auto mt-2.5 mb-1 shrink-0" />

        {/* Banner */}
        <div className="relative h-28 sm:h-32 w-full bg-[#0B0D12] overflow-hidden shrink-0">
          <img src={target.imageUrl} alt={target.title} className="w-full h-full object-cover opacity-55" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#121620] via-[#121620]/60 to-transparent" />

          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="absolute top-3 right-3 p-2 rounded-full bg-black/60 hover:bg-black/90 text-gray-300 hover:text-white transition-all cursor-pointer backdrop-blur-sm"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="absolute bottom-3 left-4 right-4 sm:left-5 sm:right-5">
            <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold text-[#A3E635] tracking-wider">
              <HeartHandshake className="w-3 h-3" />
              Tarjima uchun donat
            </span>
            <h3 className="text-base sm:text-lg font-black text-white leading-tight truncate mt-0.5">
              {target.title}
            </h3>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {/* Current progress */}
          <div className="p-3 rounded-2xl bg-[#141821] border border-[#2A3245] space-y-2">
            <DonationProgress
              donatedAmount={target.donatedAmount}
              donationGoal={target.donationGoal}
              donationPercent={target.donationPercent}
              isFunded={target.isFunded}
            />
            {numericAmount >= MIN_AMOUNT && !target.isFunded && target.donationGoal > 0 && (
              <p className="text-[11px] text-gray-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#A3E635] shrink-0" />
                <span>
                  Sizning donatingiz bilan ko‘rsatkich{' '}
                  <strong className="text-[#A3E635]">{projectedPercent}%</strong> ga yetadi
                  {projectedTotal >= target.donationGoal && ' (100% to‘ladi!)'}.
                </span>
              </p>
            )}
          </div>

          {/* Preset amount buttons */}
          <div className="space-y-2">
            <label htmlFor="donation-amount-input" className="block text-xs font-bold text-gray-300">
              Donat summasini tanlang (so‘m)
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {PRESET_AMOUNTS.map((preset) => {
                const active = numericAmount === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAmountInput(String(preset))}
                    className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      active
                        ? 'bg-[#A3E635]/15 text-[#A3E635] border-[#A3E635]/60'
                        : 'bg-[#0B0D12] text-gray-300 border-[#2A3245] hover:border-gray-500'
                    }`}
                  >
                    {preset.toLocaleString('ru-RU')}
                  </button>
                );
              })}
              {remaining >= MIN_AMOUNT && !PRESET_AMOUNTS.includes(remaining) && (
                <button
                  type="button"
                  onClick={() => setAmountInput(String(remaining))}
                  className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all cursor-pointer truncate ${
                    numericAmount === remaining
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/60'
                      : 'bg-[#0B0D12] text-emerald-300 border-emerald-500/30 hover:border-emerald-400'
                  }`}
                >
                  Qolgani ({remaining.toLocaleString('ru-RU')})
                </button>
              )}
            </div>

            <div className="relative">
              <input
                id="donation-amount-input"
                type="number"
                min={MIN_AMOUNT}
                max={MAX_AMOUNT}
                step={1000}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="Boshqa summa kiriting..."
                className="w-full h-11 pl-3.5 pr-14 rounded-xl bg-[#0B0D12] border border-[#2A3245] focus:border-[#A3E635]/60 text-sm font-bold text-white focus:outline-none"
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-gray-400 pointer-events-none">
                so‘m
              </span>
            </div>
          </div>

          {/* Click Info */}
          <div className="p-3 rounded-2xl bg-[#0065FF]/10 border border-[#0065FF]/25 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <ClickBadge size="md" />
              <div className="min-w-0">
                <span className="text-xs font-black text-white block truncate">Click Up / Click Merchant</span>
                <span className="text-[11px] text-sky-300 block truncate">Click ilovasi yoki Uzcard / Humo karta</span>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#A3E635]/15 text-[#A3E635] border border-[#A3E635]/30 text-[10px] font-extrabold shrink-0">
              0% Komissiya
            </span>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
              {error}
            </div>
          )}

          <div className="space-y-2 pt-1">
            <button
              type="submit"
              disabled={loading || numericAmount < MIN_AMOUNT}
              className="w-full h-12 flex items-center justify-center gap-2 px-4 rounded-2xl bg-[#0065FF] hover:bg-[#0052cc] text-white font-extrabold text-sm shadow-xl shadow-blue-600/30 transition-all cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                  <span>Click sahifasiga o‘tilmoqda...</span>
                </>
              ) : (
                <>
                  <ClickLogo variant="icon" className="w-5 h-5 text-white shrink-0" />
                  <span>Click orqali donat qilish ({formatSum(numericAmount)})</span>
                  <ExternalLink className="w-4 h-4 opacity-80 shrink-0" />
                </>
              )}
            </button>

            <p className="text-[11px] text-gray-400 text-center leading-relaxed">
              To‘lov sahifasida <span className="text-white font-semibold">«Оплата картой»</span> orqali Uzcard yoki Humo karta bilan ham to‘lashingiz mumkin.
            </p>
            <div className="flex items-center justify-center gap-1.5 text-[10px] text-gray-500">
              <Lock className="w-3 h-3 text-[#A3E635] shrink-0" />
              <span>256-bit shifrlangan xavfsiz to‘lov • Rasmiy Click.uz orqali</span>
            </div>
          </div>

          {/* Alternative: Taps.uz Donation Option */}
          <div className="pt-2 border-t border-[#2A3245] space-y-2.5">
            <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-2.5">
              <div className="space-y-1">
                <span className="text-xs font-extrabold text-amber-300 flex items-center gap-1.5">
                  <HeartHandshake className="w-4 h-4 shrink-0" />
                  Taps.uz orqali ham donat qilish mumkin
                </span>
                <p className="text-[11px] text-gray-300 leading-relaxed">
                  Agar Taps.uz orqali pul tashlasangiz, to‘lov izohida (xabarda) albatta{' '}
                  <strong className="text-white">«{target.title}»</strong> deb qaysi o‘yin uchunligini yozib qoldiring — admin tekshirib hisobga qo‘shadi.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyTitle}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0B0D12] hover:bg-[#1A1F2A] text-gray-200 border border-[#2A3245] text-[11px] font-bold transition-colors cursor-pointer"
                >
                  {copiedTitle ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#A3E635]" />
                      <span className="text-[#A3E635]">O‘yin nomi nusxalandi!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>O‘yin nomini nusxalash</span>
                    </>
                  )}
                </button>

                <a
                  href={SITE_CONFIG.donationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0B0D12] text-xs font-extrabold transition-colors"
                >
                  <span>Taps.uz orqali o‘tish</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

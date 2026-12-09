import React, { useState, useRef, useEffect } from 'react';
import { Info, CheckCircle2 } from 'lucide-react';

interface DonationProgressProps {
  donatedAmount: number;
  donationGoal: number;
  donationPercent: number;
  isFunded: boolean;
}

export const formatSum = (amount: number): string => `${Math.max(0, amount).toLocaleString('ru-RU')} so‘m`;

export const DonationProgress: React.FC<DonationProgressProps> = ({
  donatedAmount,
  donationGoal,
  donationPercent,
  isFunded,
}) => {
  const [tipOpen, setTipOpen] = useState(false);
  const tipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!tipOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (tipRef.current && !tipRef.current.contains(e.target as Node)) {
        setTipOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [tipOpen]);

  if (!donationGoal || donationGoal <= 0) return null;

  const pct = Math.min(100, Math.max(0, donationPercent));

  return (
    <div className="w-full space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-gray-400 truncate">
            Donat:{' '}
            <strong className={isFunded ? 'text-[#A3E635]' : 'text-gray-200'}>
              {donatedAmount.toLocaleString('ru-RU')}
            </strong>{' '}
            <span className="text-gray-500">/ {donationGoal.toLocaleString('ru-RU')} so‘m</span>
          </span>

          {/* Info icon with hover + tap tooltip */}
          <div
            ref={tipRef}
            className="relative inline-flex items-center shrink-0"
            onMouseEnter={() => setTipOpen(true)}
            onMouseLeave={() => setTipOpen(false)}
          >
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setTipOpen((v) => !v);
              }}
              aria-label="Donat tizimi qanday ishlaydi?"
              aria-expanded={tipOpen}
              className="w-4 h-4 rounded-full bg-[#1E2533] hover:bg-[#A3E635]/20 text-gray-400 hover:text-[#A3E635] border border-[#2A3245] hover:border-[#A3E635]/40 inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <Info className="w-2.5 h-2.5" />
            </button>

            {tipOpen && (
              <div
                role="tooltip"
                className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 sm:w-72 p-3 rounded-xl bg-[#0B0D12] border border-[#A3E635]/40 shadow-2xl shadow-black/90 text-[11px] text-gray-200 leading-relaxed z-30 pointer-events-none"
              >
                <p className="font-bold text-[#A3E635] mb-1">Navbatdan tashqari tarjima</p>
                <p className="text-gray-300">
                  Agar o‘yin uchun belgilangan donat summasi <strong>100%</strong> ga yetsa, bu o‘yin ovozlar sonidan qat’i nazar <strong>navbatdan tashqari</strong> o‘zbek tiliga tarjima qilinadi!
                </p>
                <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-px border-4 border-transparent border-t-[#A3E635]/40" />
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0 font-mono font-bold">
          {isFunded ? (
            <span className="inline-flex items-center gap-1 text-[#A3E635]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>100% • Navbatdan tashqari</span>
            </span>
          ) : (
            <span className="text-amber-300 tabular-nums">{pct}%</span>
          )}
        </div>
      </div>

      {/* 100% progress bar */}
      <div
        className="w-full h-2 rounded-full bg-[#0B0D12] border border-[#2A3245] overflow-hidden"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            isFunded
              ? 'bg-gradient-to-r from-[#A3E635] to-emerald-400 shadow-[0_0_10px_rgba(163,230,53,0.45)]'
              : 'bg-gradient-to-r from-amber-400 to-[#A3E635]'
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};

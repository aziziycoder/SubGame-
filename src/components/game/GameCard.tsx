import React from 'react';
import { Link } from 'react-router-dom';
import type { Game } from '../../types/game';
import { SubtitleStatusBadge } from '../common/Badge';
import { useFavorites } from '../../context/FavoritesContext';
import { Heart, Monitor, ArrowRight, ShieldCheck, Tag, Sparkles, Users, Mic, FileText } from 'lucide-react';
import { getGamePriceInfo, getDubbingPriceInfo } from '../../services/paymentService';

interface GameCardProps {
  game: Game;
  priority?: boolean;
  claimCount?: number;
}

export const GameCard: React.FC<GameCardProps> = ({ game, priority = false, claimCount }) => {
  const { isFavorite, toggleFavorite } = useFavorites();
  const favorited = isFavorite(game.id);
  const priceInfo = getGamePriceInfo(game);
  const dubPriceInfo = game.hasDubbing ? getDubbingPriceInfo(game) : null;
  const isFeaturedDub =
    /resident\s*evil\s*2/i.test(game.title || '') ||
    /resident-evil-2/i.test(game.slug || '');

  const handleFavoriteClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleFavorite(game.id);
  };

  return (
    <div
      className={`group relative rounded-2xl transition-all duration-300 flex flex-col overflow-hidden ${
        isFeaturedDub
          ? 'bg-gradient-to-b from-[#23141B] via-[#1B1824] to-[#1A1F2A] border-2 border-rose-500/70 hover:border-rose-400 shadow-[0_0_28px_rgba(244,63,94,0.22)] hover:shadow-[0_0_38px_rgba(244,63,94,0.36)]'
          : 'bg-[#1A1F2A] border border-[#2A3245] hover:border-[#A3E635]/60 hover:shadow-card-glow'
      }`}
    >
      {/* Top Header Bar: Status Badge & Dublyaj badge + Favorite button */}
      <div
        className={`flex items-center justify-between px-3.5 py-2.5 border-b ${
          isFeaturedDub
            ? 'bg-gradient-to-r from-[#2A111A] via-[#1F121A] to-[#18131E] border-rose-500/35'
            : 'bg-[#141821] border-[#2A3245]'
        }`}
      >
        <div className="flex items-center gap-1.5 flex-wrap">
          {(!game.hasDubbing || game.subtitleStatus !== 'Tayyor') && (
            <SubtitleStatusBadge status={game.subtitleStatus} size="sm" />
          )}
          {isFeaturedDub && (
            <span
              className="inline-flex items-center gap-1 text-[11px] font-extrabold text-rose-200 bg-rose-500/25 border border-rose-500/50 px-2.5 py-0.5 rounded-full"
              title="Haqiqiy aktyorlar ovozi bilan o‘zbek tilida dublyaj qilinmoqda"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse" />
              <Mic className="w-3 h-3 text-rose-300" />
              <span>Jonli dublyajda</span>
            </span>
          )}
          {game.hasDubbing && !isFeaturedDub && (
            <span
              className="inline-flex items-center gap-1 text-[11px] font-bold text-violet-300 bg-violet-500/15 border border-violet-500/35 px-2 py-0.5 rounded-full"
              title="O‘zbekcha dublyaj"
            >
              <Mic className="w-3 h-3 text-violet-400" />
              <span>Dublyaj</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {typeof claimCount === 'number' && claimCount > 0 && (
            <span
              className="inline-flex items-center gap-1 text-[11px] font-bold text-cyan-300 bg-cyan-500/15 border border-cyan-500/35 px-2 py-0.5 rounded-full shadow-sm"
              title={`${claimCount} nafar o‘yinchi subtitrni olgan`}
            >
              <Users className="w-3 h-3 text-cyan-400" />
              <span>{claimCount}</span>
            </span>
          )}

          <button
            onClick={handleFavoriteClick}
            aria-label={favorited ? 'Sevimlilardan o‘chirish' : 'Sevimlilarga qo‘shish'}
            className={`p-1.5 rounded-lg transition-all ${
              favorited
                ? 'bg-rose-500/20 text-rose-500 border border-rose-500/40'
                : 'text-gray-400 hover:text-white bg-[#0B0D12] hover:bg-white/10 border border-[#2A3245]'
            }`}
          >
            <Heart className={`w-4 h-4 ${favorited ? 'fill-rose-500' : ''}`} />
          </button>
        </div>
      </div>

      {/* Media / Poster: Exact Steam Header 460:215 ratio, 100% Uncropped */}
      <Link
        to={`/games/${game.slug}`}
        className="relative block w-full bg-[#0B0D12] overflow-hidden"
        style={{ aspectRatio: '460 / 215' }}
      >
        <img
          src={game.cardImage || game.cover}
          alt={game.title}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          className="w-full h-full object-contain transition-transform duration-500 ease-out group-hover:scale-105"
        />
      </Link>

      {/* Content */}
      <div className="p-5 flex-1 flex flex-col justify-between">
        <div>
          {/* Release year and Developer */}
          <div className="flex items-center justify-between text-xs text-[#9CA3AF] mb-1.5">
            <span className="font-medium text-gray-300">{game.developer}</span>
            <span className="font-mono bg-[#141821] px-2 py-0.5 rounded border border-[#2A3245]">
              {game.releaseYear}
            </span>
          </div>

          {/* Title */}
          <Link to={`/games/${game.slug}`}>
            <h3 className="text-lg font-bold text-[#F5F7FA] group-hover:text-[#A3E635] transition-colors line-clamp-1">
              {game.title}
            </h3>
          </Link>

          {/* Short description */}
          <p className="text-xs sm:text-sm text-[#9CA3AF] mt-2 line-clamp-2 leading-relaxed">
            {game.shortDescription}
          </p>

          {/* Genres */}
          <div className="flex flex-wrap gap-1.5 mt-3">
            {(Array.isArray(game.genres) ? game.genres : []).slice(0, 3).map((genre) => (
              <span
                key={genre}
                className="text-[11px] px-2 py-0.5 rounded bg-[#141821] text-gray-300 border border-[#2A3245]"
              >
                {genre}
              </span>
            ))}
          </div>
        </div>

        {/* Footer info: Platforms, Price status, Batafsil button */}
        <div className="pt-4 mt-4 border-t border-[#2A3245]/60 flex items-center justify-between gap-2">
          <div className="flex flex-col min-w-0 pr-2">
            <span className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">
              {game.hasDubbing ? 'Subtitr + Dublyaj:' : 'Subtitr narxi:'}
            </span>
            <div className="mt-1 flex items-center">
              {game.hasDubbing && dubPriceInfo ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-black text-violet-300 bg-violet-500/20 border border-violet-500/40 shadow-sm">
                  <FileText className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                  <span className="text-violet-300/80 font-bold">+</span>
                  <Mic className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                  <span className="truncate text-violet-300">
                    {dubPriceInfo.isPaid ? dubPriceInfo.text : priceInfo.text}
                  </span>
                </span>
              ) : priceInfo.isPaid ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-black text-sky-300 bg-sky-500/15 border border-sky-500/35 shadow-sm">
                  <Tag className="w-3 h-3 text-sky-400 shrink-0" />
                  <span className="truncate">{priceInfo.text}</span>
                </span>
              ) : priceInfo.isFree ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-black text-[#A3E635] bg-[#A3E635]/15 border border-[#A3E635]/35 shadow-sm">
                  <ShieldCheck className="w-3 h-3 text-[#A3E635] shrink-0" />
                  <span>Bepul</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold text-amber-400 bg-amber-500/15 border border-amber-500/35">
                  <Sparkles className="w-3 h-3 text-amber-400 shrink-0" />
                  <span>Tez kunda</span>
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center text-xs text-gray-400 bg-[#141821] px-2 py-1 rounded border border-[#2A3245]">
              <Monitor className="w-3.5 h-3.5 mr-1 text-[#A3E635]" />
              <span>PC</span>
            </div>

            <Link
              to={`/games/${game.slug}`}
              className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#A3E635] text-[#0B0D12] hover:bg-[#84CC16] transition-colors"
            >
              <span>Batafsil</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  RefreshCw,
  Edit2,
  Trash2,
  ExternalLink,
  Gamepad2,
  CheckCircle2,
  Clock,
  Sparkles,
  Search,
  X,
  Save,
  AlertCircle,
  FileCode,
  HardDrive,
  ArrowLeft,
  Layers,
  Users,
  UploadCloud,
  FileCheck,
  ShoppingCart,
  Monitor,
  Cpu,
  KeyRound,
  LayoutDashboard,
  Vote,
  ArrowUp,
  ArrowDown
} from 'lucide-react';
import { uploadAdminFile } from '../services/apiClient';
import {
  getAdminGames,
  createGame,
  updateGame,
  deleteGame,
  syncInitialGames,
  normalizeGameData
} from '../services/gamesService';
import type { Game, SubtitleStatus, OfficialStoreLink, SubtitleVariant } from '../types/game';
import { useAuth } from '../context/AuthContext';
import { SliderManager } from '../components/admin/SliderManager';
import { UserManager } from '../components/admin/UserManager';
import { LicenseStatsManager } from '../components/admin/LicenseStatsManager';
import { DashboardOverview } from '../components/admin/DashboardOverview';
import { TranslationRequestManager } from '../components/admin/TranslationRequestManager';
import { SteamLogo, EpicGamesLogo } from '../components/common/BrandLogos';

function toDirectDownloadUrl(raw: string): string {
  const val = raw.trim();
  const gDriveMatch = val.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (gDriveMatch && gDriveMatch[1]) {
    return `https://drive.google.com/uc?export=download&id=${gDriveMatch[1]}`;
  }
  const gDriveIdMatch = val.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (gDriveIdMatch && gDriveIdMatch[1] && val.includes('drive.google.com')) {
    return `https://drive.google.com/uc?export=download&id=${gDriveIdMatch[1]}`;
  }
  return val;
}

/**
 * Launcher target: folder + file list. Long lists (e.g. CoD MWR: 28 .ff files) collapse to the
 * first files plus a "+N ta fayl" toggle so they never stretch the table.
 */
const LauncherTargetFiles: React.FC<{ dir?: string; files?: string; preview?: number }> = ({
  dir,
  files,
  preview = 2,
}) => {
  const [expanded, setExpanded] = useState(false);
  const list = (files || 'tt01.pc')
    .split(/[,;|]/)
    .map((s) => s.trim())
    .filter(Boolean);
  const hidden = list.length - preview;
  const shown = expanded || hidden <= 0 ? list : list.slice(0, preview);

  return (
    <div className="min-w-0 font-mono text-[11px]">
      <div className="flex items-center gap-1.5 text-amber-400">
        <HardDrive className="w-3.5 h-3.5 text-gray-500 shrink-0" />
        <span className="truncate">{dir || 'TRTEXT'}</span>
        <span className="text-gray-500">/</span>
        {list.length > 1 && <span className="text-[10px] text-gray-500 whitespace-nowrap">{list.length} ta fayl</span>}
      </div>
      <div className="mt-1.5 flex flex-wrap gap-1" title={list.join('\n')}>
        {shown.map((f) => (
          <span
            key={f}
            className="px-1.5 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-semibold break-all"
          >
            {f}
          </span>
        ))}
        {hidden > 0 && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="px-1.5 py-0.5 rounded-md bg-[#0B0D12] border border-[#2A3245] text-gray-400 hover:text-white hover:border-gray-500 transition-colors cursor-pointer whitespace-nowrap"
          >
            {expanded ? 'Yig‘ish' : `+${hidden} ta fayl`}
          </button>
        )}
      </div>
    </div>
  );
};

export const AdminPage: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'dashboard' | 'games' | 'sliders' | 'users' | 'licenses' | 'requests'>('dashboard');
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('Barchasi');

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // File Upload State
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [uploadingVariantIdx, setUploadingVariantIdx] = useState<number | null>(null);
  const [variantUploadError, setVariantUploadError] = useState<string | null>(null);
  const [variantSizeRulesText, setVariantSizeRulesText] = useState<Record<number, string>>({});

  const handleVariantFileUpload = async (idx: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const gameSlug = (formData.slug?.trim().toLowerCase() || 'general').replace(/[^a-z0-9-]+/g, '-');
    setUploadingVariantIdx(idx);
    setVariantUploadError(null);

    try {
      const uploaded = await uploadAdminFile(file, gameSlug, () => {});
      const formattedSize =
        file.size >= 1048576
          ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
          : `${(file.size / 1024).toFixed(1)} KB`;

      setFormData((prev) => {
        const next = [...(prev.variants || [])];
        if (!next[idx]) return prev;
        next[idx] = {
          ...next[idx],
          targetFileName: next[idx].targetFileName || file.name,
          subtitleSize: formattedSize,
          subtitleDownloadUrl: uploaded.url,
        };
        return { ...prev, variants: next };
      });
    } catch (err: any) {
      setVariantUploadError(err.message || 'Yuklashda xatolik');
    } finally {
      setUploadingVariantIdx(null);
    }
  };

  const handleSubtitleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const gameSlug = (formData.slug?.trim().toLowerCase() || 'general').replace(/[^a-z0-9-]+/g, '-');
    setUploadingFile(true);
    setUploadProgress(0);
    setUploadError(null);

    try {
      const uploaded = await uploadAdminFile(file, gameSlug, setUploadProgress);
      const formattedSize =
        file.size >= 1048576
          ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
          : `${(file.size / 1024).toFixed(1)} KB`;

      setFormData((prev) => ({
        ...prev,
        targetFileName: prev.targetFileName || file.name,
        subtitleSize: formattedSize,
        subtitleDownloadUrl: uploaded.url,
      }));
      setUploadedFileName(file.name);
      setUploadingFile(false);
      setUploadProgress(100);
    } catch (err: any) {
      setUploadError(err.message || 'Yuklashda xatolik');
      setUploadingFile(false);
    }
  };

  // Form State
  const initialFormState: Partial<Game> = {
    title: '',
    slug: '',
    cover: '',
    cardImage: '',
    heroImage: '',
    gameplayVideoUrl: '',
    torrentUrl: '',
    screenshots: [],
    shortDescription: '',
    fullDescription: '',
    releaseYear: new Date().getFullYear(),
    developer: '',
    publisher: '',
    genres: ['Sarguzasht', 'Action'],
    platforms: ['PC'],
    price: 'Tekin',
    priceNote: 'O‘yin va o‘zbekcha subtitr SubGame platformasida bepul taqdim etiladi.',
    subtitleStatus: 'Tayyor',
    subtitleLanguage: 'O‘zbekcha (Lotin)',
    subtitleVersion: 'v1.0.0',
    subtitleLastUpdated: new Date().toISOString().split('T')[0],
    subtitleCompatibility: 'Steam va Epic Games nashrlari',
    subtitleFormat: 'SubGame Launcher himoyalangan lokalizatsiyasi',
    subtitleSize: '1.5 MB',
    subtitleDownloadUrl: '/launcher',
    subtitlePrice: 'Bepul',
    subtitleTranslationType: 'To‘liq adabiy o‘zbekcha tarjima',
    hasDubbing: false,
    dubbingType: 'AI Dublyaj',
    dubbingPrice: 'Bepul',
    dubbingSize: '',
    dubbingVersion: 'v1.0.0',
    dubbingDownloadUrl: '',
    isFeatured: true,
    tags: ['O‘zbekcha subtitr'],
    // Launcher fields
    defaultExeName: '',
    targetFileName: 'tt01.pc',
    targetRelativeDir: 'TRTEXT',
    keyPrefix: 'SUB-GAME',
    variants: [],
    minimumRequirements: {
      os: '',
      processor: '',
      memory: '',
      graphics: '',
      directX: '',
      storage: ''
    },
    recommendedRequirements: {
      os: '',
      processor: '',
      memory: '',
      graphics: '',
      directX: '',
      storage: ''
    }
  };

  const [formData, setFormData] = useState<Partial<Game>>(initialFormState);
  const [genresInput, setGenresInput] = useState('Sarguzasht, Action');
  const [screenshotsInput, setScreenshotsInput] = useState('');
  const [steamUrl, setSteamUrl] = useState('');
  const [epicGamesUrl, setEpicGamesUrl] = useState('');
  const [gogUrl, setGogUrl] = useState('');

  // JSON Import States
  const [isJsonModalOpen, setIsJsonModalOpen] = useState(false);
  const [jsonInput, setJsonInput] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [parsedGamesPreview, setParsedGamesPreview] = useState<Game[]>([]);
  const [jsonSubmitting, setJsonSubmitting] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  const normalizeGameFromJson = (raw: any): Game => {
    if (!raw || typeof raw !== 'object') {
      throw new Error('JSON formati noto‘g‘ri (obyekt kutilmoqda)');
    }
    if (!raw.title) {
      throw new Error('O‘yin nomi ("title") ko‘rsatilishi shart!');
    }

    const rawSlug = raw.slug || raw.id || raw.title;
    const cleanSlug = String(rawSlug).toLowerCase().trim().replace(/[^a-z0-9-]+/g, '-');
    const cleanId = raw.id || cleanSlug;

    // Genres
    let genres: string[] = ['Sarguzasht'];
    if (Array.isArray(raw.genres)) {
      genres = raw.genres.map(String).filter(Boolean);
    } else if (typeof raw.genres === 'string') {
      genres = raw.genres.split(',').map((g: string) => g.trim()).filter(Boolean);
    }

    // Screenshots
    let screenshots: string[] = [];
    if (Array.isArray(raw.screenshots)) {
      screenshots = raw.screenshots.map(String).filter(Boolean);
    } else if (typeof raw.screenshots === 'string') {
      screenshots = raw.screenshots.split('\n').map((s: string) => s.trim()).filter(Boolean);
    }

    // Official store links
    const officialStoreLinks: OfficialStoreLink[] = [];
    if (Array.isArray(raw.officialStoreLinks)) {
      for (const link of raw.officialStoreLinks) {
        if (link && link.name && link.url) {
          officialStoreLinks.push({
            name: link.name,
            url: link.url,
            priceNote: link.priceNote || `${link.name} rasmiy sahifasi`
          });
        }
      }
    }
    if (raw.steamUrl && !officialStoreLinks.some((l) => l.name === 'Steam')) {
      officialStoreLinks.push({ name: 'Steam', url: raw.steamUrl, priceNote: 'Steam rasmiy sahifasi' });
    }
    if (raw.epicGamesUrl && !officialStoreLinks.some((l) => l.name === 'Epic Games')) {
      officialStoreLinks.push({ name: 'Epic Games', url: raw.epicGamesUrl, priceNote: 'Epic Games rasmiy sahifasi' });
    }
    if (raw.gogUrl && !officialStoreLinks.some((l) => l.name === 'GOG')) {
      officialStoreLinks.push({ name: 'GOG', url: raw.gogUrl, priceNote: 'GOG rasmiy sahifasi' });
    }

    const minReq = {
      os: raw.minimumRequirements?.os || '',
      processor: raw.minimumRequirements?.processor || '',
      memory: raw.minimumRequirements?.memory || '',
      graphics: raw.minimumRequirements?.graphics || '',
      directX: raw.minimumRequirements?.directX || '',
      storage: raw.minimumRequirements?.storage || ''
    };
    const recReq = {
      os: raw.recommendedRequirements?.os || '',
      processor: raw.recommendedRequirements?.processor || '',
      memory: raw.recommendedRequirements?.memory || '',
      graphics: raw.recommendedRequirements?.graphics || '',
      directX: raw.recommendedRequirements?.directX || '',
      storage: raw.recommendedRequirements?.storage || ''
    };

    return {
      id: cleanId,
      slug: cleanSlug,
      title: String(raw.title).trim(),
      cover: raw.cover || '',
      cardImage: raw.cardImage || raw.cover || '',
      heroImage: raw.heroImage || raw.cardImage || raw.cover || '',
      gameplayVideoUrl: raw.gameplayVideoUrl || '',
      torrentUrl: raw.torrentUrl || '',
      screenshots,
      shortDescription: raw.shortDescription || '',
      fullDescription: raw.fullDescription || raw.shortDescription || '',
      releaseYear: Number(raw.releaseYear) || new Date().getFullYear(),
      developer: raw.developer || '',
      publisher: raw.publisher || '',
      genres: genres.length > 0 ? genres : ['Sarguzasht'],
      platforms: Array.isArray(raw.platforms) && raw.platforms.length > 0 ? raw.platforms : ['PC'],
      officialStoreLinks,
      price: raw.price || 'Tekin',
      priceNote: raw.priceNote || 'O‘yin va o‘zbekcha subtitr SubGame platformasida bepul taqdim etiladi.',
      subtitleStatus: raw.subtitleStatus || 'Tayyor',
      subtitleLanguage: raw.subtitleLanguage || 'O‘zbekcha (Lotin)',
      subtitleVersion: raw.subtitleVersion || 'v1.0.0',
      subtitleLastUpdated: raw.subtitleLastUpdated || new Date().toISOString().split('T')[0],
      subtitleCompatibility: raw.subtitleCompatibility || 'Barcha PC versiyalari',
      subtitleFormat: raw.subtitleFormat || 'SubGame Launcher himoyalangan lokalizatsiyasi',
      subtitleSize: raw.subtitleSize || '',
      subtitlePrice: raw.subtitlePrice || 'Bepul',
      subtitleTranslationType: raw.subtitleTranslationType || 'To‘liq matnli mahalliylashtirish',
      hasDubbing: Boolean(raw.hasDubbing),
      dubbingType: raw.dubbingType || 'AI Dublyaj',
      dubbingPrice: raw.dubbingPrice || 'Bepul',
      dubbingSize: raw.dubbingSize || '',
      dubbingVersion: raw.dubbingVersion || 'v1.0.0',
      dubbingDownloadUrl: raw.dubbingDownloadUrl || '',
      defaultExeName: raw.defaultExeName || '',
      targetFileName: raw.targetFileName || '',
      targetRelativeDir: raw.targetRelativeDir || '',
      keyPrefix: raw.keyPrefix || '',
      variants: Array.isArray(raw.variants) ? raw.variants : [],
      isFeatured: Boolean(raw.isFeatured),
      tags: Array.isArray(raw.tags) ? raw.tags : genres,
      installationGuide: Array.isArray(raw.installationGuide) && raw.installationGuide.length > 0 ? raw.installationGuide : [
        {
          step: 1,
          title: 'SubGame Launcherni oching',
          description: 'SubGame Launcher ilovasini administrator sifatida ishga tushiring (Run as administrator).'
        },
        {
          step: 2,
          title: 'O‘yin ijro faylini (.exe) tanlang',
          description: `O‘rnatilgan papkadagi ${raw.defaultExeName || 'o‘yin fayli'}ni ko‘rsating.`
        },
        {
          step: 3,
          title: 'O‘yinni boshlash',
          description: 'O‘yinni boshlash tugmasini bosing. Subtitrlar avtomatik ulanadi.'
        }
      ],
      minimumRequirements: minReq,
      recommendedRequirements: recReq
    };
  };

  const applyGameToForm = (game: Game) => {
    setFormData(game);
    const sizeTextMap: Record<number, string> = {};
    (game.variants || []).forEach((v, idx) => {
      if (v.detectFileSizes && Object.keys(v.detectFileSizes).length > 0) {
        sizeTextMap[idx] = JSON.stringify(v.detectFileSizes);
      }
    });
    setVariantSizeRulesText(sizeTextMap);
    setVariantUploadError(null);
    setGenresInput(game.genres ? game.genres.join(', ') : 'Sarguzasht');
    setScreenshotsInput(game.screenshots ? game.screenshots.join('\n') : '');
    const steam = game.officialStoreLinks?.find((s) => s.name === 'Steam')?.url || '';
    const epic = game.officialStoreLinks?.find((s) => s.name === 'Epic Games')?.url || '';
    const gog = game.officialStoreLinks?.find((s) => s.name === 'GOG')?.url || '';
    setSteamUrl(steam);
    setEpicGamesUrl(epic);
    setGogUrl(gog);
    setFormError(null);
  };

  const parseJsonContent = (text: string) => {
    setJsonInput(text);
    if (!text.trim()) {
      setParsedGamesPreview([]);
      setJsonError(null);
      return;
    }

    try {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) {
        if (parsed.length === 0) {
          throw new Error('JSON massivi bo‘sh');
        }
        const gamesList = parsed.map((item, idx) => {
          try {
            return normalizeGameFromJson(item);
          } catch (e: any) {
            throw new Error(`[${idx + 1}-o‘yin]: ${e.message}`);
          }
        });
        setParsedGamesPreview(gamesList);
        setJsonError(null);
      } else if (typeof parsed === 'object' && parsed !== null) {
        const singleGame = normalizeGameFromJson(parsed);
        setParsedGamesPreview([singleGame]);
        setJsonError(null);
      } else {
        throw new Error('JSON formati noto‘g‘ri. O‘yin obyekti yoki massiv kutilmoqda.');
      }
    } catch (err: any) {
      setParsedGamesPreview([]);
      setJsonError(err.message || 'JSON formati noto‘g‘ri');
    }
  };

  const handleJsonFileUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      if (content) {
        parseJsonContent(content);
      }
    };
    reader.onerror = () => {
      setJsonError('Faylni o‘qishda xatolik yuz berdi');
    };
    reader.readAsText(file);
  };

  const handleAutofillFormFromJsonFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      if (!content) return;
      try {
        const parsed = JSON.parse(content);
        const gameObj = Array.isArray(parsed) ? parsed[0] : parsed;
        const normalized = normalizeGameFromJson(gameObj);
        applyGameToForm(normalized);
      } catch (err: any) {
        setFormError('JSON faylni o‘qishda xatolik: ' + err.message);
      }
    };
    reader.readAsText(file);
  };

  const handleOpenInFormEditor = (game: Game) => {
    setIsJsonModalOpen(false);
    setIsEditing(false);
    setEditingId(null);
    applyGameToForm(game);
    setIsModalOpen(true);
  };

  const handleDirectSaveJsonGames = async () => {
    if (parsedGamesPreview.length === 0) return;
    setJsonSubmitting(true);
    setJsonError(null);
    try {
      for (const game of parsedGamesPreview) {
        const res = await createGame(game);
        if (!res.success) {
          throw new Error(res.error || `"${game.title}" o‘yinini saqlashda xatolik`);
        }
      }
      setIsJsonModalOpen(false);
      setJsonInput('');
      setParsedGamesPreview([]);
      await loadGames();
      alert(`Muvaffaqiyatli! ${parsedGamesPreview.length} ta o‘yin bazaga qo‘shildi.`);
    } catch (err: any) {
      setJsonError(err.message || 'Saqlashda xatolik yuz berdi');
    } finally {
      setJsonSubmitting(false);
    }
  };

  const loadGames = async () => {
    setLoading(true);
    try {
      const data = await getAdminGames();
      setGames(data);
    } catch (err) {
      console.error('Failed to load games:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGames();
  }, []);

  const handleOpenAddModal = () => {
    setIsEditing(false);
    setEditingId(null);
    setFormData(initialFormState);
    setGenresInput('Sarguzasht, Action');
    setScreenshotsInput('');
    setSteamUrl('');
    setEpicGamesUrl('');
    setGogUrl('');
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (game: Game) => {
    setIsEditing(true);
    setEditingId(game.id);
    setFormData({
      ...game,
      minimumRequirements: {
        os: game.minimumRequirements?.os || '',
        processor: game.minimumRequirements?.processor || '',
        memory: game.minimumRequirements?.memory || '',
        graphics: game.minimumRequirements?.graphics || '',
        directX: game.minimumRequirements?.directX || '',
        storage: game.minimumRequirements?.storage || ''
      },
      recommendedRequirements: {
        os: game.recommendedRequirements?.os || '',
        processor: game.recommendedRequirements?.processor || '',
        memory: game.recommendedRequirements?.memory || '',
        graphics: game.recommendedRequirements?.graphics || '',
        directX: game.recommendedRequirements?.directX || '',
        storage: game.recommendedRequirements?.storage || ''
      }
    });
    setGenresInput(game.genres ? game.genres.join(', ') : '');
    setScreenshotsInput(game.screenshots ? game.screenshots.join('\n') : '');
    const steam = game.officialStoreLinks?.find((s) => s.name === 'Steam')?.url || '';
    const epic = game.officialStoreLinks?.find((s) => s.name === 'Epic Games')?.url || '';
    const gog = game.officialStoreLinks?.find((s) => s.name === 'GOG')?.url || '';
    setSteamUrl(steam);
    setEpicGamesUrl(epic);
    setGogUrl(gog);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSyncInitial = async () => {
    if (!window.confirm('Boshlang‘ich o‘yinlar (A Way Out, Innocence, Requiem, Outward 2, Level Devil) bazaga yuklansinmi? Mavjud o‘yinlaringiz sozlamalari saqlanadi.')) {
      return;
    }
    setSyncing(true);
    setSyncMessage(null);
    try {
      const res = await syncInitialGames();
      if (res.success) {
        setSyncMessage(`Muvaffaqiyatli! ${res.count} ta yangi o‘yin bazaga qo‘shildi.`);
        await loadGames();
      } else {
        setSyncMessage(`Xatolik: ${res.error}`);
      }
    } catch (err: any) {
      setSyncMessage(`Xatolik yuz berdi: ${err.message}`);
    } finally {
      setSyncing(false);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (!window.confirm(`Haqiqatan ham "${title}" o‘yinini o‘chirmoqchimisiz?`)) {
      return;
    }
    try {
      const res = await deleteGame(id);
      if (res.success) {
        await loadGames();
      } else {
        alert(`O‘chirishda xatolik: ${res.error}`);
      }
    } catch (err: any) {
      alert(`Xatolik: ${err.message}`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formData.title || !formData.slug) {
      setFormError('O‘yin nomi va slug (URL kaliti) kiritilishi shart!');
      return;
    }

    setSubmitting(true);

    const parsedGenres = genresInput
      .split(',')
      .map((g) => g.trim())
      .filter(Boolean);

    const parsedScreenshots = screenshotsInput
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const isUpcoming = formData.subtitleStatus === 'Jarayonda' || formData.subtitleStatus === 'Tez kunda';
    const computedPrice = isUpcoming ? (formData.price && formData.price !== 'Tekin' ? formData.price : 'Tez kunda') : (formData.price || 'Tekin');
    const computedSubtitlePrice: 'Bepul' | 'Pullik' | 'Tez kunda' = isUpcoming
      ? (formData.subtitlePrice && formData.subtitlePrice !== 'Bepul' ? formData.subtitlePrice : 'Tez kunda')
      : (formData.subtitlePrice || 'Bepul');
    const computedPriceNote = isUpcoming ? 'O‘yin subtitrlari tayyorlanmoqda, narxi tez kunda e’lon qilinadi.' : (formData.priceNote || 'O‘yin va o‘zbekcha subtitr SubGame platformasida bepul taqdim etiladi.');

    const payload: Game = {
      ...initialFormState,
      ...formData,
      heroImage: formData.heroImage || formData.cardImage || (parsedScreenshots.length > 0 ? parsedScreenshots[0] : '') || formData.cover || '',
      price: computedPrice,
      subtitlePrice: computedSubtitlePrice,
      priceNote: computedPriceNote,
      id: editingId || formData.slug!,
      slug: formData.slug!.toLowerCase().trim().replace(/[^a-z0-9-]+/g, '-'),
      genres: parsedGenres.length > 0 ? parsedGenres : ['Sarguzasht'],
      screenshots: parsedScreenshots,
      installationGuide: formData.installationGuide || [
        {
          step: 1,
          title: 'SubGame Launcherni oching',
          description: 'SubGame Launcher ilovasini administrator sifatida ishga tushiring (Run as administrator).'
        },
        {
          step: 2,
          title: 'O‘yin ijro faylini (.exe) tanlang',
          description: `O‘rnatilgan papkadagi ${formData.defaultExeName || 'o‘yin fayli'}ni ko‘rsating.`
        },
        {
          step: 3,
          title: 'O‘yinni boshlash',
          description: 'O‘yinni boshlash tugmasini bosing. Subtitrlar avtomatik ulanadi.'
        }
      ],
      minimumRequirements: formData.minimumRequirements || {
        os: '',
        processor: '',
        memory: '',
        graphics: '',
        directX: '',
        storage: ''
      },
      recommendedRequirements: formData.recommendedRequirements || {
        os: '',
        processor: '',
        memory: '',
        graphics: '',
        directX: '',
        storage: ''
      },
      officialStoreLinks: (() => {
        const links: OfficialStoreLink[] = [];
        if (steamUrl.trim()) {
          links.push({
            name: 'Steam',
            url: steamUrl.trim(),
            priceNote: 'Steam rasmiy sahifasi'
          });
        }
        if (epicGamesUrl.trim()) {
          links.push({
            name: 'Epic Games',
            url: epicGamesUrl.trim(),
            priceNote: 'Epic Games Store rasmiy sahifasi'
          });
        }
        if (gogUrl.trim()) {
          links.push({
            name: 'GOG',
            url: gogUrl.trim(),
            priceNote: 'GOG rasmiy do‘koni'
          });
        }
        if (formData.officialStoreLinks) {
          for (const s of formData.officialStoreLinks) {
            if (!['Steam', 'Epic Games', 'GOG'].includes(s.name) && s.url) {
              links.push(s);
            }
          }
        }
        return links;
      })(),
      variants: (formData.variants || [])
        .map((v, idx) => ({
          ...v,
          key: (v.key || `variant-${idx + 1}`).trim().toLowerCase(),
          label: (v.label || v.key || `Versiya ${idx + 1}`).trim(),
          subtitleVersion: (v.subtitleVersion || 'v1.0.0').trim(),
          subtitleSize: (v.subtitleSize || '').trim(),
          subtitleDownloadUrl: toDirectDownloadUrl(v.subtitleDownloadUrl || ''),
          targetFileName: (v.targetFileName || '').trim(),
          targetRelativeDir: (v.targetRelativeDir || '').trim(),
          defaultExeName: (v.defaultExeName || '').trim(),
          sortOrder: idx,
          detectFilesPresent: Array.isArray(v.detectFilesPresent) ? v.detectFilesPresent : [],
          detectFilesAbsent: Array.isArray(v.detectFilesAbsent) ? v.detectFilesAbsent : [],
          detectFileSizes: v.detectFileSizes && typeof v.detectFileSizes === 'object' ? v.detectFileSizes : {},
        }))
        .filter((v) => v.key),
    } as Game;

    const finalPayload = normalizeGameData(payload);

    try {
      if (isEditing && editingId) {
        const res = await updateGame(editingId, finalPayload);
        if (res.success) {
          setIsModalOpen(false);
          await loadGames();
        } else {
          setFormError(res.error || 'Yangilashda xatolik yuz berdi');
        }
      } else {
        const res = await createGame(finalPayload);
        if (res.success) {
          setIsModalOpen(false);
          await loadGames();
        } else {
          setFormError(res.error || 'Qo‘shishda xatolik yuz berdi');
        }
      }
    } catch (err: any) {
      setFormError(err?.message || 'Kutilmagan xatolik yuz berdi');
    } finally {
      setSubmitting(false);
    }
  };

  // Filtered games
  const filteredGames = games.filter((g) => {
    const matchesSearch =
      g.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      g.developer.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (g.publisher ? g.publisher.toLowerCase().includes(searchQuery.toLowerCase()) : false) ||
      g.slug.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'Barchasi' || g.subtitleStatus === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalGames = games.length;
  const readyGames = games.filter((g) => g.subtitleStatus === 'Tayyor').length;
  const inProgressGames = games.filter((g) => g.subtitleStatus === 'Jarayonda').length;

  return (
    <div className="min-h-screen bg-[#0B0D12] text-[#F5F7FA] pb-24">
      {/* Dedicated Admin Header (Replaces public navbar on /admin) */}
      <header className="border-b border-[#2A3245] bg-[#141821] sticky top-0 z-40 shadow-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <Link to="/" className="flex items-center gap-2.5 group shrink-0">
              <img
                src="/images/logo_doppi.png"
                alt="SubGame"
                className="w-10 h-10 object-contain drop-shadow-[0_0_12px_rgba(163,230,53,0.35)] group-hover:scale-105 transition-transform"
              />
              <span className="hidden min-[360px]:inline text-xl font-black text-white group-hover:text-[#A3E635] transition-colors">
                Sub<span className="text-[#A3E635]">Game</span>
              </span>
            </Link>

            <span className="h-6 w-px bg-[#2A3245] shrink-0" />

            <div className="flex items-center gap-2 min-w-0">
              <div className="hidden sm:flex w-8 h-8 rounded-lg bg-[#A3E635]/15 border border-[#A3E635]/30 text-[#A3E635] flex items-center justify-center font-bold">
                <Gamepad2 className="w-4 h-4" />
              </div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm font-black text-white leading-none whitespace-nowrap">
                  Admin Panel
                </h1>
                <span className="hidden sm:inline text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#A3E635]/15 text-[#A3E635] border border-[#A3E635]/30">
                  BOSHQARUV
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#0B0D12] border border-[#2A3245] text-xs text-gray-300 font-mono">
              <span className="w-2 h-2 rounded-full bg-[#A3E635] animate-pulse" />
              {user?.email}
            </span>

            <Link
              to="/"
              aria-label="Saytga qaytish"
              className="inline-flex items-center justify-center gap-2 w-10 h-10 sm:w-auto sm:h-auto px-0 sm:px-4 py-0 sm:py-2 rounded-xl bg-[#0B0D12] hover:bg-[#1A202C] text-gray-200 hover:text-white border border-[#2A3245] hover:border-[#A3E635]/50 text-xs font-bold transition-all shadow-sm"
            >
              <ArrowLeft className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">Saytga qaytish</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-6 sm:space-y-8">
        {/* Quick Stats Grid (catalog numbers; the dashboard has its own) */}
        {activeTab !== 'dashboard' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="p-4 sm:p-5 rounded-2xl bg-[#141821] border border-[#2A3245] space-y-2 min-w-0">
            <span className="text-xs text-gray-400 uppercase tracking-wider block break-words">Jami O‘yinlar</span>
            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-black text-white">{totalGames}</span>
              <Gamepad2 className="w-5 h-5 text-gray-500" />
            </div>
          </div>

          <div className="p-4 sm:p-5 rounded-2xl bg-[#141821] border border-emerald-500/20 space-y-2 min-w-0">
            <span className="text-xs text-emerald-400 uppercase tracking-wider block break-words">Tayyor Subtitrlar</span>
            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-black text-emerald-400">{readyGames}</span>
              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
            </div>
          </div>

          <div className="p-4 sm:p-5 rounded-2xl bg-[#141821] border border-amber-500/20 space-y-2 min-w-0">
            <span className="text-xs text-amber-400 uppercase tracking-wider block break-words">Jarayonda</span>
            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-black text-amber-400">{inProgressGames}</span>
              <Clock className="w-5 h-5 text-amber-500" />
            </div>
          </div>

          <div className="p-4 sm:p-5 rounded-2xl bg-[#141821] border border-[#A3E635]/20 space-y-2 min-w-0">
            <span className="text-xs text-[#A3E635] uppercase tracking-wider block break-words">Backend & Baza</span>
            <div className="flex items-baseline justify-between gap-2">
              <span className="min-w-0 text-[10px] sm:text-xs text-emerald-400 font-medium font-mono flex items-center gap-1.5 [overflow-wrap:anywhere]">
                <span className="w-2 h-2 shrink-0 rounded-full bg-emerald-400 animate-pulse"></span>
                SubGame API (PostgreSQL)
              </span>
              <Sparkles className="w-5 h-5 shrink-0 text-[#A3E635]" />
            </div>
          </div>
        </div>
        )}

        {/* Sync message alert if any */}
        {syncMessage && (
          <div className="p-4 rounded-xl bg-[#1A1F2A] border border-[#A3E635]/40 text-sm flex items-center justify-between gap-2 text-gray-200">
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 className="w-5 h-5 text-[#A3E635] shrink-0" />
              <span className="min-w-0 break-words">{syncMessage}</span>
            </div>
            <button
              onClick={() => setSyncMessage(null)}
              className="shrink-0 p-2 -m-2 text-gray-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-[#2A3245] pb-2 overflow-x-auto [scrollbar-width:none] -mx-4 px-4 sm:mx-0 sm:px-0">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'dashboard'
                ? 'bg-[#A3E635] text-[#0B0D12] shadow-accent-glow'
                : 'text-gray-400 hover:text-white hover:bg-[#141821] border border-transparent'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>Dashboard</span>
          </button>

          <button
            onClick={() => setActiveTab('games')}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'games'
                ? 'bg-[#A3E635] text-[#0B0D12] shadow-accent-glow'
                : 'text-gray-400 hover:text-white hover:bg-[#141821] border border-transparent'
            }`}
          >
            <Gamepad2 className="w-4 h-4" />
            <span>O‘yinlar Katalogi</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                activeTab === 'games' ? 'bg-black/20 text-[#0B0D12]' : 'bg-[#1E2533] text-gray-400'
              }`}
            >
              {totalGames}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('sliders')}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'sliders'
                ? 'bg-[#A3E635] text-[#0B0D12] shadow-accent-glow'
                : 'text-gray-400 hover:text-white hover:bg-[#141821] border border-transparent'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Bosh Sahifa Slayderlari</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                activeTab === 'sliders' ? 'bg-black/20 text-[#0B0D12]' : 'bg-[#1E2533] text-gray-400'
              }`}
            >
              Boshqaruv
            </span>
          </button>

          <button
            onClick={() => setActiveTab('users')}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'users'
                ? 'bg-[#A3E635] text-[#0B0D12] shadow-accent-glow'
                : 'text-gray-400 hover:text-white hover:bg-[#141821] border border-transparent'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Foydalanuvchilar</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                activeTab === 'users' ? 'bg-black/20 text-[#0B0D12]' : 'bg-[#1E2533] text-gray-400'
              }`}
            >
              Boshqaruv
            </span>
          </button>

          <button
            onClick={() => setActiveTab('requests')}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'requests'
                ? 'bg-[#A3E635] text-[#0B0D12] shadow-accent-glow'
                : 'text-gray-400 hover:text-white hover:bg-[#141821] border border-transparent'
            }`}
          >
            <Vote className="w-4 h-4" />
            <span>Takliflar & Donatlar</span>
          </button>

          <button
            onClick={() => setActiveTab('licenses')}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'licenses'
                ? 'bg-[#A3E635] text-[#0B0D12] shadow-accent-glow'
                : 'text-gray-400 hover:text-white hover:bg-[#141821] border border-transparent'
            }`}
          >
            <KeyRound className="w-4 h-4" />
            <span>Litsenziyalar & Statistika</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                activeTab === 'licenses' ? 'bg-black/20 text-[#0B0D12]' : 'bg-[#1E2533] text-gray-400'
              }`}
            >
              Statistika
            </span>
          </button>
        </div>

        {activeTab === 'dashboard' ? (
          <DashboardOverview />
        ) : activeTab === 'games' ? (
          <>
        {/* Action Bar (Search, Filter, Buttons) */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          {/* Search & Filter */}
          <div className="flex flex-1 items-center gap-2 sm:gap-3 min-w-0">
            <div className="relative flex-1 max-w-md min-w-0">
              <Search className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="O‘yin nomi, slug yoki muallif..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#141821] border border-[#2A3245] text-sm text-white placeholder-gray-500 focus:outline-none focus:border-[#A3E635]"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="shrink-0 max-w-[45%] sm:max-w-none px-3 sm:px-3.5 py-2.5 rounded-xl bg-[#141821] border border-[#2A3245] text-sm text-gray-300 focus:outline-none focus:border-[#A3E635]"
            >
              <option value="Barchasi">Barcha holatlar</option>
              <option value="Tayyor">Tayyor</option>
              <option value="Jarayonda">Jarayonda</option>
              <option value="Tez kunda">Tez kunda</option>
            </select>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-1 sm:flex items-center gap-2.5 sm:flex-wrap">
            <button
              onClick={handleSyncInitial}
              disabled={syncing}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#141821] hover:bg-[#1A202C] text-gray-300 hover:text-white border border-[#2A3245] text-xs sm:text-sm font-semibold transition-all cursor-pointer disabled:opacity-50"
              title="Mavjud bo‘lmagan boshlang‘ich o‘yinlarni bazaga yuklash (mavjudlari saqlanadi)"
            >
              <RefreshCw className={`w-4 h-4 text-[#A3E635] ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Yuklanmoqda...' : 'Boshlang‘ich O‘yinlarni Yuklash'}</span>
            </button>

            <button
              onClick={() => {
                setJsonInput('');
                setJsonError(null);
                setParsedGamesPreview([]);
                setIsJsonModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#141821] hover:bg-[#1E2533] text-sky-400 hover:text-sky-300 border border-sky-500/30 hover:border-sky-500/60 text-xs sm:text-sm font-bold transition-all cursor-pointer shadow-sm"
              title="JSON fayl yoki matn orqali o‘yin qo‘shish"
            >
              <FileCode className="w-4 h-4" />
              <span>JSON orqali qo‘shish</span>
            </button>

            <button
              onClick={handleOpenAddModal}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#A3E635] text-[#0B0D12] font-black text-xs sm:text-sm hover:bg-[#84CC16] shadow-accent-glow transition-all hover:scale-[1.02] cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>Yangi o‘yin qo‘shish</span>
            </button>
          </div>
        </div>

        {/* Games Table */}
        <div className="bg-[#141821] rounded-2xl border border-[#2A3245] overflow-hidden shadow-xl">
          {loading ? (
            <div className="p-16 flex flex-col items-center justify-center space-y-3">
              <div className="w-8 h-8 border-3 border-[#A3E635] border-t-transparent rounded-full animate-spin" />
              <span className="text-xs text-gray-400">O‘yinlar bazadan yuklanmoqda...</span>
            </div>
          ) : filteredGames.length === 0 ? (
            <div className="p-16 text-center space-y-4">
              <Gamepad2 className="w-12 h-12 text-gray-600 mx-auto" />
              <div className="space-y-1">
                <h3 className="text-base font-bold text-white">O‘yinlar topilmadi</h3>
                <p className="text-xs text-gray-400 max-w-sm mx-auto">
                  Bazaga yangi o‘yin qo‘shishingiz yoki yuqoridagi "O‘yinlarni Bazaga Sinxronlash" tugmasi orqali mavjud o‘yinlarni yuklashingiz mumkin.
                </p>
              </div>
            </div>
          ) : (
            <>
            {/* Phones: one card per game */}
            <ul className="md:hidden divide-y divide-[#2A3245]/60 text-xs text-gray-300">
              {filteredGames.map((game) => (
                <li key={game.id} className="p-4 space-y-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <img
                      src={game.cardImage || game.cover}
                      alt={game.title}
                      className="w-20 h-10 object-cover rounded-md border border-[#2A3245] bg-black shrink-0"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = '/images/logo_doppi.png';
                      }}
                    />
                    <div className="min-w-0 flex-1">
                      <span className="font-bold text-sm text-white block break-words">{game.title}</span>
                      <span className="text-[11px] text-gray-400 block truncate">
                        {game.developer} • {game.releaseYear} • <span className="font-mono text-gray-500">/{game.slug}</span>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                        game.subtitleStatus === 'Tayyor'
                          ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                          : game.subtitleStatus === 'Jarayonda'
                          ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                          : 'bg-blue-500/15 text-blue-400 border-blue-500/30'
                      }`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-current" />
                      {game.subtitleStatus} ({game.subtitleVersion || 'v1.0.0'})
                    </span>
                    <div className="min-w-0 w-full">
                      <LauncherTargetFiles dir={game.targetRelativeDir} files={game.targetFileName} />
                      <span className="block mt-1 font-mono text-[11px] text-gray-500">{game.defaultExeName || 'Game.exe'}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-[auto_1fr_auto] gap-2">
                    <Link
                      to={`/games/${game.slug}`}
                      target="_blank"
                      className="w-10 h-10 inline-flex items-center justify-center rounded-lg bg-[#0B0D12] text-gray-400 border border-[#2A3245]"
                      title="Saytda ko‘rish"
                      aria-label="Saytda ko‘rish"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </Link>
                    <button
                      onClick={() => handleOpenEditModal(game)}
                      className="h-10 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0B0D12] text-blue-400 border border-[#2A3245] text-xs font-bold cursor-pointer"
                    >
                      <Edit2 className="w-4 h-4" />
                      Tahrirlash
                    </button>
                    <button
                      onClick={() => handleDelete(game.id, game.title)}
                      className="w-10 h-10 inline-flex items-center justify-center rounded-lg bg-[#0B0D12] text-rose-400 border border-[#2A3245] cursor-pointer"
                      title="O‘chirish"
                      aria-label="O‘chirish"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-300">
                <thead className="bg-[#0B0D12]/70 text-[11px] uppercase tracking-wider text-gray-400 border-b border-[#2A3245]">
                  <tr>
                    <th className="py-3.5 px-4 font-bold">O‘yin & Muallif</th>
                    <th className="py-3.5 px-4 font-bold">Holat</th>
                    <th className="py-3.5 px-4 font-bold">Launcher Maqsadi (Folder & File)</th>
                    <th className="py-3.5 px-4 font-bold">Bajariluvchi Fayl (.exe)</th>
                    <th className="py-3.5 px-4 font-bold text-right">Amallar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2A3245]/60">
                  {filteredGames.map((game) => (
                    <tr key={game.id} className="hover:bg-[#1A202C]/50 transition-colors">
                      {/* Title & Cover */}
                      <td className="py-3.5 px-4 min-w-[260px]">
                        <div className="flex items-center gap-3">
                          <img
                            src={game.cardImage || game.cover}
                            alt={game.title}
                            className="w-12 h-7 sm:w-14 sm:h-8 object-cover rounded-md border border-[#2A3245] bg-black shrink-0"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = '/images/logo_doppi.png';
                            }}
                          />
                          <div>
                            <span className="font-bold text-sm text-white block">
                              {game.title}
                            </span>
                            <span className="text-[11px] text-gray-400">
                              {game.developer} • {game.releaseYear} • <span className="font-mono text-gray-500">/{game.slug}</span>
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                            game.subtitleStatus === 'Tayyor'
                              ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                              : game.subtitleStatus === 'Jarayonda'
                              ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                              : 'bg-blue-500/15 text-blue-400 border-blue-500/30'
                          }`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-current" />
                          {game.subtitleStatus} ({game.subtitleVersion || 'v1.0.0'})
                        </span>
                      </td>

                      {/* Launcher Target */}
                      <td className="py-3.5 px-4 align-middle w-[34%] max-w-0">
                        <LauncherTargetFiles dir={game.targetRelativeDir} files={game.targetFileName} />
                      </td>

                      {/* Executable */}
                      <td className="py-3.5 px-4 font-mono text-[11px] text-gray-400">
                        <div className="flex items-center gap-1.5">
                          <FileCode className="w-3.5 h-3.5 text-gray-500" />
                          <span>{game.defaultExeName || 'Game.exe'}</span>
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            to={`/games/${game.slug}`}
                            target="_blank"
                            className="p-2 rounded-lg bg-[#0B0D12] hover:bg-[#1F2736] text-gray-400 hover:text-white transition-colors"
                            title="Saytda ko‘rish"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </Link>
                          <button
                            onClick={() => handleOpenEditModal(game)}
                            className="p-2 rounded-lg bg-[#0B0D12] hover:bg-[#1F2736] text-blue-400 hover:text-blue-300 transition-colors cursor-pointer"
                            title="Tahrirlash"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(game.id, game.title)}
                            className="p-2 rounded-lg bg-[#0B0D12] hover:bg-rose-500/20 text-rose-400 hover:text-rose-300 transition-colors cursor-pointer"
                            title="O‘chirish"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        </div>
          </>
        ) : activeTab === 'sliders' ? (
          <SliderManager games={games} />
        ) : activeTab === 'users' ? (
          <UserManager games={games} />
        ) : activeTab === 'requests' ? (
          <TranslationRequestManager games={games} />
        ) : (
          <LicenseStatsManager games={games} />
        )}
      </main>

      {/* Add / Edit Game Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-3xl sm:my-8 bg-[#141821] border border-[#2A3245] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[94dvh] sm:max-h-[90vh]">
            {/* Modal Header */}
            <div className="p-4 sm:p-6 border-b border-[#2A3245] flex items-center justify-between gap-3 bg-[#0B0D12]/60">
              <div className="flex items-center gap-3 min-w-0">
                <div className="hidden sm:flex w-9 h-9 shrink-0 rounded-xl bg-[#A3E635]/15 border border-[#A3E635]/30 text-[#A3E635] items-center justify-center">
                  <Gamepad2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base sm:text-lg font-bold text-white break-words">
                    {isEditing ? `"${formData.title}" o‘yinini tahrirlash` : 'Yangi o‘yin qo‘shish'}
                  </h3>
                  <p className="text-xs text-gray-400 hidden sm:block">
                    Barcha o‘zgarishlar sayt va Launcherga real vaqtda uzatiladi
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  type="file"
                  id="modal-json-upload"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      handleAutofillFormFromJsonFile(file);
                      e.target.value = '';
                    }
                  }}
                />
                <label
                  htmlFor="modal-json-upload"
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 sm:py-1.5 rounded-lg bg-sky-500/10 hover:bg-sky-500/20 text-sky-400 border border-sky-500/30 text-xs font-semibold cursor-pointer transition-colors"
                  title="JSON faylni tanlash va shaklni avtomatik to‘ldirish"
                >
                  <FileCode className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">JSON fayldan to‘ldirish</span>
                  <span className="sm:hidden">JSON</span>
                </label>

                <button
                  onClick={() => setIsModalOpen(false)}
                  className="p-2.5 sm:p-2 rounded-lg text-gray-400 hover:text-white hover:bg-[#1A202C] transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-6 overflow-y-auto flex-1">
              {formError && (
                <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* 1. Asosiy Ma'lumotlar */}
              <div className="space-y-4">
                <h4 className="text-xs font-bold text-[#A3E635] uppercase tracking-wider flex items-center gap-2">
                  <span>1. Asosiy Ma‘lumotlar</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1">
                      O‘yin nomi *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Masalan: God of War"
                      value={formData.title || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFormData((prev) => ({
                          ...prev,
                          title: val,
                          slug: isEditing ? prev.slug : val.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
                        }));
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D12] border border-[#2A3245] text-sm text-white focus:outline-none focus:border-[#A3E635]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1">
                      Slug (URL manzili) *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="masalan: god-of-war"
                      value={formData.slug || ''}
                      onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D12] border border-[#2A3245] text-sm text-white font-mono focus:outline-none focus:border-[#A3E635]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1">
                      Ishlab chiquvchi (Developer)
                    </label>
                    <input
                      type="text"
                      placeholder="Masalan: Santa Monica Studio"
                      value={formData.developer || ''}
                      onChange={(e) => setFormData({ ...formData, developer: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D12] border border-[#2A3245] text-sm text-white focus:outline-none focus:border-[#A3E635]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1">
                      Nashriyotchi (Publisher)
                    </label>
                    <input
                      type="text"
                      placeholder="Masalan: Sony Interactive Entertainment"
                      value={formData.publisher || ''}
                      onChange={(e) => setFormData({ ...formData, publisher: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D12] border border-[#2A3245] text-sm text-white focus:outline-none focus:border-[#A3E635]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1">
                      Chiqqan yili
                    </label>
                    <input
                      type="number"
                      value={formData.releaseYear || 2026}
                      onChange={(e) => setFormData({ ...formData, releaseYear: parseInt(e.target.value) || 2026 })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D12] border border-[#2A3245] text-sm text-white focus:outline-none focus:border-[#A3E635]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-gray-300 mb-1">
                      Janrlar (vergul bilan ajrating)
                    </label>
                    <input
                      type="text"
                      placeholder="Action, Sarguzasht, RPG"
                      value={genresInput}
                      onChange={(e) => setGenresInput(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D12] border border-[#2A3245] text-sm text-white focus:outline-none focus:border-[#A3E635]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-gray-300 mb-1">
                      Qisqa tavsif
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Katalog va kartochkalarda ko‘rinadigan qisqacha ta‘rif..."
                      value={formData.shortDescription || ''}
                      onChange={(e) => setFormData({ ...formData, shortDescription: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D12] border border-[#2A3245] text-sm text-white focus:outline-none focus:border-[#A3E635]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-gray-300 mb-1">
                      To‘liq tavsif
                    </label>
                    <textarea
                      rows={3}
                      placeholder="O‘yin haqida to‘liq hikoya va mazmun..."
                      value={formData.fullDescription || ''}
                      onChange={(e) => setFormData({ ...formData, fullDescription: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D12] border border-[#2A3245] text-sm text-white focus:outline-none focus:border-[#A3E635]"
                    />
                  </div>
                </div>
              </div>

              {/* 2. Rasmlar va Medialar */}
              <div className="space-y-4 pt-4 border-t border-[#2A3245]">
                <h4 className="text-xs font-bold text-[#A3E635] uppercase tracking-wider">
                  2. Rasmlar va Havolalar
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1">
                      Header / Karta rasmi URL
                    </label>
                    <input
                      type="text"
                      placeholder="https://... yoki /images/..."
                      value={formData.cardImage || ''}
                      onChange={(e) => setFormData({ ...formData, cardImage: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D12] border border-[#2A3245] text-sm text-white font-mono text-xs focus:outline-none focus:border-[#A3E635]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1">
                      Muqova rasmi (Cover) URL
                    </label>
                    <input
                      type="text"
                      placeholder="https://... yoki /images/..."
                      value={formData.cover || ''}
                      onChange={(e) => setFormData({ ...formData, cover: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D12] border border-[#2A3245] text-sm text-white font-mono text-xs focus:outline-none focus:border-[#A3E635]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1">
                      YouTube Geympley Videosi URL (Embed)
                    </label>
                    <input
                      type="text"
                      placeholder="https://www.youtube.com/embed/..."
                      value={formData.gameplayVideoUrl || ''}
                      onChange={(e) => {
                        let val = e.target.value;
                        if (val.includes('watch?v=')) {
                          val = val.replace('watch?v=', 'embed/').split('&')[0];
                        } else if (val.includes('youtu.be/')) {
                          val = val.replace('youtu.be/', 'www.youtube.com/embed/').split('?')[0];
                        }
                        setFormData({ ...formData, gameplayVideoUrl: val });
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D12] border border-[#2A3245] text-sm text-white font-mono text-xs focus:outline-none focus:border-[#A3E635]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1">
                      Torrent Igruha Yuklash Havolasi
                    </label>
                    <input
                      type="text"
                      placeholder="https://itorrents-igruha.org/..."
                      value={formData.torrentUrl || ''}
                      onChange={(e) => setFormData({ ...formData, torrentUrl: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D12] border border-[#2A3245] text-sm text-white font-mono text-xs focus:outline-none focus:border-[#A3E635]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-gray-300 mb-1">
                      Katta Fon rasmi (Hero Banner 1920x1080) URL
                    </label>
                    <input
                      type="text"
                      placeholder="https://... (o‘yin sahifasining katta orqa fon rasmi)"
                      value={formData.heroImage || ''}
                      onChange={(e) => setFormData({ ...formData, heroImage: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D12] border border-[#2A3245] text-sm text-white font-mono text-xs focus:outline-none focus:border-[#A3E635]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-gray-300 mb-1">
                      Skrinshotlar (Har bir qatorda bittadan rasm havolasi)
                    </label>
                    <textarea
                      rows={3}
                      placeholder={`https://...\nhttps://...`}
                      value={screenshotsInput}
                      onChange={(e) => setScreenshotsInput(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D12] border border-[#2A3245] text-sm text-white font-mono text-xs focus:outline-none focus:border-[#A3E635]"
                    />
                  </div>
                </div>
              </div>

              {/* 3. Rasmiy Do'kon Havolalari (Steam & Epic Games) */}
              <div className="space-y-4 pt-4 border-t border-[#2A3245]">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-[#A3E635] uppercase tracking-wider flex items-center gap-2">
                    <ShoppingCart className="w-3.5 h-3.5" />
                    <span>3. Rasmiy Do‘kon Havolalari (Steam & Epic Games)</span>
                  </h4>
                  <span className="text-[11px] text-gray-400">
                    O‘yinni rasmiy xarid qilish havolalari
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1 flex items-center gap-1.5">
                      <SteamLogo className="w-4 h-4 shrink-0" />
                      <span>Steam rasmiy sahifasi URL</span>
                    </label>
                    <input
                      type="url"
                      placeholder="https://store.steampowered.com/app/..."
                      value={steamUrl}
                      onChange={(e) => setSteamUrl(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D12] border border-[#2A3245] text-sm text-white font-mono text-xs focus:outline-none focus:border-[#A3E635]"
                    />
                    <span className="text-[11px] text-gray-500 mt-1 block">
                      Masalan: https://store.steampowered.com/app/1182900/
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1 flex items-center gap-1.5">
                      <EpicGamesLogo className="w-4 h-4 shrink-0" />
                      <span>Epic Games Store URL</span>
                    </label>
                    <input
                      type="url"
                      placeholder="https://store.epicgames.com/p/..."
                      value={epicGamesUrl}
                      onChange={(e) => setEpicGamesUrl(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D12] border border-[#2A3245] text-sm text-white font-mono text-xs focus:outline-none focus:border-[#A3E635]"
                    />
                    <span className="text-[11px] text-gray-500 mt-1 block">
                      Masalan: https://store.epicgames.com/p/a-plague-tale-requiem
                    </span>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-gray-400 mb-1">
                      GOG yoki Boshqa Do‘kon URL (ixtiyoriy)
                    </label>
                    <input
                      type="url"
                      placeholder="https://www.gog.com/game/... (ixtiyoriy)"
                      value={gogUrl}
                      onChange={(e) => setGogUrl(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D12] border border-[#2A3245] text-sm text-white font-mono text-xs focus:outline-none focus:border-[#A3E635]"
                    />
                  </div>
                </div>
              </div>

              {/* 4. Subtitr va Launcher Parametrlari */}
              <div className="space-y-4 pt-4 border-t border-[#2A3245]">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-[#A3E635] uppercase tracking-wider flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>4. Launcher & Subtitr Avtomatika Parametrlari</span>
                  </h4>
                  <span className="text-[11px] text-gray-400">
                    Launcher o‘rnatishda shu qiymatlarga tayanadi
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1">
                      Subtitr holati
                    </label>
                    <select
                      value={formData.subtitleStatus || 'Tayyor'}
                      onChange={(e) => {
                        const status = e.target.value as SubtitleStatus;
                        const isUpcoming = status === 'Jarayonda' || status === 'Tez kunda';
                        setFormData((prev) => ({
                          ...prev,
                          subtitleStatus: status,
                          price: isUpcoming ? 'Tez kunda' : (prev.price === 'Tez kunda' ? 'Tekin' : (prev.price || 'Tekin')),
                          subtitlePrice: isUpcoming ? 'Tez kunda' : (prev.subtitlePrice === 'Tez kunda' ? 'Bepul' : (prev.subtitlePrice || 'Bepul')),
                          priceNote: isUpcoming
                            ? 'O‘yin subtitrlari tayyorlanmoqda, narxi tez kunda e’lon qilinadi.'
                            : 'O‘yin va o‘zbekcha subtitr SubGame platformasida bepul taqdim etiladi.'
                        }));
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D12] border border-[#2A3245] text-sm text-white focus:outline-none focus:border-[#A3E635]"
                    >
                      <option value="Tayyor">Tayyor (Yuklab olish mumkin)</option>
                      <option value="Jarayonda">Jarayonda (Ishlanmoqda)</option>
                      <option value="Tez kunda">Tez kunda (Kutilmoqda)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1">
                      O‘yin va subtitr narxi
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <input
                          type="text"
                          placeholder="Tekin yoki Tez kunda"
                          value={formData.price || ''}
                          onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                          className="w-full px-3 py-2.5 rounded-xl bg-[#0B0D12] border border-[#2A3245] text-sm text-white font-mono text-xs focus:outline-none focus:border-[#A3E635]"
                        />
                        <span className="text-[10px] text-gray-500 mt-0.5 block">Katalogdagi narx</span>
                      </div>
                      <div>
                        <select
                          value={formData.subtitlePrice || (formData.subtitleStatus === 'Tayyor' ? 'Bepul' : 'Tez kunda')}
                          onChange={(e) => setFormData({ ...formData, subtitlePrice: e.target.value as 'Bepul' | 'Pullik' | 'Tez kunda' })}
                          className="w-full px-3 py-2.5 rounded-xl bg-[#0B0D12] border border-[#2A3245] text-sm text-white focus:outline-none focus:border-[#A3E635]"
                        >
                          <option value="Tez kunda">Tez kunda</option>
                          <option value="Bepul">Bepul</option>
                          <option value="Pullik">Pullik</option>
                        </select>
                        <span className="text-[10px] text-gray-500 mt-0.5 block">Subtitr litsenziya narxi</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1">
                      Subtitr versiyasi va hajmi
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="v1.0.0"
                        value={formData.subtitleVersion || ''}
                        onChange={(e) => setFormData({ ...formData, subtitleVersion: e.target.value })}
                        className="w-full min-w-0 px-3 py-2.5 rounded-xl bg-[#0B0D12] border border-[#2A3245] text-sm text-white font-mono text-xs"
                      />
                      <input
                        type="text"
                        placeholder="1.9 MB"
                        value={formData.subtitleSize || ''}
                        onChange={(e) => setFormData({ ...formData, subtitleSize: e.target.value })}
                        className="w-full min-w-0 px-3 py-2.5 rounded-xl bg-[#0B0D12] border border-[#2A3245] text-sm text-white font-mono text-xs"
                      />
                    </div>
                  </div>

                  {/* O'zbekcha Dublyaj sozlamalari */}
                  <div className="p-3.5 rounded-xl bg-violet-500/10 border border-violet-500/30 space-y-3">
                    <label className="flex items-center gap-2 text-xs font-bold text-violet-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(formData.hasDubbing)}
                        onChange={(e) => setFormData({ ...formData, hasDubbing: e.target.checked })}
                        className="rounded border-[#2A3245] bg-[#0B0D12] text-violet-500 focus:ring-violet-500"
                      />
                      <span>O‘zbekcha Dublyaj mavjud</span>
                    </label>

                    {formData.hasDubbing && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] text-gray-400 mb-1">Dublyaj turi</label>
                          <select
                            value={formData.dubbingType || 'AI Dublyaj'}
                            onChange={(e) => setFormData({ ...formData, dubbingType: e.target.value })}
                            className="w-full px-2.5 py-2 rounded-lg bg-[#0B0D12] border border-[#2A3245] text-xs text-white focus:outline-none focus:border-violet-400"
                          >
                            <option value="AI Dublyaj">AI Dublyaj</option>
                            <option value="Professional Dublyaj">Professional Dublyaj</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] text-gray-400 mb-1">Dublyaj narxi</label>
                          <input
                            type="text"
                            placeholder="Bepul yoki 25 000 so‘m"
                            value={formData.dubbingPrice || 'Bepul'}
                            onChange={(e) => setFormData({ ...formData, dubbingPrice: e.target.value })}
                            className="w-full px-2.5 py-2 rounded-lg bg-[#0B0D12] border border-[#2A3245] text-xs text-white focus:outline-none focus:border-violet-400"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-gray-400 mb-1">Dublyaj versiyasi</label>
                          <input
                            type="text"
                            placeholder="v1.0.1"
                            value={formData.dubbingVersion || 'v1.0.0'}
                            onChange={(e) => setFormData({ ...formData, dubbingVersion: e.target.value })}
                            className="w-full px-2.5 py-2 rounded-lg bg-[#0B0D12] border border-[#2A3245] text-xs text-white font-mono focus:outline-none focus:border-violet-400"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-gray-400 mb-1">Dublyaj hajmi</label>
                          <input
                            type="text"
                            placeholder="598 MB"
                            value={formData.dubbingSize || ''}
                            onChange={(e) => setFormData({ ...formData, dubbingSize: e.target.value })}
                            className="w-full px-2.5 py-2 rounded-lg bg-[#0B0D12] border border-[#2A3245] text-xs text-white font-mono focus:outline-none focus:border-violet-400"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[10px] text-gray-400 mb-1">Dublyaj yuklab olish havolasi (URL)</label>
                          <input
                            type="text"
                            placeholder="https://pub-....r2.dev/dubbing/..."
                            value={formData.dubbingDownloadUrl || ''}
                            onChange={(e) => setFormData({ ...formData, dubbingDownloadUrl: toDirectDownloadUrl(e.target.value) })}
                            className="w-full px-2.5 py-2 rounded-lg bg-[#0B0D12] border border-[#2A3245] text-xs text-white font-mono focus:outline-none focus:border-violet-400"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1">
                      Asosiy .exe fayl nomi (Default Exe) *
                    </label>
                    <input
                      type="text"
                      placeholder="APlagueTaleRequiem_x64.exe"
                      value={formData.defaultExeName || ''}
                      onChange={(e) => setFormData({ ...formData, defaultExeName: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D12] border border-[#2A3245] text-sm text-white font-mono text-xs focus:outline-none focus:border-[#A3E635]"
                    />
                    <span className="text-[11px] text-gray-500 mt-0.5 block">
                      Launcher o‘yin papkasidan avtomatik qidiradigan .exe fayli
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1">
                      Joylashtirish papkasi (Target Directory) *
                    </label>
                    <input
                      type="text"
                      placeholder="TRTEXT yoki otw2_ue/Content/Paks"
                      value={formData.targetRelativeDir || ''}
                      onChange={(e) => setFormData({ ...formData, targetRelativeDir: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D12] border border-[#2A3245] text-sm text-white font-mono text-xs focus:outline-none focus:border-[#A3E635]"
                    />
                    <span className="text-[11px] text-gray-500 mt-0.5 block">
                      O‘yin ildiz papkasiga nisbatan subtitr joylashadigan papka
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1">
                      Nishon fayl nomi (Target File Name) *
                    </label>
                    <input
                      type="text"
                      placeholder="tt01.pc yoki fayl_P.pak"
                      value={formData.targetFileName || ''}
                      onChange={(e) => setFormData({ ...formData, targetFileName: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D12] border border-[#2A3245] text-sm text-white font-mono text-xs focus:outline-none focus:border-[#A3E635]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1">
                      Litsenziya Prefiksi (Key Prefix)
                    </label>
                    <input
                      type="text"
                      placeholder="SUB-REQU"
                      value={formData.keyPrefix || ''}
                      onChange={(e) => setFormData({ ...formData, keyPrefix: e.target.value.toUpperCase() })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D12] border border-[#2A3245] text-sm text-white font-mono text-xs focus:outline-none focus:border-[#A3E635]"
                    />
                  </div>

                  {/* Direct File Upload to Cloud Storage */}
                  <div className="sm:col-span-2 p-4 rounded-2xl bg-[#0B0D12] border border-[#2A3245] space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-bold text-white flex items-center gap-2">
                        <UploadCloud className="w-4 h-4 text-[#A3E635]" />
                        <span>Subtitr / Tarjima faylini yuklash (.pak, .pc, .enc, .zip)</span>
                      </label>
                      <span className="text-[10px] text-gray-400 font-mono">SubGame server</span>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                      <label className="relative inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E2533] hover:bg-[#2A3245] border border-[#2A3245] text-xs font-bold text-white transition-all cursor-pointer">
                        <UploadCloud className="w-4 h-4 text-[#A3E635]" />
                        <span>{uploadingFile ? 'Yuklanmoqda...' : 'Faylni tanlang (.pak, .pc)'}</span>
                        <input
                          type="file"
                          accept=".pak,.pc,.enc,.zip,.rar,.json,.txt"
                          onChange={handleSubtitleFileUpload}
                          disabled={uploadingFile}
                          className="sr-only"
                        />
                      </label>

                      <div className="flex-1 min-w-0">
                        {uploadingFile ? (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[11px] text-gray-400">
                              <span>Fayl yuklanmoqda...</span>
                              <span className="font-bold text-[#A3E635]">{uploadProgress}%</span>
                            </div>
                            <div className="w-full h-2 bg-[#141821] rounded-full overflow-hidden border border-[#2A3245]">
                              <div
                                className="h-full bg-[#A3E635] transition-all duration-300"
                                style={{ width: `${uploadProgress || 0}%` }}
                              />
                            </div>
                          </div>
                        ) : uploadedFileName ? (
                          <div className="flex items-center gap-2 text-xs text-[#A3E635] font-semibold">
                            <FileCheck className="w-4 h-4 flex-shrink-0" />
                            <span className="truncate">Yuklandi: {uploadedFileName} ({formData.subtitleSize})</span>
                          </div>
                        ) : (
                          <span className="text-xs text-gray-500">
                            Faylni yuklasangiz, fayl nomi, hajmi va yuklab olish havolasi avtomatik to‘ldiriladi
                          </span>
                        )}
                      </div>
                    </div>

                    {uploadError && (
                      <p className="text-xs text-red-400 font-medium">{uploadError}</p>
                    )}

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-[11px] font-semibold text-gray-400">
                          Yuklab olish to‘g‘ridan-to‘g‘ri havolasi (Google Drive, GitHub yoki CDN)
                        </label>
                        <span className="text-[10px] text-[#A3E635] font-mono">Google Drive qo‘llab-quvvatlanadi</span>
                      </div>
                      <input
                        type="text"
                        placeholder="Google Drive havolasi yoki to‘g‘ridan-to‘g‘ri yuklab olish URL"
                        value={formData.subtitleDownloadUrl || ''}
                        onChange={(e) => setFormData({ ...formData, subtitleDownloadUrl: toDirectDownloadUrl(e.target.value) })}
                        className="w-full px-3.5 py-2 rounded-xl bg-[#141821] border border-[#2A3245] text-xs text-white font-mono focus:outline-none focus:border-[#A3E635]"
                      />
                      <p className="text-[11px] text-gray-500 mt-1">
                        Google Drive havolasini tashlasangiz, tizim uni avtomatik yuklab olish formatiga aylantiradi. (Faylni Google Drive'da "Havolaga ega har kim" qilib qo‘ying).
                      </p>
                    </div>
                  </div>

                  {/* Versiyalar (Torrent / Steam / ...) */}
                  <div className="sm:col-span-2 p-4 rounded-2xl bg-[#0B0D12] border border-[#2A3245] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <label className="text-xs font-bold text-white flex items-center gap-2">
                          <Layers className="w-4 h-4 text-[#A3E635]" />
                          <span>Versiyalar (Torrent / Steam / ...)</span>
                        </label>
                        <p className="text-[11px] text-gray-500 mt-0.5">
                          Bitta o‘yin uchun bir nechta mos kelmaydigan patchlar bo‘lsa qo‘shing. Bo‘sh qoldirilsa, yuqoridagi asosiy maydonlar ishlaydi.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const current = formData.variants || [];
                          const nextIdx = current.length;
                          const newVariant: SubtitleVariant =
                            nextIdx === 0
                              ? {
                                  key: 'torrent',
                                  label: 'Torrent',
                                  subtitleVersion: formData.subtitleVersion || 'v1.0.0',
                                  subtitleSize: formData.subtitleSize || '',
                                  subtitleDownloadUrl: formData.subtitleDownloadUrl && formData.subtitleDownloadUrl !== '/launcher' ? formData.subtitleDownloadUrl : '',
                                  targetFileName: formData.targetFileName || '',
                                  targetRelativeDir: formData.targetRelativeDir || '.',
                                  defaultExeName: formData.defaultExeName || '',
                                  sortOrder: 0,
                                  detectFilesPresent: [],
                                  detectFilesAbsent: [],
                                  detectFileSizes: {},
                                }
                              : {
                                  key: nextIdx === 1 ? 'steam' : `variant-${nextIdx + 1}`,
                                  label: nextIdx === 1 ? 'Steam' : `Versiya ${nextIdx + 1}`,
                                  subtitleVersion: 'v1.0.0',
                                  subtitleSize: '',
                                  subtitleDownloadUrl: '',
                                  targetFileName: '',
                                  targetRelativeDir: formData.targetRelativeDir || '.',
                                  defaultExeName: formData.defaultExeName || '',
                                  sortOrder: nextIdx,
                                  detectFilesPresent: [],
                                  detectFilesAbsent: [],
                                  detectFileSizes: {},
                                };
                          setFormData({ ...formData, variants: [...current, newVariant] });
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#A3E635]/15 hover:bg-[#A3E635]/25 border border-[#A3E635]/40 text-[#A3E635] text-xs font-bold transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Variant qo‘shish</span>
                      </button>
                    </div>

                    {variantUploadError && (
                      <p className="text-xs text-red-400 font-medium">{variantUploadError}</p>
                    )}

                    {(formData.variants || []).length > 0 && (
                      <div className="space-y-3 pt-1">
                        {(formData.variants || []).map((variant, idx) => {
                          const updateVariant = (patch: Partial<SubtitleVariant>) => {
                            const next = [...(formData.variants || [])];
                            next[idx] = { ...next[idx], ...patch };
                            setFormData({ ...formData, variants: next });
                          };
                          const moveVariant = (dir: -1 | 1) => {
                            const list = [...(formData.variants || [])];
                            const target = idx + dir;
                            if (target < 0 || target >= list.length) return;
                            [list[idx], list[target]] = [list[target], list[idx]];
                            setFormData({ ...formData, variants: list });
                          };
                          const removeVariant = () => {
                            const list = (formData.variants || []).filter((_, i) => i !== idx);
                            setFormData({ ...formData, variants: list });
                          };

                          return (
                            <div
                              key={`${variant.key}-${idx}`}
                              className="p-3.5 rounded-xl bg-[#141821] border border-[#2A3245] space-y-3"
                            >
                              <div className="flex items-center justify-between gap-2 border-b border-[#2A3245] pb-2">
                                <span className="text-xs font-bold text-[#A3E635]">
                                  #{idx + 1} · {variant.label || variant.key || 'Yangi variant'}
                                </span>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => moveVariant(-1)}
                                    disabled={idx === 0}
                                    className="p-1 rounded-lg bg-[#0B0D12] border border-[#2A3245] text-gray-400 hover:text-white disabled:opacity-30 cursor-pointer"
                                    title="Yuqoriga"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => moveVariant(1)}
                                    disabled={idx === (formData.variants?.length || 0) - 1}
                                    className="p-1 rounded-lg bg-[#0B0D12] border border-[#2A3245] text-gray-400 hover:text-white disabled:opacity-30 cursor-pointer"
                                    title="Pastga"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={removeVariant}
                                    className="p-1 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                                    title="Variantni o‘chirish"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                                <div>
                                  <label className="block text-[10px] text-gray-400 mb-1">Kalit (key) *</label>
                                  <input
                                    type="text"
                                    placeholder="torrent / steam"
                                    value={variant.key}
                                    onChange={(e) => updateVariant({ key: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '') })}
                                    className="w-full px-2.5 py-2 rounded-lg bg-[#0B0D12] border border-[#2A3245] text-xs text-white font-mono"
                                  />
                                </div>
                                <div className="sm:col-span-2">
                                  <label className="block text-[10px] text-gray-400 mb-1">Ko‘rinadigan nomi (Label) *</label>
                                  <input
                                    type="text"
                                    placeholder="Torrent (igruha) / Steam"
                                    value={variant.label}
                                    onChange={(e) => updateVariant({ label: e.target.value })}
                                    className="w-full px-2.5 py-2 rounded-lg bg-[#0B0D12] border border-[#2A3245] text-xs text-white"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] text-gray-400 mb-1">Versiya</label>
                                  <input
                                    type="text"
                                    placeholder="v1.0.0"
                                    value={variant.subtitleVersion || ''}
                                    onChange={(e) => updateVariant({ subtitleVersion: e.target.value })}
                                    className="w-full px-2.5 py-2 rounded-lg bg-[#0B0D12] border border-[#2A3245] text-xs text-white font-mono"
                                  />
                                </div>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                <div>
                                  <label className="block text-[10px] text-gray-400 mb-1">Hajmi</label>
                                  <input
                                    type="text"
                                    placeholder="84.7 MB"
                                    value={variant.subtitleSize || ''}
                                    onChange={(e) => updateVariant({ subtitleSize: e.target.value })}
                                    className="w-full px-2.5 py-2 rounded-lg bg-[#0B0D12] border border-[#2A3245] text-xs text-white font-mono"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] text-gray-400 mb-1">Joylashtirish papkasi</label>
                                  <input
                                    type="text"
                                    placeholder="."
                                    value={variant.targetRelativeDir || ''}
                                    onChange={(e) => updateVariant({ targetRelativeDir: e.target.value })}
                                    className="w-full px-2.5 py-2 rounded-lg bg-[#0B0D12] border border-[#2A3245] text-xs text-white font-mono"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] text-gray-400 mb-1">Asosiy .exe (ixtiyoriy)</label>
                                  <input
                                    type="text"
                                    placeholder={formData.defaultExeName || 'Game.exe'}
                                    value={variant.defaultExeName || ''}
                                    onChange={(e) => updateVariant({ defaultExeName: e.target.value })}
                                    className="w-full px-2.5 py-2 rounded-lg bg-[#0B0D12] border border-[#2A3245] text-xs text-white font-mono"
                                  />
                                </div>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <div>
                                  <label className="block text-[10px] text-gray-400 mb-1">Nishon fayl nomi *</label>
                                  <input
                                    type="text"
                                    placeholder="BigFile_PC.d30, BigFile_PC.idx"
                                    value={variant.targetFileName || ''}
                                    onChange={(e) => updateVariant({ targetFileName: e.target.value })}
                                    className="w-full px-2.5 py-2 rounded-lg bg-[#0B0D12] border border-[#2A3245] text-xs text-white font-mono"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] text-gray-400 mb-1">Yuklab olish havolasi (URL) va fayl yuklash</label>
                                  <div className="flex gap-1.5">
                                    <input
                                      type="text"
                                      placeholder="https://drive.google.com/..."
                                      value={variant.subtitleDownloadUrl || ''}
                                      onChange={(e) => updateVariant({ subtitleDownloadUrl: toDirectDownloadUrl(e.target.value) })}
                                      className="flex-1 min-w-0 px-2.5 py-2 rounded-lg bg-[#0B0D12] border border-[#2A3245] text-xs text-white font-mono"
                                    />
                                    <label className="inline-flex items-center justify-center px-2.5 py-2 rounded-lg bg-[#1E2533] hover:bg-[#2A3245] border border-[#2A3245] text-xs font-semibold text-white cursor-pointer shrink-0">
                                      <UploadCloud className="w-3.5 h-3.5 text-[#A3E635]" />
                                      <input
                                        type="file"
                                        accept=".pak,.pc,.enc,.zip,.rar,.json,.txt"
                                        onChange={(e) => handleVariantFileUpload(idx, e)}
                                        disabled={uploadingVariantIdx === idx}
                                        className="sr-only"
                                      />
                                    </label>
                                  </div>
                                </div>
                              </div>

                              {/* Ixtiyoriy aniqlash qoidalari */}
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 border-t border-[#2A3245]/60">
                                <div>
                                  <label className="block text-[10px] text-gray-400 mb-1">Mavjud fayllar (vergul bilan)</label>
                                  <input
                                    type="text"
                                    placeholder="BigFile_PC.d29"
                                    value={(variant.detectFilesPresent || []).join(', ')}
                                    onChange={(e) =>
                                      updateVariant({
                                        detectFilesPresent: e.target.value
                                          .split(',')
                                          .map((s) => s.trim())
                                          .filter(Boolean),
                                      })
                                    }
                                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B0D12] border border-[#2A3245] text-[11px] text-white font-mono"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] text-gray-400 mb-1">Bo‘lmasligi kerak fayllar</label>
                                  <input
                                    type="text"
                                    placeholder="BigFile_PC.d27"
                                    value={(variant.detectFilesAbsent || []).join(', ')}
                                    onChange={(e) =>
                                      updateVariant({
                                        detectFilesAbsent: e.target.value
                                          .split(',')
                                          .map((s) => s.trim())
                                          .filter(Boolean),
                                      })
                                    }
                                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B0D12] border border-[#2A3245] text-[11px] text-white font-mono"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] text-gray-400 mb-1">Fayl hajmi qoidasi (JSON)</label>
                                  <input
                                    type="text"
                                    placeholder='{"BigFile_PC.idx": 10465049}'
                                    value={variantSizeRulesText[idx] ?? (variant.detectFileSizes && Object.keys(variant.detectFileSizes).length > 0 ? JSON.stringify(variant.detectFileSizes) : '')}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setVariantSizeRulesText((prev) => ({ ...prev, [idx]: val }));
                                      if (!val.trim()) {
                                        updateVariant({ detectFileSizes: {} });
                                        return;
                                      }
                                      try {
                                        const parsed = JSON.parse(val);
                                        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                                          updateVariant({ detectFileSizes: parsed });
                                        }
                                      } catch {}
                                    }}
                                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B0D12] border border-[#2A3245] text-[11px] text-white font-mono"
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* 5. Tizim talablari (PC) */}
              <div className="space-y-4 pt-4 border-t border-[#2A3245]">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-[#A3E635] uppercase tracking-wider flex items-center gap-2">
                    <Monitor className="w-3.5 h-3.5" />
                    <span>5. Tizim talablari (PC)</span>
                  </h4>
                  <span className="text-[11px] text-gray-400">
                    O‘yin sahifasidagi texnik talablar (har bir o‘yinga alohida kiritiladi)
                  </span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Minimal talablar */}
                  <div className="p-4 rounded-xl bg-[#0B0D12] border border-[#2A3245] space-y-3">
                    <div className="border-b border-[#2A3245] pb-2">
                      <span className="text-xs font-bold text-white flex items-center gap-1.5">
                        <Cpu className="w-3.5 h-3.5 text-gray-400" />
                        Minimal talablar
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-gray-400 mb-1">
                          Operatsion tizim (OS)
                        </label>
                        <input
                          type="text"
                          placeholder="Windows 7 / 8.1 / 10 (64-bit)"
                          value={formData.minimumRequirements?.os || ''}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              minimumRequirements: {
                                ...(prev.minimumRequirements || {
                                  os: '',
                                  processor: '',
                                  memory: '',
                                  graphics: '',
                                  directX: '',
                                  storage: ''
                                }),
                                os: e.target.value
                              }
                            }))
                          }
                          className="w-full px-3 py-2 rounded-xl bg-[#141821] border border-[#2A3245] text-xs text-white focus:outline-none focus:border-[#A3E635]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-gray-400 mb-1">
                          Protsessor (CPU)
                        </label>
                        <input
                          type="text"
                          placeholder="Intel Core i3-2100T / AMD FX 6100"
                          value={formData.minimumRequirements?.processor || ''}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              minimumRequirements: {
                                ...(prev.minimumRequirements || {
                                  os: '',
                                  processor: '',
                                  memory: '',
                                  graphics: '',
                                  directX: '',
                                  storage: ''
                                }),
                                processor: e.target.value
                              }
                            }))
                          }
                          className="w-full px-3 py-2 rounded-xl bg-[#141821] border border-[#2A3245] text-xs text-white focus:outline-none focus:border-[#A3E635]"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-gray-400 mb-1">
                            Operativ xotira (RAM)
                          </label>
                          <input
                            type="text"
                            placeholder="8 GB RAM"
                            value={formData.minimumRequirements?.memory || ''}
                            onChange={(e) =>
                              setFormData((prev) => ({
                                ...prev,
                                minimumRequirements: {
                                  ...(prev.minimumRequirements || {
                                    os: '',
                                    processor: '',
                                    memory: '',
                                    graphics: '',
                                    directX: '',
                                    storage: ''
                                  }),
                                  memory: e.target.value
                                }
                              }))
                            }
                            className="w-full px-3 py-2 rounded-xl bg-[#141821] border border-[#2A3245] text-xs text-white focus:outline-none focus:border-[#A3E635]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-gray-400 mb-1">
                            DirectX
                          </label>
                          <input
                            type="text"
                            placeholder="Versiya 11"
                            value={formData.minimumRequirements?.directX || ''}
                            onChange={(e) =>
                              setFormData((prev) => ({
                                ...prev,
                                minimumRequirements: {
                                  ...(prev.minimumRequirements || {
                                    os: '',
                                    processor: '',
                                    memory: '',
                                    graphics: '',
                                    directX: '',
                                    storage: ''
                                }),
                                directX: e.target.value
                              }
                            }))
                          }
                          className="w-full px-3 py-2 rounded-xl bg-[#141821] border border-[#2A3245] text-xs text-white focus:outline-none focus:border-[#A3E635]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-gray-400 mb-1">
                        Videokarta (GPU)
                      </label>
                      <input
                        type="text"
                        placeholder="GeForce GTX 650 Ti (2 GB) / Radeon HD 7750"
                        value={formData.minimumRequirements?.graphics || ''}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            minimumRequirements: {
                              ...(prev.minimumRequirements || {
                                os: '',
                                processor: '',
                                memory: '',
                                graphics: '',
                                directX: '',
                                storage: ''
                              }),
                              graphics: e.target.value
                            }
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#141821] border border-[#2A3245] text-xs text-white focus:outline-none focus:border-[#A3E635]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-gray-400 mb-1">
                        Bo‘sh disk maydoni (Storage)
                      </label>
                      <input
                        type="text"
                        placeholder="25 GB bo‘sh joy"
                        value={formData.minimumRequirements?.storage || ''}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            minimumRequirements: {
                              ...(prev.minimumRequirements || {
                                os: '',
                                processor: '',
                                memory: '',
                                graphics: '',
                                directX: '',
                                storage: ''
                              }),
                              storage: e.target.value
                            }
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#141821] border border-[#2A3245] text-xs text-white focus:outline-none focus:border-[#A3E635]"
                      />
                    </div>
                  </div>
                </div>

                {/* Tavsiya etilgan */}
                <div className="p-4 rounded-xl bg-[#0B0D12] border border-[#A3E635]/30 space-y-3 shadow-accent-glow/5">
                  <div className="border-b border-[#2A3245] pb-2">
                    <span className="text-xs font-bold text-[#A3E635] flex items-center gap-1.5">
                      <Cpu className="w-3.5 h-3.5 text-[#A3E635]" />
                      Tavsiya etilgan
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-gray-400 mb-1">
                        Operatsion tizim (OS)
                      </label>
                      <input
                        type="text"
                        placeholder="Windows 10 / 11 (64-bit)"
                        value={formData.recommendedRequirements?.os || ''}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            recommendedRequirements: {
                              ...(prev.recommendedRequirements || {
                                os: '',
                                processor: '',
                                memory: '',
                                graphics: '',
                                directX: '',
                                storage: ''
                              }),
                              os: e.target.value
                            }
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#141821] border border-[#2A3245] text-xs text-white focus:outline-none focus:border-[#A3E635]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-gray-400 mb-1">
                        Protsessor (CPU)
                      </label>
                      <input
                        type="text"
                        placeholder="Intel Core i5-3570K / AMD Ryzen 3 1300X"
                        value={formData.recommendedRequirements?.processor || ''}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            recommendedRequirements: {
                              ...(prev.recommendedRequirements || {
                                os: '',
                                processor: '',
                                memory: '',
                                graphics: '',
                                directX: '',
                                storage: ''
                              }),
                              processor: e.target.value
                            }
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#141821] border border-[#2A3245] text-xs text-white focus:outline-none focus:border-[#A3E635]"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-gray-400 mb-1">
                          Operativ xotira (RAM)
                        </label>
                        <input
                          type="text"
                          placeholder="16 GB RAM"
                          value={formData.recommendedRequirements?.memory || ''}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              recommendedRequirements: {
                                ...(prev.recommendedRequirements || {
                                  os: '',
                                  processor: '',
                                  memory: '',
                                  graphics: '',
                                  directX: '',
                                  storage: ''
                                }),
                                memory: e.target.value
                              }
                            }))
                          }
                          className="w-full px-3 py-2 rounded-xl bg-[#141821] border border-[#2A3245] text-xs text-white focus:outline-none focus:border-[#A3E635]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-gray-400 mb-1">
                          DirectX
                        </label>
                        <input
                          type="text"
                          placeholder="Versiya 11 yoki 12"
                          value={formData.recommendedRequirements?.directX || ''}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              recommendedRequirements: {
                                ...(prev.recommendedRequirements || {
                                  os: '',
                                  processor: '',
                                  memory: '',
                                  graphics: '',
                                  directX: '',
                                  storage: ''
                                }),
                                directX: e.target.value
                              }
                            }))
                          }
                          className="w-full px-3 py-2 rounded-xl bg-[#141821] border border-[#2A3245] text-xs text-white focus:outline-none focus:border-[#A3E635]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-gray-400 mb-1">
                        Videokarta (GPU)
                      </label>
                      <input
                        type="text"
                        placeholder="GeForce GTX 960 (4 GB) / Radeon R9 290"
                        value={formData.recommendedRequirements?.graphics || ''}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            recommendedRequirements: {
                              ...(prev.recommendedRequirements || {
                                os: '',
                                processor: '',
                                memory: '',
                                graphics: '',
                                directX: '',
                                storage: ''
                              }),
                              graphics: e.target.value
                            }
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#141821] border border-[#2A3245] text-xs text-white focus:outline-none focus:border-[#A3E635]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-gray-400 mb-1">
                        Bo‘sh disk maydoni (Storage)
                      </label>
                      <input
                        type="text"
                        placeholder="25 GB bo‘sh joy (SSD tavsiya etiladi)"
                        value={formData.recommendedRequirements?.storage || ''}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            recommendedRequirements: {
                              ...(prev.recommendedRequirements || {
                                os: '',
                                processor: '',
                                memory: '',
                                graphics: '',
                                directX: '',
                                storage: ''
                              }),
                              storage: e.target.value
                            }
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#141821] border border-[#2A3245] text-xs text-white focus:outline-none focus:border-[#A3E635]"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer Buttons */}
              <div className="pt-4 sm:pt-5 border-t border-[#2A3245] flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 sm:gap-3 sticky bottom-0 bg-[#141821] pb-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-3 sm:py-2.5 rounded-xl bg-[#1A1F2A] hover:bg-[#232938] text-gray-300 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 sm:py-2.5 rounded-xl bg-[#A3E635] text-[#0B0D12] font-black text-xs hover:bg-[#84CC16] shadow-accent-glow transition-all cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>{submitting ? 'Saqlanmoqda...' : isEditing ? 'O‘zgarishlarni saqlash' : 'O‘yinni qo‘shish'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* JSON Import Modal */}
      {isJsonModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-3xl sm:my-8 bg-[#141821] border border-[#2A3245] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[94dvh] sm:max-h-[90vh]">
            {/* Header */}
            <div className="p-4 sm:p-6 border-b border-[#2A3245] flex items-center justify-between gap-3 bg-[#0B0D12]/60">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 shrink-0 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-400 flex items-center justify-center">
                  <FileCode className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base sm:text-lg font-bold text-white">
                    JSON orqali o‘yin qo‘shish
                  </h3>
                  <p className="text-xs text-gray-400 hidden sm:block">
                    JSON faylni tashlang yoki kodini maydonga nusxalang (Paste)
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsJsonModalOpen(false)}
                className="p-2.5 sm:p-2 shrink-0 rounded-lg text-gray-400 hover:text-white hover:bg-[#1A202C] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-4 sm:p-6 space-y-5 overflow-y-auto flex-1">
              {/* File Dropzone / Selector */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragOver(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) handleJsonFileUpload(file);
                }}
                className={`relative border-2 border-dashed rounded-2xl p-6 text-center transition-all ${
                  isDragOver
                    ? 'border-[#A3E635] bg-[#A3E635]/5'
                    : 'border-[#2A3245] hover:border-gray-500 bg-[#0B0D12]/50'
                }`}
              >
                <input
                  type="file"
                  id="json-file-input"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      handleJsonFileUpload(file);
                      e.target.value = '';
                    }
                  }}
                />
                <label
                  htmlFor="json-file-input"
                  className="cursor-pointer flex flex-col items-center justify-center gap-2"
                >
                  <div className="w-12 h-12 rounded-2xl bg-[#141821] border border-[#2A3245] flex items-center justify-center text-sky-400">
                    <UploadCloud className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-xs sm:text-sm font-bold text-white hover:underline">
                      JSON faylni tanlash uchun bosing
                    </span>
                    <span className="text-xs text-gray-400 block mt-0.5">
                      yoki faylni shu yerga tortib tashlang (.json)
                    </span>
                  </div>
                </label>
              </div>

              {/* JSON Textarea */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-semibold text-gray-300">
                    Yoki JSON kodini shu yerga qo‘ying:
                  </label>
                  {jsonInput && (
                    <button
                      onClick={() => parseJsonContent('')}
                      className="py-1.5 text-rose-400 hover:text-rose-300 font-medium cursor-pointer"
                    >
                      Tozalash
                    </button>
                  )}
                </div>
                <textarea
                  rows={8}
                  value={jsonInput}
                  onChange={(e) => parseJsonContent(e.target.value)}
                  placeholder={`{\n  "title": "Hollow Knight",\n  "slug": "hollow-knight",\n  "cover": "...",\n  "developer": "Team Cherry",\n  "releaseYear": 2017,\n  "genres": ["Metroidvania", "Action"],\n  "subtitleStatus": "Tayyor"\n}`}
                  className="w-full p-3.5 rounded-xl bg-[#0B0D12] border border-[#2A3245] text-xs font-mono text-gray-200 placeholder-gray-600 focus:outline-none focus:border-[#A3E635] leading-relaxed resize-y"
                />
              </div>

              {/* Error Message */}
              {jsonError && (
                <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{jsonError}</span>
                </div>
              )}

              {/* Success / Parsed Preview */}
              {parsedGamesPreview.length > 0 && !jsonError && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#A3E635] uppercase tracking-wider flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Aniqlangan o‘yinlar ({parsedGamesPreview.length} ta):
                    </span>
                  </div>

                  <div className="space-y-2.5 max-h-56 overflow-y-auto">
                    {parsedGamesPreview.map((game, idx) => (
                      <div
                        key={idx}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl bg-[#0B0D12] border border-[#2A3245]"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {game.cardImage || game.cover ? (
                            <img
                              src={game.cardImage || game.cover}
                              alt={game.title}
                              className="w-14 h-9 object-cover rounded-lg border border-[#2A3245] shrink-0"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = '/images/logo_doppi.png';
                              }}
                            />
                          ) : (
                            <div className="w-14 h-9 rounded-lg bg-[#141821] border border-[#2A3245] flex items-center justify-center text-gray-500 shrink-0">
                              <Gamepad2 className="w-5 h-5" />
                            </div>
                          )}

                          <div className="min-w-0">
                            <h4 className="text-xs font-bold text-white truncate">
                              {game.title}
                              {game.releaseYear ? ` (${game.releaseYear})` : ''}
                            </h4>
                            <div className="flex flex-wrap items-center gap-x-2 mt-0.5 text-[11px] text-gray-400">
                              <span>{game.developer || 'Noma‘lum studiya'}</span>
                              <span>•</span>
                              <span className="text-emerald-400 font-medium">
                                {game.subtitleStatus}
                              </span>
                              <span>•</span>
                              <span className="font-mono text-gray-500">/{game.slug}</span>
                            </div>
                          </div>
                        </div>

                        {/* Open in form button */}
                        {parsedGamesPreview.length === 1 && (
                          <button
                            onClick={() => handleOpenInFormEditor(game)}
                            className="px-3 py-2.5 sm:py-1.5 rounded-lg bg-[#141821] hover:bg-[#1E2533] text-gray-300 hover:text-white border border-[#2A3245] text-xs font-semibold shrink-0 cursor-pointer transition-colors"
                            title="Maydonlarni shaklda ko‘rish va tahrirlash"
                          >
                            Formada ko‘rish
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-4 sm:p-6 border-t border-[#2A3245] flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0B0D12]/60">
              <span className="text-xs text-gray-400">
                {parsedGamesPreview.length > 0
                  ? `${parsedGamesPreview.length} ta o‘yin saqlashga tayyor`
                  : 'Saqlash uchun to‘g‘ri formatdagi JSON kiriting'}
              </span>

              <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsJsonModalOpen(false)}
                  className="px-4 py-2.5 sm:py-2 rounded-xl bg-[#1A1F2A] hover:bg-[#232938] text-gray-300 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Bekor qilish
                </button>

                <button
                  type="button"
                  disabled={parsedGamesPreview.length === 0 || jsonSubmitting}
                  onClick={handleDirectSaveJsonGames}
                  className="inline-flex items-center justify-center gap-2 px-3 sm:px-5 py-2.5 sm:py-2 rounded-xl bg-[#A3E635] text-[#0B0D12] font-black text-xs
 hover:bg-[#84CC16] shadow-accent-glow transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Save className="w-4 h-4" />
                  <span>
                    {jsonSubmitting
                      ? 'Saqlanmoqda...'
                      : `Bazaga Saqlash (${parsedGamesPreview.length})`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

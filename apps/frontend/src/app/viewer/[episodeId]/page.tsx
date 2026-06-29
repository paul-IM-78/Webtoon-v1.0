"use client";

import React, { useState, useEffect } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { ChevronLeft, MoreVertical, Share2, Heart } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import PaymentModal from '@/components/PaymentModal';
import { useI18n } from '@/i18n/I18nProvider';
import { apiUrl } from '@/lib/api';
import { authHeaders, getAuthSession } from '@/lib/auth';

const RECENT_EPISODES_STORAGE_KEY = 'ktoon.recentEpisodes';

interface RecentEpisodeRecord {
  seriesId: string;
  episodeId: string;
  scrollPosition: number;
  updatedAt: string;
}

type RecentEpisodeStore = Record<string, RecentEpisodeRecord>;

function saveRecentEpisode(
  seriesId: string,
  episodeId: string,
  scrollPosition: number,
) {
  if (typeof window === 'undefined') return;

  try {
    const raw = window.localStorage.getItem(RECENT_EPISODES_STORAGE_KEY);
    const store = raw ? (JSON.parse(raw) as RecentEpisodeStore) : {};
    store[seriesId] = {
      seriesId,
      episodeId,
      scrollPosition,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(
      RECENT_EPISODES_STORAGE_KEY,
      JSON.stringify(store),
    );
  } catch {
    window.localStorage.removeItem(RECENT_EPISODES_STORAGE_KEY);
  }
}

export default function WebtoonViewerPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useI18n();
  // Using unwrapped params for Next.js 14- compat; Next 15 may require awaiting params.
  // We'll safely fallback to empty string if not available.
  const episodeId = params?.episodeId as string || '1';
  const seriesId = searchParams.get('seriesId') || '1';
  const resumePosition = Number(searchParams.get('resume') ?? 0);
  
  const [isNavVisible, setIsNavVisible] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);

  const [images, setImages] = useState<string[]>([]);
  const [episodeTitle, setEpisodeTitle] = useState('');
  const [imageSource, setImageSource] = useState('');
  const [isImageFallback, setIsImageFallback] = useState(false);
  const [isLoadingImages, setIsLoadingImages] = useState(true);

  // Fetch episode data
  useEffect(() => {
    const fetchEpisode = async () => {
      setIsLoadingImages(true);
      try {
        const authSession = getAuthSession();
        const res = await fetch(apiUrl(`/webtoons/${seriesId}/episodes/${episodeId}`), {
          headers: authHeaders(authSession),
        });
        if (res.ok) {
          const data = await res.json();
          setImages(data.images || []);
          setEpisodeTitle(data.title);
          setImageSource(data.imageSource || '');
          setIsImageFallback(Boolean(data.isFallback));
        }
      } catch (error) {
        console.error("Failed to fetch episode", error);
      } finally {
        setIsLoadingImages(false);
      }
    };
    fetchEpisode();
  }, [episodeId, seriesId]);

  useEffect(() => {
    if (isLoadingImages || !resumePosition || resumePosition <= 0) return;

    const timeoutId = window.setTimeout(() => {
      window.scrollTo({ top: resumePosition, behavior: 'smooth' });
    }, 150);

    return () => window.clearTimeout(timeoutId);
  }, [isLoadingImages, resumePosition]);

  useEffect(() => {
    saveRecentEpisode(seriesId, episodeId, 0);
  }, [episodeId, seriesId]);

  // Handle Scroll to hide/show navbar and save history
  useEffect(() => {
    let timeoutId: NodeJS.Timeout;

    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      
      if (currentScrollY < 50) {
        setIsNavVisible(true);
      } else if (currentScrollY > lastScrollY) {
        setIsNavVisible(false); // scrolling down
      } else {
        setIsNavVisible(true); // scrolling up
      }
      
      setLastScrollY(currentScrollY);

      // Save Read History (Debounced)
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        saveRecentEpisode(seriesId, episodeId, currentScrollY);

        const authSession = getAuthSession();
        if (!authSession) return;

        fetch(apiUrl('/webtoons/history/me'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...authHeaders(authSession),
          },
          body: JSON.stringify({
            episodeId: episodeId,
            scrollPosition: currentScrollY,
          })
        }).catch(err => console.error('Failed to save history', err));
      }, 1000);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      clearTimeout(timeoutId);
    };
  }, [lastScrollY, episodeId, seriesId]);

  const handlePaymentSuccess = () => {
    // Add logic to fetch next episode or unlock the blurred portion
    setTimeout(() => {
        router.push(`/viewer/${Number(episodeId) + 1}?seriesId=${seriesId}`);
    }, 500);
  };

  return (
    <main className="min-h-screen bg-black text-white relative">
      
      {/* Scroll-reactive Top Navigation Bar */}
      <AnimatePresence>
        {isNavVisible && (
          <motion.div
            initial={{ y: -100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -100, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed top-0 inset-x-0 h-16 bg-black/80 backdrop-blur-md border-b border-white/10 z-40 flex items-center justify-between px-4"
          >
            <div className="flex items-center gap-4">
              <button onClick={() => router.back()} className="p-2 hover:bg-white/10 rounded-full transition-colors">
                <ChevronLeft className="w-6 h-6" />
              </button>
              <div>
                <p className="text-xs text-primary font-bold">
                  {t("viewer.original")}
                </p>
                <h1 className="text-sm font-semibold truncate max-w-[200px]">
                  {episodeTitle ||
                    `${t("viewer.episodePrefix")} ${episodeId}${t("viewer.episodeSuffix")}`}
                </h1>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <button className="p-2 hover:bg-white/10 rounded-full transition-colors">
                <Heart className="w-5 h-5" />
              </button>
              <button className="p-2 hover:bg-white/10 rounded-full transition-colors">
                <Share2 className="w-5 h-5" />
              </button>
              <button className="p-2 hover:bg-white/10 rounded-full transition-colors">
                <MoreVertical className="w-5 h-5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Webtoon Content */}
      <div className="w-full max-w-2xl mx-auto flex flex-col min-h-screen bg-neutral-900">
        {isImageFallback && (
          <div className="mt-16 border-b border-warning/20 bg-warning/10 px-4 py-3 text-center text-xs text-warning">
            {t("viewer.imageFallback")}
          </div>
        )}

        {!isImageFallback && imageSource && (
          <div className="sr-only">Image source: {imageSource}</div>
        )}

        {isLoadingImages ? (
          <div className="pt-20 px-4 space-y-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-[560px] w-full animate-pulse rounded bg-neutral-800"
              />
            ))}
          </div>
        ) : images.length > 0 ? (
          images.map((src, idx) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={src}
              src={src}
              alt={`${episodeTitle || `${t("viewer.episodePrefix")} ${episodeId}${t("viewer.episodeSuffix")}`} ${idx + 1}${t("viewer.pageSuffix")}`}
              className="w-full h-auto object-cover select-none"
              loading={idx < 2 ? 'eager' : 'lazy'}
            />
          ))
        ) : (
          <div className="flex min-h-[60vh] items-center justify-center px-4 pt-20 text-center text-sm text-white/50">
            {t("viewer.emptyImages")}
          </div>
        )}

        {/* End of episode / Paywall Section */}
        <div className="relative py-32 flex flex-col items-center justify-center bg-gradient-to-t from-black via-black to-transparent mt-[-150px] z-10 px-4 pb-40">
          <div className="w-full max-w-md h-px bg-white/10 mb-12" />
          
          <div className="bg-surface/50 border border-white/10 p-8 rounded-3xl backdrop-blur-md text-center max-w-sm w-full">
             <div className="w-12 h-12 bg-primary/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-xl">✨</span>
             </div>
             <h3 className="text-xl font-bold mb-2 text-white">
               {t("viewer.enjoyedTitle")}
             </h3>
             <p className="text-white/60 text-sm mb-8">
               {t("viewer.enjoyedBody")}
             </p>

             <button
               onClick={() => setIsPaymentOpen(true)}
               className="w-full bg-primary hover:bg-primary/90 text-white font-bold py-4 px-6 rounded-2xl transition-all shadow-[0_0_20px_rgba(var(--primary),0.3)] hover:scale-[1.02] active:scale-95 flex items-center justify-center gap-2"
             >
               {t("viewer.nextEpisode")} <span className="bg-black/20 px-2 py-1 rounded-lg text-xs ml-2 font-black border border-white/10">3 KTN</span>
             </button>
          </div>
        </div>
      </div>

      {/* Payment Modal */}
      <PaymentModal 
        isOpen={isPaymentOpen}
        onClose={() => setIsPaymentOpen(false)}
        onSuccess={handlePaymentSuccess}
        episodeId={episodeId}
        episodeTitle={`${t("viewer.episodePrefix")} ${Number(episodeId) + 1}${t("viewer.episodeSuffix")} (${t("viewer.preview")})`}
        priceKtn={3}
      />

    </main>
  );
}

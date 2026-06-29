"use client";

import { useEffect } from "react";
import {
  X,
  Coins,
  CreditCard,
  Shield,
  ArrowRight,
  Zap,
} from "lucide-react";
import type { EpisodeItem } from "@/lib/webtoonFallbackData";

interface Props {
  episode: EpisodeItem | null;
  balance: number;
  isOpen: boolean;
  onClose: () => void;
  onConfirmKtn: (episode: EpisodeItem) => void;
}

export default function PaymentBottomSheet({
  episode,
  balance,
  isOpen,
  onClose,
  onConfirmKtn,
}: Props) {
  // Prevent body scroll when sheet is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (!episode) return null;

  const remaining = balance - episode.priceKtn;
  const canAfford = remaining >= 0;

  return (
    <>
      {/* ── Backdrop ── */}
      <div
        className={`fixed inset-0 z-50 bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${
          isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
        onClick={onClose}
      />

      {/* ── Bottom Sheet ── */}
      <div
        className={`fixed bottom-0 left-0 right-0 z-50 transition-transform duration-400 ease-out ${
          isOpen ? "translate-y-0" : "translate-y-full"
        }`}
      >
        <div className="max-w-lg mx-auto bg-surface border-t border-x border-white/10 rounded-t-2xl shadow-2xl">
          {/* Handle Bar */}
          <div className="flex justify-center pt-3 pb-1">
            <div className="w-10 h-1 bg-white/15 rounded-full" />
          </div>

          {/* Header */}
          <div className="flex items-center justify-between px-5 pb-3">
            <h3 className="text-base font-bold text-foreground">
              에피소드 구매
            </h3>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/5 text-muted hover:text-foreground transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-5 pb-6">
            {/* ── Episode Info Card ── */}
            <div className="bg-background/50 rounded-xl p-4 border border-white/5 mb-5">
              <p className="text-sm font-semibold text-foreground mb-3">
                {episode.title}
              </p>

              <div className="space-y-2.5">
                {/* Price */}
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted">결제 금액</span>
                  <div className="flex items-center gap-1">
                    <Coins className="w-3.5 h-3.5 text-secondary" />
                    <span className="text-sm font-bold text-secondary">
                      {episode.priceKtn.toFixed(1)} KTN
                    </span>
                  </div>
                </div>

                <div className="h-px bg-white/5" />

                {/* Current Balance */}
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted">현재 잔액</span>
                  <span className="text-sm font-medium text-foreground">
                    {balance.toFixed(1)} KTN
                  </span>
                </div>

                <div className="h-px bg-white/5" />

                {/* Remaining */}
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted">결제 후 잔액</span>
                  <span
                    className={`text-sm font-bold ${
                      canAfford ? "text-foreground" : "text-danger"
                    }`}
                  >
                    {canAfford
                      ? `${remaining.toFixed(1)} KTN`
                      : "잔액 부족"}
                  </span>
                </div>
              </div>
            </div>

            {/* ── Primary CTA: KTN 결제 ── */}
            <button
              onClick={() => {
                if (canAfford) onConfirmKtn(episode);
              }}
              disabled={!canAfford}
              className={`w-full flex items-center justify-center gap-2 py-3.5 rounded-xl font-bold text-sm transition-all mb-3 ${
                canAfford
                  ? "bg-gradient-to-r from-secondary/90 to-secondary text-background shadow-lg shadow-secondary/25 hover:shadow-secondary/40 hover:scale-[1.01] active:scale-[0.99]"
                  : "bg-surface-light text-muted/50 cursor-not-allowed"
              }`}
            >
              <Zap className="w-4 h-4" />
              KTN으로 즉시 결제하기
              <ArrowRight className="w-4 h-4" />
            </button>

            {/* ── Secondary CTA: 다른 수단 ── */}
            <button className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-medium text-muted border border-white/10 hover:border-white/20 hover:text-foreground hover:bg-white/[0.02] transition-all">
              <CreditCard className="w-4 h-4" />
              다른 수단 (신용카드 / PIX 등)
            </button>

            {/* Security note */}
            <div className="flex items-center justify-center gap-1.5 mt-4">
              <Shield className="w-3 h-3 text-muted/40" />
              <span className="text-[10px] text-muted/40">
                Solana 블록체인으로 안전하게 처리됩니다
              </span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

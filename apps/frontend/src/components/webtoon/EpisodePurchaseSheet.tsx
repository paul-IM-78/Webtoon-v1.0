"use client";

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  Coins,
  CreditCard,
  Loader2,
  Shield,
  X,
} from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import { apiUrl } from "@/lib/api";
import { authHeaders, getAuthSession } from "@/lib/auth";

type PaymentMethod = "KTN" | "CARD" | "CASH";
type PurchaseStatus = "IDLE" | "PROCESSING" | "SUCCESS" | "PENDING" | "ERROR";

export interface PurchaseEpisode {
  id: string;
  seriesId?: string;
  title?: string;
  episodeNumber?: number;
  number?: number;
  accessType?: string;
  priceKtn?: string | number | null;
  priceFiat?: string | number | null;
  purchased?: boolean;
  isPurchased?: boolean;
}

interface EpisodePurchaseSheetProps {
  open: boolean;
  episode: PurchaseEpisode | null;
  onClose: () => void;
  onPurchased?: (episodeId: string) => void;
  onPending?: (paymentId: string) => void;
  onRedirect?: (checkoutUrl: string) => void;
}

interface PurchaseResponse {
  success?: boolean;
  data?: {
    payment?: {
      id: string;
      status?: string;
      method?: PaymentMethod;
      amount?: string | number;
    };
    checkoutUrl?: string | null;
    clientSecret?: string | null;
    pix?: {
      key: string;
      receiverName: string | null;
      reference: string;
    } | null;
  };
  message?: string;
}

function toNumber(value: string | number | null | undefined) {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatEpisodeLabel(episode: PurchaseEpisode | null) {
  if (!episode) return "";
  const number = episode.episodeNumber ?? episode.number;
  return number ? `EP ${number}` : "";
}

function formatPrice(
  episode: PurchaseEpisode | null,
  method: PaymentMethod,
  t: (key: string) => string,
) {
  if (!episode) return t("payment.priceConfirmedAfterSubmit");

  if (method === "KTN") {
    const priceKtn = toNumber(episode.priceKtn);
    return priceKtn > 0
      ? `${priceKtn.toLocaleString()} KTN`
      : t("payment.priceConfirmedAfterSubmit");
  }

  const priceFiat = toNumber(episode.priceFiat);
  return priceFiat > 0
    ? `$${priceFiat.toFixed(2)}`
    : t("payment.priceConfirmedAfterSubmit");
}

export default function EpisodePurchaseSheet({
  open,
  episode,
  onClose,
  onPurchased,
  onPending,
  onRedirect,
}: EpisodePurchaseSheetProps) {
  const { t } = useI18n();
  const [method, setMethod] = useState<PaymentMethod>("KTN");
  const [status, setStatus] = useState<PurchaseStatus>("IDLE");
  const [errorMessage, setErrorMessage] = useState("");
  const [pendingPaymentId, setPendingPaymentId] = useState("");
  const [pixReference, setPixReference] = useState("");

  const isAlreadyPurchased = Boolean(episode?.purchased || episode?.isPurchased);
  const priceLabel = useMemo(
    () => formatPrice(episode, method, t),
    [episode, method, t],
  );

  useEffect(() => {
    if (!open) return;
    setStatus(isAlreadyPurchased ? "SUCCESS" : "IDLE");
    setErrorMessage("");
    setPendingPaymentId("");
    setPixReference("");
  }, [isAlreadyPurchased, open, episode?.id]);

  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }

    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const closeIfIdle = () => {
    if (status === "PROCESSING") return;
    onClose();
  };

  const purchaseEpisode = async () => {
    if (!episode) return;

    if (isAlreadyPurchased) {
      onPurchased?.(episode.id);
      onClose();
      return;
    }

    const authSession = getAuthSession();
    if (!authSession) {
      setStatus("ERROR");
      setErrorMessage(t("payment.authRequired"));
      return;
    }

    setStatus("PROCESSING");
    setErrorMessage("");
    setPendingPaymentId("");
    setPixReference("");

    try {
      const response = await fetch(apiUrl("/payments/purchase/me"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders(authSession),
        },
        body: JSON.stringify({
          episodeId: episode.id,
          method,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as PurchaseResponse;

      if (!response.ok) {
        const message = payload.message || t("payment.requestFailed");
        if (message.toLowerCase().includes("already purchased")) {
          setStatus("SUCCESS");
          onPurchased?.(episode.id);
          return;
        }
        throw new Error(message);
      }

      const payment = payload.data?.payment;
      const paymentId = payment?.id ?? "";

      if (payload.data?.checkoutUrl) {
        setStatus("PENDING");
        onRedirect?.(payload.data.checkoutUrl);
        window.location.assign(payload.data.checkoutUrl);
        return;
      }

      if (payment?.status === "COMPLETED") {
        setStatus("SUCCESS");
        window.setTimeout(() => {
          onPurchased?.(episode.id);
          onClose();
        }, 900);
        return;
      }

      setStatus("PENDING");
      setPendingPaymentId(paymentId);
      setPixReference(payload.data?.pix?.reference ?? paymentId);
      if (paymentId) onPending?.(paymentId);
    } catch (error) {
      console.error(error);
      setStatus("ERROR");
      setErrorMessage(
        error instanceof Error ? error.message : t("payment.genericError"),
      );
    }
  };

  return (
    <AnimatePresence>
      {open && episode && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={closeIfIdle}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="episode-purchase-title"
            initial={{ y: 36, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 36, opacity: 0, scale: 0.98 }}
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-t-2xl border border-white/10 bg-surface shadow-2xl sm:rounded-2xl"
          >
            <div className="flex justify-center pb-1 pt-3 sm:hidden">
              <div className="h-1 w-10 rounded-full bg-white/15" />
            </div>

            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                  {formatEpisodeLabel(episode)}
                </p>
                <h3
                  id="episode-purchase-title"
                  className="text-lg font-black text-foreground"
                >
                  {t("payment.purchaseEpisode")}
                </h3>
              </div>
              {status !== "PROCESSING" && (
                <button
                  type="button"
                  onClick={onClose}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-muted transition hover:bg-white/5 hover:text-foreground"
                  aria-label={t("payment.close")}
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="px-5 py-5">
              <div className="mb-5 rounded-xl border border-white/10 bg-background/70 p-4">
                <p className="mb-3 text-sm font-bold text-foreground">
                  {episode.title || t("payment.purchaseEpisode")}
                </p>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted">{t("payment.amount")}</span>
                  <span className="font-black text-foreground">{priceLabel}</span>
                </div>
                <p className="mt-2 text-[11px] text-muted/70">
                  {t("payment.priceVerifiedAfterSubmit")}
                </p>
              </div>

              {status === "IDLE" && (
                <>
                  <p className="mb-2 text-xs font-bold text-muted">
                    {t("payment.selectMethod")}
                  </p>
                  <div className="mb-5 grid grid-cols-3 gap-2">
                    <MethodButton
                      active={method === "KTN"}
                      icon={<Coins className="h-4 w-4" />}
                      label="KTN"
                      onClick={() => setMethod("KTN")}
                    />
                    <MethodButton
                      active={method === "CARD"}
                      icon={<CreditCard className="h-4 w-4" />}
                      label={t("payment.card")}
                      onClick={() => setMethod("CARD")}
                    />
                    <MethodButton
                      active={method === "CASH"}
                      icon={<Banknote className="h-4 w-4" />}
                      label={t("payment.cashPix")}
                      onClick={() => setMethod("CASH")}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={purchaseEpisode}
                    className="flex h-12 w-full items-center justify-center rounded-xl bg-primary px-4 text-sm font-black text-white transition hover:bg-primary/90"
                  >
                    {method === "KTN" && t("payment.payWithKtn")}
                    {method === "CARD" && t("payment.payWithCard")}
                    {method === "CASH" && t("payment.payWithCashPix")}
                  </button>
                </>
              )}

              {status === "PROCESSING" && (
                <div className="flex flex-col items-center py-8 text-center">
                  <Loader2 className="mb-5 h-12 w-12 animate-spin text-primary" />
                  <h4 className="mb-2 text-lg font-bold text-foreground">
                    {t("payment.processingTitle")}
                  </h4>
                  <p className="text-sm text-muted">
                    {t("payment.processingBody")}
                  </p>
                </div>
              )}

              {status === "SUCCESS" && (
                <div className="flex flex-col items-center py-8 text-center">
                  <CheckCircle2 className="mb-5 h-12 w-12 text-success" />
                  <h4 className="mb-2 text-xl font-black text-foreground">
                    {isAlreadyPurchased
                      ? t("payment.alreadyPurchased")
                      : t("payment.successTitle")}
                  </h4>
                  <p className="text-sm text-muted">
                    {t("payment.successBody")}
                  </p>
                </div>
              )}

              {status === "PENDING" && (
                <div className="rounded-xl border border-secondary/20 bg-secondary/10 p-4 text-sm">
                  <div className="mb-2 flex items-center gap-2 font-bold text-secondary">
                    <AlertCircle className="h-4 w-4" />
                    {method === "CARD"
                      ? t("payment.redirecting")
                      : t("payment.pendingTitle")}
                  </div>
                  <p className="text-muted">
                    {method === "CARD"
                      ? t("payment.redirectingBody")
                      : t("payment.pendingBody")}
                  </p>
                  {(pixReference || pendingPaymentId) && (
                    <p className="mt-3 break-all rounded-lg bg-background/70 p-3 text-xs text-foreground">
                      {pixReference || pendingPaymentId}
                    </p>
                  )}
                </div>
              )}

              {status === "ERROR" && (
                <div className="rounded-xl border border-red-400/25 bg-red-500/10 p-4 text-sm">
                  <div className="mb-2 flex items-center gap-2 font-bold text-red-300">
                    <AlertCircle className="h-4 w-4" />
                    {t("payment.failedTitle")}
                  </div>
                  <p className="mb-4 text-red-200/85">{errorMessage}</p>
                  <button
                    type="button"
                    onClick={() => setStatus("IDLE")}
                    className="h-10 w-full rounded-xl border border-white/10 bg-white/10 text-sm font-bold text-foreground transition hover:bg-white/15"
                  >
                    {t("common.retry")}
                  </button>
                </div>
              )}

              <div className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-muted/55">
                <Shield className="h-3.5 w-3.5" />
                {t("payment.secureNotice")}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function MethodButton({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex h-12 min-w-0 items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-bold transition ${
        active
          ? "border-primary/50 bg-primary/15 text-primary"
          : "border-white/10 bg-background text-muted hover:text-foreground"
      }`}
    >
      {icon}
      <span className="truncate">{label}</span>
    </button>
  );
}

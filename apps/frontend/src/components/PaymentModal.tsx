"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useWallet } from "@solana/wallet-adapter-react";
import {
  AlertCircle,
  CheckCircle2,
  Coins,
  CreditCard,
  Loader2,
  X,
} from "lucide-react";
import { useTokenBalance } from "@/hooks/useTokenBalance";
import { useI18n } from "@/i18n/I18nProvider";
import { apiUrl } from "@/lib/api";
import { authHeaders, getAuthSession } from "@/lib/auth";

const KTN_MINT_ADDRESS =
  process.env.NEXT_PUBLIC_KTN_MINT_ADDRESS ||
  "KTN99S9Y9S9Y9S9Y9S9Y9S9Y9S9Y9S9Y9S9Y9S9Y9";

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  episodeId: string;
  episodeTitle: string;
  priceKtn: number;
}

type PaymentStatus = "IDLE" | "PROCESSING" | "SUCCESS" | "ERROR";
type PaymentMethod = "KTN" | "CARD";

export default function PaymentModal({
  isOpen,
  onClose,
  onSuccess,
  episodeId,
  episodeTitle,
  priceKtn,
}: PaymentModalProps) {
  const { connected } = useWallet();
  const { t } = useI18n();
  const { data: tokenData } = useTokenBalance(KTN_MINT_ADDRESS);
  const ktnBalance = parseFloat(tokenData?.balance?.replace(/,/g, "") || "0");
  const [status, setStatus] = useState<PaymentStatus>("IDLE");
  const [errorMessage, setErrorMessage] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("KTN");

  const handlePayment = async () => {
    const authSession = getAuthSession();
    if (!authSession) {
      setErrorMessage(t("payment.authRequired"));
      setStatus("ERROR");
      return;
    }

    if (paymentMethod === "KTN" && !connected) {
      setErrorMessage(t("payment.walletRequired"));
      setStatus("ERROR");
      return;
    }

    setStatus("PROCESSING");

    try {
      const response = await fetch(apiUrl("/payments/purchase/me"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders(authSession),
        },
        body: JSON.stringify({
          episodeId,
          method: paymentMethod,
        }),
      });

      if (!response.ok) {
        const errorData = (await response.json().catch(() => ({}))) as {
          message?: string;
        };
        throw new Error(errorData.message || t("payment.requestFailed"));
      }

      const payload = (await response.json()) as {
        data?: {
          payment?: { status?: string };
          checkoutUrl?: string | null;
        };
      };

      if (payload.data?.checkoutUrl) {
        window.location.assign(payload.data.checkoutUrl);
        return;
      }

      if (payload.data?.payment?.status !== "COMPLETED") {
        throw new Error(t("payment.externalPending"));
      }

      setStatus("SUCCESS");

      setTimeout(() => {
        onSuccess();
        onClose();
        setTimeout(() => setStatus("IDLE"), 500);
      }, 1400);
    } catch (error) {
      console.error(error);
      setErrorMessage(
        error instanceof Error ? error.message : t("payment.genericError"),
      );
      setStatus("ERROR");
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={status !== "PROCESSING" ? onClose : undefined}
        >
          <motion.div
            initial={{ scale: 0.96, opacity: 0, y: 18 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.96, opacity: 0, y: 18 }}
            onClick={(event) => event.stopPropagation()}
            className="relative w-full max-w-md overflow-hidden rounded-2xl border border-white/10 bg-surface/95 p-6 shadow-2xl md:p-8"
          >
            {status !== "PROCESSING" && (
              <button
                type="button"
                onClick={onClose}
                className="absolute right-4 top-4 text-white/45 transition hover:text-white"
                aria-label={t("payment.close")}
              >
                <X className="h-5 w-5" />
              </button>
            )}

            {status === "IDLE" && (
              <div className="text-center">
                <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full border border-primary/20 bg-primary/10">
                  <span className="text-2xl font-black text-primary">K</span>
                </div>
                <h3 className="mb-2 text-2xl font-bold text-white">
                  {t("payment.purchaseEpisode")}
                </h3>
                <p className="mb-5 text-sm text-white/60">
                  <span className="font-semibold text-white/80">
                    {episodeTitle}
                  </span>
                </p>

                <div className="mb-5 grid grid-cols-2 gap-2">
                  <MethodButton
                    active={paymentMethod === "KTN"}
                    onClick={() => setPaymentMethod("KTN")}
                    icon={<Coins className="h-4 w-4" />}
                    label="KTN"
                  />
                  <MethodButton
                    active={paymentMethod === "CARD"}
                    onClick={() => setPaymentMethod("CARD")}
                    icon={<CreditCard className="h-4 w-4" />}
                    label={t("payment.card")}
                  />
                </div>

                <div className="mb-6 rounded-lg border border-white/10 bg-white/5 p-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-white/60">{t("payment.amount")}</span>
                    <span className="font-bold text-white">
                      {paymentMethod === "KTN"
                        ? `${priceKtn} KTN`
                        : `$${(priceKtn * 0.12).toFixed(2)}`}
                    </span>
                  </div>
                  {paymentMethod === "KTN" && (
                    <div className="mt-3 flex items-center justify-between text-xs">
                      <span className="text-white/45">{t("payment.balance")}</span>
                      <span
                        className={
                          ktnBalance >= priceKtn
                            ? "font-bold text-green-400"
                            : "font-bold text-red-400"
                        }
                      >
                        {ktnBalance.toLocaleString()} KTN
                      </span>
                    </div>
                  )}
                </div>

                {paymentMethod === "KTN" && ktnBalance < priceKtn && (
                  <div className="mb-4 flex items-center gap-2 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-left text-xs text-red-300">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    {t("payment.insufficient")}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handlePayment}
                  disabled={paymentMethod === "KTN" && ktnBalance < priceKtn}
                  className="w-full rounded-lg bg-primary py-4 font-bold text-white shadow-lg shadow-primary/20 transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:bg-white/10"
                >
                  {paymentMethod === "CARD"
                    ? t("payment.payWithCard")
                    : t("payment.payWithKtn")}
                </button>
              </div>
            )}

            {status === "PROCESSING" && (
              <div className="flex flex-col items-center py-10 text-center">
                <Loader2 className="mb-6 h-14 w-14 animate-spin text-primary" />
                <h3 className="mb-2 text-xl font-bold text-white">
                  {t("payment.processingTitle")}
                </h3>
                <p className="text-sm text-white/60">
                  {t("payment.processingBody")}
                </p>
              </div>
            )}

            {status === "SUCCESS" && (
              <div className="flex flex-col items-center py-10 text-center">
                <CheckCircle2 className="mb-6 h-14 w-14 text-green-400" />
                <h3 className="mb-2 text-2xl font-bold text-white">
                  {t("payment.successTitle")}
                </h3>
                <p className="text-sm text-white/60">
                  {t("payment.successBody")}
                </p>
              </div>
            )}

            {status === "ERROR" && (
              <div className="flex flex-col items-center py-8 text-center">
                <AlertCircle className="mb-6 h-14 w-14 text-red-400" />
                <h3 className="mb-2 text-xl font-bold text-white">
                  {t("payment.failedTitle")}
                </h3>
                <p className="mb-6 max-w-[280px] text-sm text-red-300/85">
                  {errorMessage}
                </p>
                <button
                  type="button"
                  onClick={() => setStatus("IDLE")}
                  className="w-full rounded-lg border border-white/10 bg-white/10 py-3 font-bold text-white transition hover:bg-white/20"
                >
                  {t("common.retry")}
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function MethodButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center justify-center gap-2 rounded-lg border py-3 text-sm font-bold transition ${
        active
          ? "border-primary/45 bg-primary/15 text-primary"
          : "border-white/10 bg-white/5 text-white/55 hover:bg-white/10"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

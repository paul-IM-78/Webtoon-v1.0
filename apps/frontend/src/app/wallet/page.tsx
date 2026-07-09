"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { motion } from "framer-motion";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Copy,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import bs58 from "bs58";
import GlobalNavigationBar from "@/components/GlobalNavigationBar";
import { useTokenBalance } from "@/hooks/useTokenBalance";
import { useI18n } from "@/i18n/I18nProvider";
import { apiUrl } from "@/lib/api";
import { saveAuthSession, type AuthRole, type AuthSession } from "@/lib/auth";

const KTN_MINT_ADDRESS =
  process.env.NEXT_PUBLIC_KTN_MINT_ADDRESS ||
  "KTN99S9Y9S9Y9S9Y9S9Y9S9Y9S9Y9S9Y9S9Y9S9Y9";
const IS_DEV = process.env.NODE_ENV !== "production";
const DEV_ROLES: AuthRole[] = [
  "USER",
  "ARTIST",
  "AGENCY_ADMIN",
  "SUPER_ADMIN",
];

interface TransactionRecord {
  id: string;
  type: string;
  status: string;
  createdAt: string;
  txHash?: string;
  amount?: number;
}

const fallbackTransactions = (): TransactionRecord[] => [
  {
    id: "tx-1",
    type: "TOKEN_TRANSFER",
    status: "SUCCESS",
    createdAt: new Date().toISOString(),
    amount: 500,
  },
  {
    id: "tx-2",
    type: "NFT_MINT",
    status: "SUCCESS",
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: "tx-3",
    type: "TOKEN_TRANSFER",
    status: "PENDING",
    createdAt: new Date(Date.now() - 172800000).toISOString(),
    amount: -150,
  },
];

export default function WalletDashboardPage() {
  const { publicKey, connected, signMessage } = useWallet();
  const { t } = useI18n();
  const { data: tokenData } = useTokenBalance(KTN_MINT_ADDRESS);
  const balance = parseFloat(tokenData?.balance?.replace(/,/g, "") || "0");

  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isFallback, setIsFallback] = useState(false);
  const [authStatus, setAuthStatus] = useState<
    "IDLE" | "SIGNING" | "VERIFIED" | "ERROR"
  >("IDLE");
  const [authMessage, setAuthMessage] = useState("");
  const [devSessionRole, setDevSessionRole] = useState<AuthRole | null>(null);

  const fetchData = useCallback(async () => {
    if (!publicKey) return;

    setIsLoading(true);
    setIsFallback(false);

    try {
      const res = await fetch(
        apiUrl(`/transactions/wallet/${publicKey.toBase58()}`),
      );

      if (res.ok) {
        const data = await res.json();
        setTransactions(data.data || data.transactions || []);
      } else {
        setTransactions(fallbackTransactions());
        setIsFallback(true);
      }
    } catch (error) {
      console.error("Failed to fetch wallet data", error);
      setTransactions(fallbackTransactions());
      setIsFallback(true);
    } finally {
      setIsLoading(false);
    }
  }, [publicKey]);

  useEffect(() => {
    if (connected && publicKey) {
      fetchData();
    } else {
      setTransactions([]);
      setAuthStatus("IDLE");
      setAuthMessage("");
    }
  }, [connected, fetchData, publicKey]);

  const authenticateWallet = async () => {
    if (!publicKey || !signMessage) {
      setAuthStatus("ERROR");
      setAuthMessage(t("wallet.unsupported"));
      return;
    }

    setAuthStatus("SIGNING");
    setAuthMessage("");

    try {
      const walletAddress = publicKey.toBase58();
      const nonceRes = await fetch(apiUrl("/wallet-auth/nonce"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ walletAddress }),
      });

      if (!nonceRes.ok) {
        throw new Error(t("wallet.authFailed"));
      }

      const noncePayload = (await nonceRes.json()) as {
        data: { nonce: string; message: string };
      };
      const encodedMessage = new TextEncoder().encode(noncePayload.data.message);
      const signature = await signMessage(encodedMessage);
      const verifyRes = await fetch(apiUrl("/wallet-auth/verify"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          walletAddress,
          nonce: noncePayload.data.nonce,
          signature: bs58.encode(signature),
        }),
      });

      if (!verifyRes.ok) {
        const error = await verifyRes.json().catch(() => ({}));
        throw new Error(error.message || t("wallet.authFailed"));
      }

      const verifyPayload = (await verifyRes.json()) as {
        data: {
          user: AuthSession["user"];
          auth: Omit<AuthSession, "user">;
        };
      };
      saveAuthSession({
        ...verifyPayload.data.auth,
        user: verifyPayload.data.user,
      });
      setAuthStatus("VERIFIED");
      setAuthMessage(t("wallet.authSuccess"));
    } catch (error) {
      console.error(error);
      setAuthStatus("ERROR");
      setAuthMessage(error instanceof Error ? error.message : t("wallet.authFailed"));
    }
  };

  const createDevSession = async (role: AuthRole) => {
    setDevSessionRole(role);
    setAuthStatus("SIGNING");
    setAuthMessage("");

    try {
      const res = await fetch(apiUrl("/wallet-auth/dev-session"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });

      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.message || "Development account is not ready.");
      }

      const payload = (await res.json()) as {
        data: {
          user: AuthSession["user"];
          auth: Omit<AuthSession, "user">;
        };
      };
      saveAuthSession({
        ...payload.data.auth,
        user: payload.data.user,
      });
      setAuthStatus("VERIFIED");
      setAuthMessage(`${role} session ready.`);
    } catch (error) {
      console.error(error);
      setAuthStatus("ERROR");
      setAuthMessage(
        error instanceof Error ? error.message : "Development sign-in failed.",
      );
    } finally {
      setDevSessionRole(null);
    }
  };

  const AnimatedNumber = ({ value }: { value: number }) => {
    const [displayValue, setDisplayValue] = useState(0);

    useEffect(() => {
      const duration = 1500;
      const startTime = performance.now();

      const animate = (currentTime: number) => {
        const elapsedTime = currentTime - startTime;
        const progress = Math.min(elapsedTime / duration, 1);
        const easeOut = 1 - Math.pow(1 - progress, 4);

        setDisplayValue(Math.floor(easeOut * value));

        if (progress < 1) {
          requestAnimationFrame(animate);
        }
      };

      requestAnimationFrame(animate);
    }, [value]);

    return <span>{displayValue.toLocaleString()}</span>;
  };

  return (
    <main className="min-h-screen bg-background relative overflow-hidden">
      <GlobalNavigationBar isLoggedIn={true} ktnBalance={balance} />

      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/20 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[30%] h-[30%] bg-secondary/20 blur-[100px] rounded-full pointer-events-none" />

      <div className="pt-24 pb-20 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-6">
          <div>
            <h1 className="text-3xl font-black mb-2 text-transparent bg-clip-text bg-gradient-to-r from-white to-white/70">
              {t("wallet.title")}
            </h1>
            <p className="text-muted text-sm">{t("wallet.description")}</p>
          </div>

          <div className="wallet-button-container">
            <WalletMultiButton className="!bg-white/10 hover:!bg-white/20 !transition-all !rounded-xl !h-12 !px-6 !font-semibold !text-white border border-white/10 backdrop-blur-md" />
          </div>
        </div>

        {connected && (
          <div className="mb-6 rounded-xl border border-white/10 bg-surface/40 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-white">
                {t("wallet.signatureAuth")}
              </p>
              <p
                className={`text-xs mt-1 ${
                  authStatus === "VERIFIED"
                    ? "text-green-400"
                    : authStatus === "ERROR"
                      ? "text-red-400"
                      : "text-white/50"
                }`}
              >
                {authMessage || t("wallet.signatureHelp")}
              </p>
            </div>
            <button
              onClick={authenticateWallet}
              disabled={authStatus === "SIGNING"}
              className="px-4 py-2 rounded-lg bg-primary hover:bg-primary/90 disabled:bg-white/10 disabled:cursor-not-allowed text-white text-sm font-bold transition"
            >
              {authStatus === "SIGNING"
                ? t("wallet.signing")
                : authStatus === "VERIFIED"
                  ? t("wallet.verified")
                  : t("wallet.verify")}
            </button>
          </div>
        )}

        {IS_DEV && (
          <div className="mb-6 rounded-xl border border-amber-400/20 bg-amber-400/10 p-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-sm font-bold text-amber-100">Development accounts</p>
                <p className="mt-1 text-xs text-amber-100/70">
                  Select a local test session for the role you want to verify.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:flex">
                {DEV_ROLES.map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => createDevSession(role)}
                    disabled={devSessionRole !== null}
                    className="rounded-lg border border-amber-200/20 bg-white/10 px-3 py-2 text-xs font-bold text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {devSessionRole === role ? "Loading" : role}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {connected ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="lg:col-span-1 bg-surface/40 backdrop-blur-xl border border-white/10 rounded-2xl p-6 relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-primary/30 to-secondary/30 blur-2xl rounded-full translate-x-1/2 -translate-y-1/2" />

              <div className="relative z-10">
                <div className="flex items-center justify-between mb-8">
                  <span className="text-white/60 text-sm font-medium">
                    {t("wallet.totalBalance")}
                  </span>
                  <div className="bg-primary/20 text-primary px-3 py-1 rounded-full text-xs font-bold border border-primary/20">
                    {t("wallet.network")}
                  </div>
                </div>

                <div className="mb-8">
                  <div className="flex items-baseline gap-2 mb-1">
                    <span className="text-5xl font-black text-white tracking-tight">
                      <AnimatedNumber value={balance} />
                    </span>
                    <span className="text-xl font-bold text-primary">KTN</span>
                  </div>
                  <p className="text-white/40 text-sm">
                    {t("wallet.estimatedUsd")}: ${(balance * 0.12).toLocaleString()} USD
                  </p>
                </div>

                <div className="flex gap-3">
                  <button className="flex-1 bg-primary hover:bg-primary/90 text-white py-3 rounded-xl font-semibold flex items-center justify-center gap-2 transition-all">
                    <ArrowDownLeft className="w-4 h-4" />
                    {t("wallet.receive")}
                  </button>
                  <button className="flex-1 bg-white/10 hover:bg-white/20 text-white border border-white/10 py-3 rounded-xl font-semibold flex items-center justify-center gap-2 transition-all">
                    <ArrowUpRight className="w-4 h-4" />
                    {t("wallet.send")}
                  </button>
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="lg:col-span-2 bg-surface/40 backdrop-blur-xl border border-white/10 rounded-2xl p-6"
            >
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-lg font-bold text-white">
                    {t("wallet.recentTransactions")}
                  </h2>
                  {isFallback && (
                    <p className="text-xs text-warning mt-1">
                      {t("wallet.fallbackNotice")}
                    </p>
                  )}
                </div>
                <button
                  onClick={fetchData}
                  className="text-white/40 hover:text-white transition-colors"
                  disabled={isLoading}
                >
                  <RefreshCw className={`w-5 h-5 ${isLoading ? "animate-spin" : ""}`} />
                </button>
              </div>

              {isLoading ? (
                <div className="flex flex-col items-center justify-center py-12 gap-4">
                  <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                  <p className="text-white/40 text-sm">
                    {t("wallet.loadingTransactions")}
                  </p>
                </div>
              ) : transactions.length > 0 ? (
                <div className="space-y-3">
                  {transactions.map((tx) => (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between p-4 bg-white/5 border border-white/5 rounded-xl hover:bg-white/10 transition-colors"
                    >
                      <div className="flex items-center gap-4">
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center ${
                            tx.type === "TOKEN_TRANSFER"
                              ? tx.amount && tx.amount > 0
                                ? "bg-green-500/20 text-green-400"
                                : "bg-red-500/20 text-red-400"
                              : "bg-primary/20 text-primary"
                          }`}
                        >
                          {tx.type === "TOKEN_TRANSFER" ? (
                            tx.amount && tx.amount > 0 ? (
                              <ArrowDownLeft className="w-5 h-5" />
                            ) : (
                              <ArrowUpRight className="w-5 h-5" />
                            )
                          ) : (
                            <Copy className="w-5 h-5" />
                          )}
                        </div>
                        <div>
                          <p className="font-semibold text-sm text-white">{tx.type}</p>
                          <p className="text-xs text-white/40">
                            {new Date(tx.createdAt).toLocaleString()}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col items-end">
                        {tx.amount && (
                          <span
                            className={`font-bold ${
                              tx.amount > 0 ? "text-green-400" : "text-white"
                            }`}
                          >
                            {tx.amount > 0 ? "+" : ""}
                            {tx.amount} KTN
                          </span>
                        )}
                        <div className="flex items-center gap-2 mt-1">
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                              tx.status === "SUCCESS"
                                ? "bg-green-500/20 text-green-400"
                                : tx.status === "PENDING"
                                  ? "bg-yellow-500/20 text-yellow-400"
                                  : "bg-red-500/20 text-red-400"
                            }`}
                          >
                            {tx.status}
                          </span>
                          <button className="text-white/40 hover:text-white">
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-white/40 text-sm">
                  {t("wallet.emptyTransactions")}
                </div>
              )}
            </motion.div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 bg-surface/30 backdrop-blur-xl border border-white/5 rounded-3xl">
            <div className="w-20 h-20 bg-primary/20 rounded-full flex items-center justify-center mb-6">
              <span className="text-3xl font-black text-primary">KTN</span>
            </div>
            <h2 className="text-xl font-bold text-white mb-2">
              {t("wallet.notConnected")}
            </h2>
            <p className="text-white/60 mb-8 max-w-md text-center text-sm">
              {t("wallet.notConnectedDescription")}
            </p>
            <div className="wallet-button-wrapper-large">
              <WalletMultiButton className="!bg-primary hover:!bg-primary/90 !transition-all !rounded-xl !h-14 !px-8 !font-bold !text-white shadow-lg shadow-primary/20" />
            </div>
          </div>
        )}
      </div>

      <style
        dangerouslySetInnerHTML={{
          __html: `
        .wallet-adapter-button-trigger {
          background-color: transparent !important;
        }
        .wallet-button-wrapper-large .wallet-adapter-button-trigger {
          background-color: transparent !important;
        }
      `,
        }}
      />
    </main>
  );
}

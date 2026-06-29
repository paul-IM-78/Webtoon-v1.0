"use client";

import { useEffect, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { getAssociatedTokenAddress } from "@solana/spl-token";

interface TokenData {
  mint: string;
  balance: string;
  symbol: string;
  logo: string;
}

export const useTokenBalance = (mintAddress: string) => {
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const [data, setData] = useState<TokenData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!publicKey || !mintAddress) {
      setLoading(false);
      return;
    }

    const fetchBalance = async () => {
      setLoading(true);
      try {
        const mint = new PublicKey(mintAddress);
        const ata = await getAssociatedTokenAddress(mint, publicKey);
        const balanceInfo = await connection.getTokenAccountBalance(ata);

        setData({
          mint: mintAddress,
          balance: balanceInfo.value.uiAmount?.toLocaleString(undefined, { minimumFractionDigits: 2 }) || "0.00",
          symbol: mintAddress.includes("STL") ? "STL" : "KTN",
          logo: "https://cryptologos.cc/b/solana-logo.png"
        });
        setError(null);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);

        if (message.includes("could not find account")) {
          // Address is valid but account doesn't exist (0 balance)
          setData({
            mint: mintAddress,
            balance: "0.00",
            symbol: mintAddress.includes("STL") ? "STL" : "KTN",
            logo: "https://cryptologos.cc/b/solana-logo.png"
          });
          setError(null);
        } else {
          console.error("Error fetching balance:", err);
          setError("Connection Error");
        }
      } finally {
        setLoading(false);
      }
    };

    fetchBalance();
  }, [publicKey, mintAddress, connection]);

  return { data, loading, error };
};

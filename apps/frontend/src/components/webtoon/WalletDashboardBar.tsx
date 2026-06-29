"use client";

import { Coins, Plus, Wallet } from "lucide-react";

interface Props {
  balance: number;
}

export default function WalletDashboardBar({ balance }: Props) {
  return (
    <div className="w-full bg-surface/60 backdrop-blur-sm border-y border-white/5">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between">
        {/* Left: Balance */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-secondary/10 flex items-center justify-center">
              <Wallet className="w-4 h-4 text-secondary" />
            </div>
            <div>
              <p className="text-[10px] text-muted uppercase tracking-wider font-medium">
                내 잔액
              </p>
              <div className="flex items-center gap-1">
                <Coins className="w-3.5 h-3.5 text-secondary" />
                <span className="text-base font-bold text-secondary">
                  {balance.toFixed(1)} KTN
                </span>
              </div>
            </div>
          </div>

          {/* Mini stat */}
          <div className="hidden sm:block h-8 w-px bg-white/5" />
          <p className="hidden sm:block text-[11px] text-muted">
            이 작품 열람 시{" "}
            <span className="text-secondary font-semibold">+1.0 KTN</span>{" "}
            리워드 적립
          </p>
        </div>

        {/* Right: Charge Button */}
        <button className="flex items-center gap-1.5 px-4 py-2 bg-secondary/10 hover:bg-secondary/20 border border-secondary/20 hover:border-secondary/40 text-secondary text-sm font-semibold rounded-lg transition-all hover:scale-[1.02] active:scale-[0.98]">
          <Plus className="w-4 h-4" />
          충전하기
        </button>
      </div>
    </div>
  );
}

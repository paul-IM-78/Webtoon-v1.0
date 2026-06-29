import type { Metadata } from "next";
import "./globals.css";
import { WalletContextProvider } from "@/components/WalletContextProvider";
import { I18nProvider } from "@/i18n/I18nProvider";

export const metadata: Metadata = {
  title: "K-TOON | Global Webtoon Platform",
  description:
    "Read, collect, and settle global webtoon content with KTN and Solana.",
  keywords: ["webtoon", "manga", "K-TOON", "KTN", "Solana", "Web3"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" className="dark">
      <body className="min-h-screen bg-background text-foreground font-sans antialiased">
        <I18nProvider>
          <WalletContextProvider>{children}</WalletContextProvider>
        </I18nProvider>
      </body>
    </html>
  );
}

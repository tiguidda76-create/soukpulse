import type { Metadata } from "next";
import {
  Cormorant_Garamond,
  Plus_Jakarta_Sans,
  JetBrains_Mono,
} from "next/font/google";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SoukPulse — Moroccan Artisanal Trend Radar & AI Hunter Swarm",
  description:
    "Autonomous cloud AI agent swarm hunting new Moroccan craft models — cuivre lamps, raffia lighting, rugs, tabourets, leather bags & belts, babouches — across NY NOW, Who's Next, Faire, outlier boutiques, TikTok & Instagram.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${cormorant.variable} ${jakarta.variable} ${jetbrains.variable}`}
    >
      <body className="antialiased bg-[#F7F2E9] text-[#191512] selection:bg-[#B84A27]/20 selection:text-[#191512]">
        {children}
      </body>
    </html>
  );
}

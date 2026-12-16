import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Space_Grotesk } from "next/font/google";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { ServiceWorkerRegistrar } from "@/client/pwa/ServiceWorkerRegistrar";
import "@/ui/tokens.css";
import "./globals.css";

// next/font downloads the fonts at build time and serves them from our origin.
const spaceGrotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-space-grotesk" });
const jetBrainsMono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains-mono" });

export const metadata: Metadata = {
  title: "Reverso",
  description: "Tu cuaderno de entrenamiento: plan, realidad y coach.",
  icons: { apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Reverso", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#0D0F12",
  colorScheme: "dark",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Reading the request headers renders every page per request, which the
  // nonce-based CSP set in src/proxy.ts requires.
  await headers();
  return (
    <html lang="es" className={`${spaceGrotesk.variable} ${jetBrainsMono.variable}`}>
      <body>
        {children}
        <ServiceWorkerRegistrar />
      </body>
    </html>
  );
}

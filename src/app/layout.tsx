import type { ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Reverso",
  description: "Tu cuaderno de entrenamiento: plan, realidad y coach.",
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
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}

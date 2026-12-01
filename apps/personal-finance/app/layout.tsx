import type { Metadata, Viewport } from "next";
import { Baloo_2, Nunito } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";
import { PageTitle } from "./_components/page-title";
import { SiteAnalytics } from "./_components/site-analytics";
import { SiteFooter } from "./_components/site-footer";
import { SiteHeader } from "./_components/site-header";

// The design system's faces: Nunito for reading, Baloo 2 at 800 for headings and amounts.
const nunito = Nunito({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
});
const baloo = Baloo_2({
  variable: "--font-heading",
  subsets: ["latin"],
  weight: "800",
  display: "swap",
});

// Fallback for routes without their own metadata (404, error). No title, since the shell renders
// it, and no URLs: a canonical or og:url here would be inherited as the home page's.
export const metadata: Metadata = {
  description:
    "Money, explained in plain words, with tools to try the numbers.",
};

// Every page is prerendered: anything that would render per request fails the build.
export const ensureStatic = "navigation";

// Light only (the design system has one theme): there's no ThemeProvider, so dark tokens never
// apply. The browser's bar matches the cream header.
export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#fffdf8",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="personal-finance"
      className={`${nunito.variable} ${baloo.variable} font-sans antialiased`}
    >
      <body className="flex min-h-dvh flex-col bg-background text-lg text-foreground">
        <PageTitle />
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-20 focus:rounded-lg focus:bg-card focus:px-4 focus:py-2 focus:font-extrabold"
        >
          Skip to content
        </a>
        <SiteHeader />
        {/* The page's sheet: cream edge to edge on a phone, raised on paper from 768px. */}
        <main
          id="main"
          data-sheet
          data-column
          className="mx-auto w-full max-w-3xl flex-1"
        >
          {children}
        </main>
        <SiteFooter />
        {/* Vercel serves the script, and turbo.json passes VERCEL_ENV to the build (KTD14). */}
        {process.env["VERCEL_ENV"] && <SiteAnalytics />}
      </body>
    </html>
  );
}

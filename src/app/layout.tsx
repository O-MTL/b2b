import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "B2B Wholesale - Mayorista B2B",
    template: "%s | B2B Wholesale",
  },
  description: "Plataforma B2B mayorista para gestión de pedidos, cotizaciones y catálogos personalizados",
  keywords: ["B2B", "mayorista", "ecommerce", "wholesale", "cotizaciones", "RFQ"],
  authors: [{ name: "B2B Wholesale" }],
  creator: "B2B Wholesale",
  publisher: "B2B Wholesale",
  robots: "index, follow",
  openGraph: {
    type: "website",
    locale: "es_ES",
    url: "https://b2b-wholesale.com",
    siteName: "B2B Wholesale",
    title: "B2B Wholesale - Mayorista B2B",
    description: "Plataforma B2B mayorista para gestión de pedidos, cotizaciones y catálogos personalizados",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "B2B Wholesale",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "B2B Wholesale",
    description: "Plataforma B2B mayorista",
    images: ["/og-image.png"],
  },
  verification: {
    google: "google-site-verification-code",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "white" },
    { media: "(prefers-color-scheme: dark)", color: "#0f172a" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body
        suppressHydrationWarning
        className="min-h-full flex flex-col bg-background text-foreground"
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
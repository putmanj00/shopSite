import type { Metadata, Viewport } from "next";
import { IM_Fell_English, Literata } from "next/font/google";
import "./globals.css";
import Header from "@/components/header";
import Footer from "@/components/footer";
import CartDrawer from "@/components/cart-drawer";
import QuickViewModal from "@/components/quick-view-modal";
import SkipLink from "@/components/ui/skip-link";
import MobileBottomNav from "@/components/mobile-bottom-nav";
import MarketRibbon from "@/components/market-ribbon";
import OrdersPausedBanner from "@/components/orders-paused-banner";
import { Analytics as VercelAnalytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import ServiceWorkerRegister from "@/components/service-worker-register";
import Analytics from "@/components/analytics";
import { CookieBanner } from "@/components/ui/cookie-banner";
import { CurrencyProvider } from "@/lib/currency-context";
import GeolocationHandler from "@/components/geolocation-handler";
import { getNavMenu } from "@/lib/shopify-helpers";

// Display font: IM Fell English, a revival of the 1670s Fell types used in early
// natural-history books (the field-journal frame). One weight, so headings must not
// be faux-bolded (see font-synthesis-weight in globals.css). AGENTS.md: NOT Playfair.
const fell = IM_Fell_English({
  variable: "--font-fell",
  subsets: ["latin"],
  weight: "400",
  display: "swap",
  // Android metric-matched fallback; see ANDROID FONT FALLBACKS in globals.css.
  fallback: ["IM Fell English Android Fallback"],
});

// Body/UI font: Literata (variable wght). Weight omitted so next/font ships one
// variable file. No opsz axis: it doubles the file (52 -> 110 KB) for little gain.
const literata = Literata({
  variable: "--font-literata",
  subsets: ["latin"],
  style: "normal",
  display: "swap",
  fallback: ["Literata Android Fallback"],
});

// Italic is used in a handful of body spots only, so it is not preloaded and does
// not compete with the LCP image. Wired up via em/i/.italic in globals.css.
const literataItalic = Literata({
  variable: "--font-literata-italic",
  subsets: ["latin"],
  style: "italic",
  display: "swap",
  preload: false,
  fallback: ["Literata Android Fallback"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || 'https://www.wildenflower.com'),
  title: {
    default: 'Wildenflower | Tie-Dye, Leather Goods, Jewelry & Art',
    template: '%s | Wildenflower',
  },
  description:
    'Made by hand. Found by heart. Wildenflower offers tie-dye apparel, leather goods, handcrafted jewelry, and original art — each piece made with care, found by the person it was meant for.',
  keywords: [
    'tie-dye',
    'leather goods',
    'handcrafted jewelry',
    'original art',
    'handmade',
    'botanical',
    'wildenflower',
  ],
  authors: [{ name: 'Wildenflower' }],
  creator: 'Wildenflower',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Wildenflower',
  },
  formatDetection: {
    telephone: true,
    date: false,
    address: false,
    email: true,
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://www.wildenflower.com',
    siteName: 'Wildenflower',
    title: 'Wildenflower | Tie-Dye, Leather Goods, Jewelry & Art',
    description:
      'Made by hand. Found by heart. Tie-dye, leather goods, handcrafted jewelry, and original art crafted with care.',
    images: [
      {
        url: '/assets/images/logo/logo-OG.png',
        width: 1200,
        height: 630,
        alt: 'Wildenflower — Made by hand. Found by heart.',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Wildenflower | Tie-Dye, Leather Goods, Jewelry & Art',
    description:
      'Made by hand. Found by heart. Tie-dye, leather goods, jewelry, and original art from Wildenflower.',
    images: ['/assets/images/logo/logo-OG.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  other: {
    'mobile-web-app-capable': 'yes',
    'geo.region': 'US-KY',
    'geo.placename': 'Alexandria, Kentucky',
    'geo.position': '38.9592;-84.3877',
    'ICBM': '38.9592, -84.3877',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#1E3B30', // forest green — Wildenflower brand
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const navItems = await getNavMenu('main-menu');
  return (
    <html lang="en" className={`${fell.variable} ${literata.variable} ${literataItalic.variable} antialiased`}>
      <body>
        <CurrencyProvider>
          <GeolocationHandler />
          <SkipLink />
          <OrdersPausedBanner />
          <MarketRibbon />
          <Header navItems={navItems} />
          <CartDrawer />
          <QuickViewModal />
          <main id="main-content" tabIndex={-1} className="pb-16 md:pb-0">
            {children}
          </main>
          <Footer />
          <MobileBottomNav />
          <ServiceWorkerRegister />
          <CookieBanner />
          <Analytics />
          <VercelAnalytics />
          <SpeedInsights />
        </CurrencyProvider>
      </body>
    </html>
  );
}

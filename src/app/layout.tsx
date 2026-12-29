import type { Metadata, Viewport } from "next";
import { Archivo, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { Nav } from "@/components/Nav";
import { MarqueeKeeper } from "@/components/MarqueeKeeper";
import { Footer } from "@/components/Footer";
import { SiteMain } from "@/components/SiteMain";
import { SiteOnly } from "@/components/SiteOnly";
import { MobileTabs } from "@/components/MobileTabs";
import { TradeFeed } from "@/components/TradeFeed";
import { SafeArea } from "@/components/SafeArea";
import { PullToRefresh } from "@/components/PullToRefresh";
import { InstallPrompt } from "@/components/InstallPrompt";
import { WalletSession } from "@/components/WalletSession";
import { ThemeColor } from "@/components/ThemeColor";
import { AppLaunch } from "@/components/AppLaunch";
import { Haptics } from "@/components/Haptics";

/*
 * One superfamily, carrying the whole page.
 *
 * Archivo is variable on both weight and width, so the display type can run
 * wide and heavy while an accent runs condensed and italic — the contrast that
 * used to need a second and third typeface now comes out of one skeleton, and
 * the page reads as a set rather than a pairing that happens to sit together.
 * It also means one font file instead of three.
 */
const archivo = Archivo({
  subsets: ["latin"],
  variable: "--font-archivo",
  axes: ["wdth"],
  style: ["normal", "italic"],
});
const jbmono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jbmono", weight: ["400", "500", "600"] });

// Set NEXT_PUBLIC_SITE_URL once a custom domain is live; VERCEL_PROJECT_PRODUCTION_URL
// keeps preview deployments pointing at themselves in the meantime.
const SITE =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "https://capx.vercel.app");
/* The ambition first, then what anyone can do today, so the snippet never
   promises a market that is not live. */
const DESCRIPTION =
  "Tokenized rails for Africa's capital markets. Live today: Dar es Salaam Stock Exchange shares " +
  "like CRDB, and US shares like Apple and NVIDIA, in shillings from mobile money or your bank.";
const TITLE = "CAPX · Tokenized rails for Africa's capital markets";

export const metadata: Metadata = {
  // Resolves relative OG and icon URLs so crawlers get absolute links.
  metadataBase: new URL(SITE),
  title: {
    default: TITLE,
    template: "%s · CAPX",
  },
  description: DESCRIPTION,
  applicationName: "CAPX",
  keywords: ["Africa capital markets", "tokenized stocks Africa", "tokenized assets", "Tanzania stocks", "DSE", "Dar es Salaam Stock Exchange", "CRDB", "NMB",
    "US stocks", "buy shares in shillings", "mobile money investing", "M-Pesa", "CAPX"],
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    siteName: "CAPX",
    url: SITE,
    type: "website",
    locale: "en",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
  robots: { index: true, follow: true },
  /* Home-screen app on iOS: full screen, its own title, a status bar that
     sits above the page rather than over it. */
  appleWebApp: { capable: true, title: "CAPX", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  // The page's own light background; ThemeColor switches it with the theme.
  themeColor: "#fcfcfb",
  width: "device-width",
  initialScale: 1,
  // Fills the notch area on phones; zoom stays enabled for accessibility.
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    /*
      * The font variables go on <html>, not <body>.
      *
      * `--font-sans` and friends are declared at :root and reference
      * `--font-archivo`. A custom property that references an undefined
      * variable is invalid at computed-value time, so with the font class on
      * <body> the reference failed at :root and every one of those tokens
      * computed to nothing — the whole site rendered in the system stack and
      * had been doing so the entire time, through three different typefaces.
      * Defining the variable at the same level the tokens are read from is
      * what makes any of them apply.
      */
    <html lang="en" className={`${archivo.variable} ${jbmono.variable}`} suppressHydrationWarning>
      <head>
        {/* Light is the default. Dark is opt-in and remembered, applied before
            paint so the first frame never flashes the wrong theme. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(localStorage.getItem('capx-theme')==='dark'){document.documentElement.classList.add('dark');var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content','#0b0c0b')}}catch(e){}`,
          }}
        />
        {/* Motion emits inline initial styles; without JS they would hide content. */}
        <noscript>
          <style>{`[style*="opacity:0"],[style*="opacity: 0"]{opacity:1!important;transform:none!important}`}</style>
        </noscript>
      </head>
      <body>
        <Providers>
          {/* Fixed and overlaid: the strip, then the bar (see Nav). */}
          <div id="site-chrome" className="safe-t fixed inset-x-0 top-0 z-50">
            <Nav />
          </div>
          {/*
            * The horizontal clip lives here, not on the root.
            *
            * Everything that can overflow sideways is inside this wrapper,
            * and the tab bar below is its sibling — so the clip contains the
            * page without ever becoming the containing block for the one
            * element that has to stay pinned to the viewport.
            */}
          <div className="page-clip">
            {/*
              * The live trade feed, once, under the header on every page but
              * home (see SiteMain), and never on a desk (see SiteOnly).
              */}
            <SiteMain feed={
              <SiteOnly>
                <div className="mx-auto w-full max-w-[1400px] px-4 pt-2.5 sm:px-8">
                  <TradeFeed />
                </div>
              </SiteOnly>
            }>
              {children}
            </SiteMain>
            <Footer />
          </div>
          <MobileTabs />
          <SafeArea />
          <PullToRefresh />
          <InstallPrompt />
          <WalletSession />
          <Haptics />
          <ThemeColor />
          <MarqueeKeeper />
          <AppLaunch />
        </Providers>
      </body>
    </html>
  );
}

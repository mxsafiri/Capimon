import { Hero } from "@/components/Hero";
import { HomeGate } from "@/components/HomeGate";
import { SandboxNotice } from "@/components/SandboxNotice";
import { WelcomeScene } from "@/components/WelcomeScene";
import { ProductsReveal } from "@/components/ProductsReveal";
import { TrustSection } from "@/components/TrustSection";
import { BeliefGlobe } from "@/components/BeliefGlobe";
import { MobileProducts } from "@/components/MobileProducts";
import {
  StackStrip, AutoInvestBand, LiveBoard, StatsBand, DevelopersBand, ClosingCTA,
} from "@/components/HomeSections";

export default function Home() {
  return (
    <HomeGate>
      {/*
       * Said before anything else, because it changes what the rest of the
       * page means: both CAPX and nTZS operate under sandbox authorisations,
       * and somebody deciding whether to put money in should know that while
       * they are deciding rather than afterwards.
       */}
      <SandboxNotice />

      {/*
       * One page for every screen. A phone used to skip the narrative
       * sections because, built for a wide screen, they turned it into
       * thirteen swipes. They now have phone versions: the products and the
       * trust pillars swipe across instead of down, the globe takes less
       * scroll per belief, and only the full live table stays wide-only.
       */}
      <WelcomeScene />
      <Hero />
      <StackStrip />
      {/* Phones swipe through the markets; wider screens get the pinned reveal. */}
      <div className="md:hidden">
        <MobileProducts />
      </div>
      <div className="hidden md:block">
        <ProductsReveal />
        {/* A whole table is the Markets page's job on a phone. */}
        <LiveBoard />
      </div>

      <AutoInvestBand />
      <StatsBand />
      <BeliefGlobe />
      <TrustSection />

      {/*
       * Shown on a phone as well as a desktop, unlike the four narrative
       * sections above it. Somebody who would use the API is as likely to
       * find CAPX on a phone as anywhere else, and until now the only mention
       * of it on this site was a footer link to /partners — which the one
       * audience who would recognise it had to already know to look for.
       */}
      <DevelopersBand />

      <ClosingCTA />
    </HomeGate>
  );
}

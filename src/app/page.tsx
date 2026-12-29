import { Hero } from "@/components/Hero";
import { WelcomeScene } from "@/components/WelcomeScene";
import { ProductsReveal } from "@/components/ProductsReveal";
import { TrustSection } from "@/components/TrustSection";
import { BeliefGlobe } from "@/components/BeliefGlobe";
import { MobileProducts } from "@/components/MobileProducts";
import {
  StackStrip, LiveBoard, StatsBand, ClosingCTA,
} from "@/components/HomeSections";

export default function Home() {
  return (
    <>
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

      <StatsBand />
      <BeliefGlobe />
      <TrustSection />

      <ClosingCTA />
    </>
  );
}

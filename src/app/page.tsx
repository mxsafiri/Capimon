import { Hero } from "@/components/Hero";
import { WelcomeScene } from "@/components/WelcomeScene";
import { ProductsReveal } from "@/components/ProductsReveal";
import { TrustSection } from "@/components/TrustSection";
import { BeliefGlobe } from "@/components/BeliefGlobe";
import {
  StackStrip, DseSection, ProductsSection, LiveBoard, StatsBand, ClosingCTA,
} from "@/components/HomeSections";

export default function Home() {
  return (
    <>
      {/*
       * The phone gets the short version: arrive, see it is real, buy, leave.
       * The ticket is inside the hero now, so buying is the first screen
       * rather than the third.
       *
       * The four narrative sections below are the argument rather than the
       * offer, and on a phone they turned the page into thirteen swipes that
       * nobody reaches the end of. They stay in the markup and stay indexable;
       * they simply do not compete for a small screen's attention. A wider
       * screen shows the full page unchanged.
       */}
      <WelcomeScene />
      <Hero />
      <StackStrip />
      {/* Phones keep the plain sections; wider screens get the pinned reveal. */}
      <div className="md:hidden">
        <DseSection />
        <ProductsSection />
      </div>
      <div className="hidden md:block">
        <ProductsReveal />
      </div>

      <div className="hidden md:block">
        <LiveBoard />
        <StatsBand />
        <BeliefGlobe />
        <TrustSection />
      </div>

      <ClosingCTA />
    </>
  );
}

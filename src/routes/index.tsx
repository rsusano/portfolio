import { createFileRoute } from "@tanstack/react-router";
import { Sidebar, MobileSidebar } from "@/components/portfolio/Sidebar";
import { RightNav, MobileBar, MobileNav } from "@/components/portfolio/RightNav";
import { Hero } from "@/components/portfolio/Hero";
import { Marquee } from "@/components/portfolio/Marquee";
import { About } from "@/components/portfolio/About";
import { Services } from "@/components/portfolio/Services";
import { Work } from "@/components/portfolio/Work";
import { Certifications } from "@/components/portfolio/Certifications";
import { Experience } from "@/components/portfolio/Experience";
import { Reviews } from "@/components/portfolio/Reviews";
import { Stack } from "@/components/portfolio/Stack";
import { Contact } from "@/components/portfolio/Contact";
import { SiteContentProvider, useVisibleSections } from "@/hooks/use-site-content";
import { fetchSiteContent } from "@/lib/content-api";
import { isSidebarSection } from "@/data/site-content";
import { PREVIEW_DEVICE, PREVIEW_FLAG, type PreviewDevice } from "@/lib/preview-bridge";

type HomeSearch = {
  [PREVIEW_FLAG]?: "1";
  [PREVIEW_DEVICE]?: PreviewDevice;
};

export const Route = createFileRoute("/")({
  // Keep preview flags through routing so the editor iframe can force a
  // desktop or mobile layout even when the pane is narrower than `lg`.
  validateSearch: (search: Record<string, unknown>): HomeSearch => {
    const preview = search[PREVIEW_FLAG];
    if (preview !== "1" && preview !== 1 && preview !== true) return {};
    return {
      [PREVIEW_FLAG]: "1",
      [PREVIEW_DEVICE]: search[PREVIEW_DEVICE] === "mobile" ? "mobile" : "desktop",
    };
  },
  // Resolved on the server so the rendered HTML already contains the saved
  // copy — visitors and crawlers never see the fallback text.
  loader: () => fetchSiteContent(),
  component: HomePage,
});

function HomePage() {
  const sections = Route.useLoaderData();
  return (
    <SiteContentProvider initial={sections}>
      <Index />
    </SiteContentProvider>
  );
}

const SECTION_COMPONENTS: Record<string, () => React.ReactElement | null> = {
  about: About,
  services: Services,
  work: Work,
  certifications: Certifications,
  experience: Experience,
  reviews: Reviews,
  stack: Stack,
  contact: Contact,
};

function Index() {
  const sections = useVisibleSections();
  // Hero and the marquee sit outside the centred column, so they're placed by
  // hand; everything else renders in whatever order the dashboard saved.
  const showHero = sections.some((s) => s.key === "hero");
  const inColumn = sections.filter((s) => s.key !== "hero" && !isSidebarSection(s.key));
  const search = Route.useSearch();
  const previewDesktop = search[PREVIEW_FLAG] === "1" && search[PREVIEW_DEVICE] !== "mobile";
  const previewMobile = search[PREVIEW_FLAG] === "1" && search[PREVIEW_DEVICE] === "mobile";

  return (
    <div className="relative min-h-screen">
      {previewMobile ? null : <Sidebar forceVisible={previewDesktop} />}
      {previewDesktop ? null : <MobileBar />}
      {previewMobile ? null : <RightNav />}
      {/* Bottom floating nav on mobile/tablet */}
      {previewDesktop ? null : <MobileNav />}

      <main
        className={`relative overflow-hidden ${
          previewDesktop
            ? "pl-[340px] pt-0"
            : previewMobile
              ? "pt-[57px]"
              : "pt-[57px] lg:pl-[340px] lg:pt-0 xl:pr-16"
        }`}
      >
        {/* Page background patterns & ambient glow gradients */}
        <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          {/* Continuous dots background across middle and bottom sections */}
          <div className="absolute inset-0 dots-bg opacity-35 mask-gradient" />

          {/* Soft ambient glow behind mid page (About / Services / Experience) */}
          <div className="absolute top-[25%] left-[5%] h-[300px] w-[300px] md:h-[500px] md:w-[500px] rounded-full bg-lime/10 blur-[80px] md:blur-[130px]" />
          <div className="absolute top-[42%] -right-[10%] h-[600px] w-[600px] rounded-full bg-signal/5 blur-[160px] hidden md:block" />

          {/* Soft ambient glow behind bottom page (Reviews / Stack / Contact) */}
          <div className="absolute bottom-[25%] left-[15%] h-[400px] w-[400px] md:h-[600px] md:w-[600px] rounded-full bg-lime/8 blur-[100px] md:blur-[150px]" />
          <div className="absolute bottom-[5%] -right-[5%] h-[500px] w-[500px] rounded-full bg-signal/8 blur-[130px] hidden md:block" />
        </div>

        {/* Sidebar profile/stats shown inline on mobile */}
        {previewDesktop ? null : <MobileSidebar forceVisible={previewMobile} />}

        {showHero ? <Hero /> : null}
        <Marquee />
        <div className="mx-auto max-w-5xl px-5 lg:px-10 pb-24 xl:pb-0 relative z-10">
          {inColumn.map((section) => {
            const Component = SECTION_COMPONENTS[section.key];
            return Component ? <Component key={section.key} /> : null;
          })}
        </div>
      </main>
    </div>
  );
}

/**
 * The homepage content model.
 *
 * Every editable section is described here: its heading, its singleton
 * settings, and the shape of its repeatable items. The dashboard builds its
 * forms from these descriptors, so adding a field means editing this file
 * only — no new admin UI.
 *
 * The values double as defaults. If the database is empty or unreachable the
 * site renders exactly what it does today, so content editing can never take
 * the homepage down.
 */

export type SectionKey =
  | "profile"
  | "languages"
  | "expertise"
  | "sidebarStack"
  | "socials"
  | "hero"
  | "about"
  | "services"
  | "work"
  | "certifications"
  | "experience"
  | "reviews"
  | "stack"
  | "contact";

export const SIDEBAR_SECTION_KEYS: SectionKey[] = [
  "profile",
  "languages",
  "expertise",
  "sidebarStack",
  "socials",
];

export function isSidebarSection(key: string): boolean {
  return (SIDEBAR_SECTION_KEYS as string[]).includes(key);
}

export type FieldType =
  | "text"
  | "textarea"
  | "richtext"
  | "list"
  | "phrases"
  | "number"
  | "select"
  | "boolean"
  | "file";

export type SelectOption = {
  label: string;
  value: string;
};

export type Field = {
  key: string;
  label: string;
  type: FieldType;
  help?: string;
  /** Bounds for number fields. */
  min?: number;
  max?: number;
  /** Options for select fields. */
  options?: SelectOption[];
  /** File accept pattern for file fields (e.g. "image/*,application/pdf"). */
  accept?: string;
};

export type Heading = {
  num: string;
  tag: string;
  title: string;
  italic: string;
};

export type ItemData = Record<string, string | string[]>;

/** One hero line: the italic accent, then the word that types after >_. */
export type HeroPhrase = {
  accent: string;
  word: string;
};

export type SettingValue = string | string[] | HeroPhrase[];

/**
 * Default hero phrases. Each accent is chosen so the full line still reads
 * naturally with the word that types underneath it.
 */
export const DEFAULT_HERO_PHRASES: HeroPhrase[] = [
  { accent: "high-converting", word: "Shopify Stores" },
  { accent: "pixel-perfect", word: "Custom Themes" },
  { accent: "high-converting", word: "Sales Funnels" },
  { accent: "high-converting", word: "Landing Pages" },
  { accent: "conversion-led", word: "CRO Strategies" },
  { accent: "custom", word: "Custom Sections" },
  { accent: "custom", word: "API Integrations" },
  { accent: "faster", word: "Optimized Speed" },
];

const DEFAULT_ACCENT_BY_WORD = new Map(
  DEFAULT_HERO_PHRASES.map((phrase) => [phrase.word.toLowerCase(), phrase.accent]),
);

function isHeroPhrase(value: unknown): value is HeroPhrase {
  if (!value || typeof value !== "object") return false;
  const phrase = value as HeroPhrase;
  return typeof phrase.accent === "string" && typeof phrase.word === "string";
}

/**
 * Read hero phrases from saved settings.
 *
 * Older rows stored one accent plus a plain word list. Those words are paired
 * with a matching accent when we know one, otherwise the saved accent.
 */
export function normalizeHeroPhrases(
  saved: Record<string, unknown> | undefined,
  defaults: Record<string, SettingValue>,
): HeroPhrase[] {
  if (saved && Array.isArray(saved.phrases)) {
    return saved.phrases.filter(isHeroPhrase).map((phrase) => ({
      accent: phrase.accent,
      word: phrase.word,
    }));
  }

  const fallbackAccent =
    typeof saved?.headlineAccent === "string" && saved.headlineAccent
      ? saved.headlineAccent
      : typeof defaults.headlineAccent === "string"
        ? defaults.headlineAccent
        : "high-converting";

  const words = Array.isArray(saved?.rotator)
    ? saved.rotator.filter((word): word is string => typeof word === "string" && word.trim() !== "")
    : null;

  if (words) {
    return words.map((word) => ({
      word,
      accent: DEFAULT_ACCENT_BY_WORD.get(word.toLowerCase()) ?? fallbackAccent,
    }));
  }

  const fallback = defaults.phrases;
  return Array.isArray(fallback) ? fallback.filter(isHeroPhrase) : DEFAULT_HERO_PHRASES;
}

export type SectionDefinition = {
  key: SectionKey;
  label: string;
  description: string;
  position: number;
  /** Sidebar blocks live on the left profile panel, not the main page column. */
  group?: "sidebar" | "page";
  /** Hero draws its own headline, so it has no standard section header. */
  heading: Heading | null;
  settingsFields: Field[];
  settings: Record<string, SettingValue>;
  /** Null when a section has no repeatable list. */
  itemLabel: string | null;
  itemFields: Field[];
  items: ItemData[];
  /**
   * Set when the section's body content is owned by another part of the
   * dashboard. Its heading and visibility are still editable here.
   */
  managedNote?: string;
};

export const SECTIONS: SectionDefinition[] = [
  {
    key: "profile",
    label: "Profile",
    description: "Left panel header, photo, name, title, facts and call-to-action.",
    position: -5,
    group: "sidebar",
    heading: null,
    settingsFields: [
      { key: "brand", label: "Brand name", type: "text", help: "Shown before the accent, e.g. rsusano" },
      { key: "brandAccent", label: "Brand accent", type: "text", help: "Shown in the lighter color, e.g. .dev" },
      { key: "versionLabel", label: "Version label", type: "text", help: "Top-right label, e.g. v1 · 2026" },
      {
        key: "photoUrl",
        label: "Profile photo",
        type: "file",
        accept: "image/*",
        help: "Upload a square photo, or paste an image URL.",
      },
      { key: "name", label: "Full name", type: "text" },
      { key: "titleLine1", label: "Title line 1", type: "text" },
      { key: "titleLine2", label: "Title line 2", type: "text" },
      { key: "showOnlineDot", label: "Show online status dot", type: "boolean" },
      { key: "ctaLabel", label: "Button label", type: "text" },
      { key: "ctaHref", label: "Button link", type: "text", help: "e.g. #contact" },
      { key: "footerText", label: "Footer text", type: "text", help: "Shown after the copyright year." },
    ],
    settings: {
      brand: "rsusano",
      brandAccent: ".dev",
      versionLabel: "v1 · 2026",
      photoUrl: "https://avatars.githubusercontent.com/u/75257294?v=4",
      name: "Rafael Susano",
      titleLine1: "Full Stack Shopify Developer",
      titleLine2: "Shopify Expert · Funnels & CRO Expert",
      showOnlineDot: "true",
      ctaLabel: "Available for work",
      ctaHref: "#contact",
      footerText: "rsusano · Shopify Partner",
    },
    itemLabel: "Fact",
    itemFields: [
      { key: "label", label: "Label", type: "text" },
      { key: "value", label: "Value", type: "text" },
      {
        key: "icon",
        label: "Icon",
        type: "select",
        options: [
          { label: "Location", value: "mapPin" },
          { label: "Globe / timezone", value: "globe" },
          { label: "Mail", value: "mail" },
          { label: "Clock", value: "clock" },
        ],
      },
    ],
    items: [
      { label: "Residence", value: "Philippines", icon: "mapPin" },
      { label: "Timezone", value: "GMT+8", icon: "globe" },
      { label: "Contact", value: "EN · FIL", icon: "mail" },
    ],
  },
  {
    key: "languages",
    label: "Languages",
    description: "Spoken languages and proficiency bars on the left panel.",
    position: -4,
    group: "sidebar",
    heading: null,
    settingsFields: [
      { key: "heading", label: "Section label", type: "text", help: "e.g. // languages" },
    ],
    settings: { heading: "// languages" },
    itemLabel: "Language",
    itemFields: [
      { key: "name", label: "Language", type: "text" },
      { key: "pct", label: "Proficiency %", type: "number", min: 0, max: 100 },
    ],
    items: [
      { name: "English", pct: "95" },
      { name: "Filipino", pct: "100" },
    ],
  },
  {
    key: "expertise",
    label: "Expertise",
    description: "Skill bars with color and percentage on the left panel.",
    position: -3,
    group: "sidebar",
    heading: null,
    settingsFields: [
      { key: "heading", label: "Section label", type: "text", help: "e.g. // expertise" },
    ],
    settings: { heading: "// expertise" },
    itemLabel: "Skill",
    itemFields: [
      { key: "name", label: "Skill name", type: "text" },
      { key: "pct", label: "Level %", type: "number", min: 0, max: 100 },
      { key: "color", label: "Color", type: "text", help: "Hex color, e.g. #95BF47" },
    ],
    items: [
      { name: "Shopify / Liquid", pct: "95", color: "#95BF47" },
      { name: "HTML / CSS", pct: "92", color: "#E34F26" },
      { name: "JavaScript", pct: "88", color: "#F7DF1E" },
      { name: "Funnel Building", pct: "90", color: "#00B4D8" },
      { name: "CRO Expert", pct: "92", color: "#A3E635" },
      { name: "Landing Pages", pct: "93", color: "#5391FE" },
      { name: "WordPress / Woo", pct: "82", color: "#21759B" },
      { name: "React", pct: "78", color: "#61DAFB" },
      { name: "TypeScript", pct: "72", color: "#3178C6" },
      { name: "Node.js", pct: "68", color: "#5FA04E" },
      { name: "Figma / Design", pct: "75", color: "#F24E1E" },
    ],
  },
  {
    key: "sidebarStack",
    label: "Profile tech stack",
    description: "Icon grid of tools shown on the left profile panel.",
    position: -2,
    group: "sidebar",
    heading: null,
    settingsFields: [
      { key: "heading", label: "Section label", type: "text", help: "e.g. // tech stack" },
    ],
    settings: { heading: "// tech stack" },
    itemLabel: "Tool",
    itemFields: [
      { key: "name", label: "Name", type: "text" },
      { key: "color", label: "Icon color", type: "text", help: "Hex color, e.g. #95BF47" },
      {
        key: "icon",
        label: "Icon",
        type: "select",
        options: [
          { label: "Shopify / Liquid", value: "shopify" },
          { label: "HTML5", value: "html5" },
          { label: "CSS3", value: "css" },
          { label: "JavaScript", value: "javascript" },
          { label: "TypeScript", value: "typescript" },
          { label: "React", value: "react" },
          { label: "Tailwind", value: "tailwind" },
          { label: "Node.js", value: "nodejs" },
          { label: "WordPress", value: "wordpress" },
          { label: "WooCommerce", value: "woo" },
          { label: "Figma", value: "figma" },
          { label: "Git", value: "git" },
          { label: "PageFly / builders", value: "layers" },
          { label: "Klaviyo / email", value: "mail" },
          { label: "Photoshop / image", value: "image" },
        ],
      },
      {
        key: "imageUrl",
        label: "Custom icon image",
        type: "file",
        accept: "image/*",
        help: "Optional. Overrides the selected icon.",
      },
    ],
    items: [
      { name: "Shopify", color: "#95BF47", icon: "shopify", imageUrl: "" },
      { name: "Liquid", color: "#004C3F", icon: "shopify", imageUrl: "" },
      { name: "HTML5", color: "#E34F26", icon: "html5", imageUrl: "" },
      { name: "CSS3", color: "#1572B6", icon: "css", imageUrl: "" },
      { name: "JavaScript", color: "#F7DF1E", icon: "javascript", imageUrl: "" },
      { name: "TypeScript", color: "#3178C6", icon: "typescript", imageUrl: "" },
      { name: "React", color: "#61DAFB", icon: "react", imageUrl: "" },
      { name: "Tailwind", color: "#38BDF8", icon: "tailwind", imageUrl: "" },
      { name: "Node.js", color: "#5FA04E", icon: "nodejs", imageUrl: "" },
      { name: "WordPress", color: "#21759B", icon: "wordpress", imageUrl: "" },
      { name: "WooCommerce", color: "#7F54B3", icon: "woo", imageUrl: "" },
      { name: "PageFly", color: "#FF5C35", icon: "layers", imageUrl: "" },
      { name: "Klaviyo", color: "#95BF47", icon: "mail", imageUrl: "" },
      { name: "Figma", color: "#F24E1E", icon: "figma", imageUrl: "" },
      { name: "Photoshop", color: "#31A8FF", icon: "image", imageUrl: "" },
      { name: "Git", color: "#F05032", icon: "git", imageUrl: "" },
    ],
  },
  {
    key: "socials",
    label: "Find me",
    description: "Social and contact links on the left profile panel.",
    position: -1,
    group: "sidebar",
    heading: null,
    settingsFields: [
      { key: "heading", label: "Section label", type: "text", help: "e.g. // find me" },
    ],
    settings: { heading: "// find me" },
    itemLabel: "Link",
    itemFields: [
      { key: "label", label: "Label", type: "text" },
      { key: "href", label: "URL", type: "text" },
      {
        key: "icon",
        label: "Icon",
        type: "select",
        options: [
          { label: "GitHub", value: "github" },
          { label: "LinkedIn", value: "linkedin" },
          { label: "Upwork", value: "upwork" },
          { label: "Email", value: "mail" },
        ],
      },
    ],
    items: [
      { label: "GitHub", href: "https://github.com/rsusano", icon: "github" },
      { label: "LinkedIn", href: "https://www.linkedin.com/in/rafael-susano/", icon: "linkedin" },
      {
        label: "Upwork",
        href: "https://www.upwork.com/freelancers/~01c2f2fbb4c2fa2b8b",
        icon: "upwork",
      },
      { label: "Email", href: "mailto:rsusano123s@gmail.com", icon: "mail" },
    ],
  },
  {
    key: "hero",
    label: "Hero",
    description: "The first thing visitors see — headline, intro and stats.",
    position: 0,
    heading: null,
    settingsFields: [
      { key: "badge", label: "Badge", type: "text", help: "The small pill above the headline." },
      { key: "headlineLead", label: "Headline start", type: "text" },
      { key: "description", label: "Intro paragraph", type: "richtext" },
      {
        key: "phrases",
        label: "Typing phrases",
        type: "phrases",
        help: "Each phrase has an italic accent and the word that types after >_. The accent changes when that word finishes.",
      },
      { key: "ctaPrimaryLabel", label: "Primary button", type: "text" },
      { key: "ctaPrimaryHref", label: "Primary button link", type: "text" },
      { key: "ctaSecondaryLabel", label: "Secondary button", type: "text" },
      { key: "ctaSecondaryHref", label: "Secondary button link", type: "text" },
    ],
    settings: {
      badge: "v1.0 · Shopify Partner · Based in the Philippines",
      headlineLead: "I build",
      description:
        "Hi, I’m <strong>Rafael</strong>. I help Shopify brands turn traffic into paying customers through conversion-focused development, optimized funnels, strategic UX improvements, and technical SEO that drives long-term organic growth.",
      phrases: DEFAULT_HERO_PHRASES,
      ctaPrimaryLabel: "Start a project",
      ctaPrimaryHref: "#contact",
      ctaSecondaryLabel: "See what I've built",
      ctaSecondaryHref: "#work",
    },
    itemLabel: "Stat",
    itemFields: [
      { key: "value", label: "Number", type: "text" },
      { key: "label", label: "Label", type: "text" },
    ],
    items: [
      { value: "8+", label: "Years shipping" },
      { value: "100+", label: "Stores launched" },
      { value: "10+", label: "Companies" },
    ],
  },

  {
    key: "about",
    label: "About",
    description: "Your intro paragraphs and the quick facts list.",
    position: 1,
    heading: { num: "02", tag: "about", title: "The developer", italic: "behind the storefront." },
    settingsFields: [
      { key: "paragraph1", label: "First paragraph", type: "richtext" },
      { key: "paragraph2", label: "Second paragraph", type: "richtext" },
      {
        key: "quote",
        label: "Pull quote",
        type: "textarea",
        help: "Shown in italic with a green bar.",
      },
    ],
    settings: {
      paragraph1:
        "Hi, I’m <strong>Rafael</strong>. I help Shopify brands turn traffic into paying customers through conversion-focused development, optimized funnels, strategic UX improvements, and technical SEO that drives long-term organic growth.",
      paragraph2:
        "Over the past <strong>8+ years</strong>, I’ve partnered with startups and 7 to 8-figure eCommerce brands to build, optimize, and scale high-performing stores that generate measurable revenue growth.",
      quote:
        '"You don\'t just need a developer. You need a Shopify growth partner who understands commerce, conversion, and scale."',
    },
    itemLabel: "Fact",
    itemFields: [
      { key: "label", label: "Label", type: "text" },
      { key: "value", label: "Value", type: "text" },
    ],
    items: [
      { label: "Location", value: "Philippines · Remote" },
      { label: "Focus", value: "Shopify · Funnels · CRO" },
      { label: "Languages", value: "English · Filipino" },
      { label: "Availability", value: "Part-time / Full-time" },
    ],
  },

  {
    key: "services",
    label: "Services",
    description: "What you offer, as a grid of cards.",
    position: 2,
    heading: {
      num: "03",
      tag: "services",
      title: "Everything your store needs,",
      italic: "one operator.",
    },
    settingsFields: [],
    settings: {},
    itemLabel: "Service",
    itemFields: [
      { key: "title", label: "Title", type: "text" },
      { key: "body", label: "Description", type: "textarea" },
      { key: "tags", label: "Tags", type: "list" },
    ],
    items: [
      {
        title: "Shopify Theme & Plus Dev",
        body: "Custom Shopify theme development, advanced Figma to Shopify builds, and advanced API integrations for Shopify Plus.",
        tags: ["Liquid", "Theme Dev", "Shopify Plus"],
      },
      {
        title: "Landing Pages & Funnels",
        body: "High-converting product landing pages, advertorials, and optimized sales funnels built with Replo, PageFly, Gempages, or custom hand-coded.",
        tags: ["Replo", "PageFly", "Funnels"],
      },
      {
        title: "Speed & UX Optimization",
        body: "Store optimization for lightning fast page load speeds, responsive mobile performance, and UX clarity that reduces user friction.",
        tags: ["Speed", "Mobile Dev", "UX"],
      },
      {
        title: "CRO & Funnel Strategy",
        body: "Strategic CRO implementations to reduce cart abandonment, increase average order value (AOV), and design for purchase psychology.",
        tags: ["CRO", "A/B Testing", "AOV"],
      },
      {
        title: "Technical SEO & Schema",
        body: "Search optimization including custom schema markup, search intent site structure, and crawling performance improvements.",
        tags: ["SEO", "Schema", "Core Web Vitals"],
      },
      {
        title: "Custom Code & Integrations",
        body: "Custom functionality, payment integrations, custom checkout modifications, subscription workflows, and ERP synching.",
        tags: ["API", "Custom JS", "ERP"],
      },
    ],
  },

  {
    key: "work",
    label: "Work",
    description: "Your project grid.",
    position: 3,
    heading: { num: "04", tag: "work", title: "Selected work,", italic: "shipped and live." },
    settingsFields: [
      {
        key: "cardsPerPage",
        label: "Cards per page",
        type: "number",
        min: 1,
        max: 12,
        help: "How many projects show before the pagination arrows.",
      },
      {
        key: "modalTextSize",
        label: "Modal text size",
        type: "select",
        options: [
          { label: "Large (High readability)", value: "large" },
          { label: "Normal (Comfortable)", value: "normal" },
          { label: "Compact", value: "compact" },
        ],
        help: "Adjusts the font size of descriptions, roles, headlines and details inside the project pop-up.",
      },
      {
        key: "hideVideoDownload",
        label: "Hide video download option",
        type: "boolean",
        help: "Hides the download button in the video player controls to protect your work.",
      },
    ],
    settings: { cardsPerPage: "6", modalTextSize: "large", hideVideoDownload: "true" },
    itemLabel: null,
    itemFields: [],
    items: [],
  },

  {
    key: "certifications",
    label: "Certifications",
    description: "Your verified credentials, licenses and certificates.",
    position: 4,
    heading: {
      num: "05",
      tag: "certifications",
      title: "Certifications &",
      italic: "verified credentials.",
    },
    settingsFields: [
      {
        key: "cardsPerPage",
        label: "Cards per page",
        type: "number",
        min: 1,
        max: 12,
        help: "How many certification cards show before the pagination arrows.",
      },
    ],
    settings: { cardsPerPage: "6" },
    itemLabel: "Certification",
    itemFields: [
      { key: "title", label: "Certification title", type: "text" },
      { key: "provider", label: "Provider / Issuer", type: "text", help: "e.g. freeCodeCamp, Shopify Partner Academy, Meta" },
      { key: "issueDate", label: "Issued date", type: "text", help: "e.g. August 2026, 2025" },
      { key: "published", label: "Status (Live / Draft)", type: "boolean", help: "Turn on to publish to your live portfolio, turn off to keep as draft." },
      { key: "showCoverImage", label: "Show cover preview", type: "boolean", help: "Show the cover image / PDF preview on the card (Work-style grid)." },
      { key: "credentialUrl", label: "Credential verification link", type: "text", help: "Optional online verification or certificate link" },
      { key: "fileUrl", label: "Certificate document (Image / PDF)", type: "file", accept: "image/*,application/pdf", help: "Upload certificate image or PDF. PDF first page is auto-rendered as the card preview." },
      { key: "coverUrl", label: "Cover preview image (optional)", type: "file", accept: "image/*", help: "Optional override image for the card cover. Leave empty to auto-preview PDFs." },
      { key: "description", label: "Description", type: "textarea", help: "Details about topics covered and skills demonstrated" },
    ],
    items: [
      {
        title: "JavaScript Developer Certification",
        provider: "freeCodeCamp",
        issueDate: "August 2026",
        published: "true",
        showCoverImage: "true",
        credentialUrl: "https://www.freecodecamp.org/certification",
        fileUrl: "",
        coverUrl: "",
        description: "Comprehensive certification covering modern JavaScript ES6+, data structures, algorithms, functional programming, OOP, and asynchronous API architecture.",
      },
      {
        title: "Shopify Theme Development Certification",
        provider: "Shopify Partner Academy",
        issueDate: "June 2025",
        published: "true",
        showCoverImage: "true",
        credentialUrl: "https://www.shopify.com/partners/academy",
        fileUrl: "",
        coverUrl: "",
        description: "Certified expertise in Shopify Liquid, Online Store 2.0 theme architecture, Theme App Extensions, checkout optimization, Core Web Vitals speed tuning, and JSON templates.",
      },
    ],
  },

  {
    key: "experience",
    label: "Experience",
    description: "Your work history timeline.",
    position: 5,
    heading: {
      num: "06",
      tag: "experience",
      title: "Eight years,",
      italic: "many stores, zero drama.",
    },
    settingsFields: [],
    settings: {},
    itemLabel: "Role",
    itemFields: [
      { key: "date", label: "Dates", type: "text", help: "Free text, e.g. Jun 2025 — Present." },
      { key: "role", label: "Job title", type: "text" },
      { key: "company", label: "Company", type: "text" },
      { key: "bullets", label: "Highlights", type: "list" },
    ],
    items: [
      {
        date: "Jun 2025 — Dec 2025",
        role: "Shopify Full Stack Developer & QA Specialist",
        company: "Ecom Capital",
        bullets: [
          "Led QA across Shopify + GemPages stores, ensuring polished, error-free handovers.",
          "Built custom sections, cart drawers, Klaviyo integrations. Wired up Odoo, Dianxiaomi and Mebang ERP.",
          "Delegated tasks across QA and dev, prepped handover reports, reported to operations.",
        ],
      },
      {
        date: "Sept 2025 — Dec 2025",
        role: "Expert PageFlyer",
        company: "Voxosa",
        bullets: [
          "Designed high-converting product landing pages for Meta Ads traffic.",
          "A/B tested headlines, images and CTAs; integrated ReConvert, UpCart, AfterSell, Klaviyo.",
          "Advanced customizations in HTML, CSS and JS on top of PageFly.",
        ],
      },
      {
        date: "Aug 2024 — Present",
        role: "E-commerce Operations",
        company: "FL International",
        bullets: [
          "Design and build funnels + listicle advertorials in PageFly with ERP integrations.",
          "Bilingual (EN/ES) email support, supplier coordination, disputes, refunds.",
          "Product-focused Spanish copywriting for landing pages.",
        ],
      },
      {
        date: "Mar 2025 — Jul 2025",
        role: "Store Builder & Funnel Builder",
        company: "Luminia International LLC",
        bullets: [
          "Full Shopify store builds with digital product setups and custom user flows.",
          "High-converting funnels, advertorials and interactive quizzes.",
          "Custom PageFly sections in HTML/CSS/JS.",
        ],
      },
      {
        date: "Jan 2024 — Jul 2024",
        role: "WordPress + WooCommerce Developer",
        company: "SpottedGal & NastyGal",
        bullets: [
          "Responsive WooCommerce sites with custom plugin/theme customization.",
          "SEO best practices and performance work — measurable ranking + traffic lift.",
        ],
      },
      {
        date: "Dec 2022 — Nov 2023",
        role: "Video Editor & Graphic Designer",
        company: "Media Fame LLC",
        bullets: [
          "Branded graphics across digital and print.",
          "Marketing videos for campaigns, social and client pitches.",
        ],
      },
      {
        date: "Mar 2018 — Sept 2022",
        role: "Shopify Developer & E-commerce Expert",
        company: "Nostros LLC",
        bullets: [
          "Custom Shopify builds aligned to brand identity.",
          "Inventory, order processing, supplier coordination, EN/ES email support.",
          "SEO and performance work that lifted traffic and conversions.",
        ],
      },
    ],
  },

  {
    key: "reviews",
    label: "Reviews",
    description: "Client testimonials shown in a carousel.",
    position: 6,
    heading: { num: "07", tag: "reviews", title: "What clients say", italic: "after we ship." },
    settingsFields: [],
    settings: {},
    itemLabel: "Review",
    itemFields: [
      { key: "name", label: "Client name", type: "text" },
      { key: "role", label: "Their role", type: "text" },
      { key: "body", label: "Testimonial", type: "textarea" },
      { key: "tag", label: "Project tag", type: "text" },
    ],
    items: [
      {
        name: "Emily R.",
        role: "Founder, Skincare DTC",
        body: "Rafael rebuilt our Shopify theme from scratch and doubled our conversion rate. Fast, meticulous, and actually understands merchandising.",
        tag: "Shopify Plus · Theme rebuild",
      },
      {
        name: "Marcus L.",
        role: "CMO, Apparel Brand",
        body: "He turned around a broken PageFly funnel in 48 hours. Our AOV jumped 22% within two weeks. Total pro — clear comms, zero drama.",
        tag: "PageFly · Funnel rescue",
      },
      {
        name: "Nadia K.",
        role: "Ecom Manager, Home Goods",
        body: "Klaviyo flows, checkout tweaks, Liquid customizations — Rafael handled it all. Feels like having a senior engineer on retainer.",
        tag: "Klaviyo · Liquid dev",
      },
      {
        name: "Diego S.",
        role: "Agency Owner",
        body: "White-labeled him on 6 client stores. Every ticket shipped on time, pixel-perfect. He's now our go-to Shopify specialist.",
        tag: "Agency · White-label",
      },
      {
        name: "Priya M.",
        role: "Founder, Wellness Startup",
        body: "From Figma to a live, converting store in three weeks. Rafael cares about performance and details most devs skip. 10/10.",
        tag: "0→1 · Full build",
      },
    ],
  },

  {
    key: "stack",
    label: "Stack",
    description: "Your tools, grouped into cards.",
    position: 7,
    heading: { num: "08", tag: "stack", title: "The tools,", italic: "the whole toolbox." },
    settingsFields: [],
    settings: {},
    itemLabel: "Group",
    itemFields: [
      { key: "label", label: "Group name", type: "text" },
      { key: "items", label: "Tools", type: "list" },
    ],
    items: [
      {
        label: "E-commerce & Platforms",
        items: [
          "Shopify",
          "Shopify Plus",
          "Storefront API",
          "Admin API",
          "WordPress",
          "WooCommerce",
        ],
      },
      {
        label: "Page & Funnel Builders",
        items: ["Replo", "PageFly", "GemPages", "Funnelish", "Sales Funnels", "Advertorials"],
      },
      {
        label: "Languages & Core Tech",
        items: ["Liquid", "JavaScript", "HTML", "CSS", "JSON", "React", "Node.js", "GraphQL"],
      },
      {
        label: "Marketing & CRO",
        items: ["CRO", "A/B Testing", "Klaviyo", "Meta Pixel", "Conversion Tracking"],
      },
      {
        label: "Features & SEO",
        items: [
          "SEO Optimization",
          "Bundling Systems",
          "Subscription Systems",
          "Payment Integrations",
        ],
      },
      { label: "Design & Tools", items: ["Figma", "Photoshop", "ClickUp", "Notion", "Slack"] },
    ],
  },

  {
    key: "contact",
    label: "Contact",
    description: "The enquiry form, direct links, and footer.",
    position: 8,
    heading: {
      num: "08",
      tag: "contact",
      title: "Let's build",
      italic: "something that converts.",
    },
    settingsFields: [
      { key: "description", label: "Intro paragraph", type: "textarea" },
      { key: "nameLabel", label: "Name label", type: "text" },
      { key: "namePlaceholder", label: "Name placeholder", type: "text" },
      { key: "emailLabel", label: "Email label", type: "text" },
      { key: "emailPlaceholder", label: "Email placeholder", type: "text" },
      { key: "messageLabel", label: "Message label", type: "text" },
      { key: "messagePlaceholder", label: "Message placeholder", type: "text" },
      { key: "submitLabel", label: "Submit button", type: "text" },
      { key: "sendingLabel", label: "Sending label", type: "text" },
      { key: "successTitle", label: "Success title", type: "text" },
      { key: "successBody", label: "Success message", type: "textarea" },
      {
        key: "linksLabel",
        label: "Links heading",
        type: "text",
        help: "e.g. // Direct Contact",
      },
      {
        key: "footerLeft",
        label: "Footer left",
        type: "text",
        help: "Shown after the year, e.g. Rafael Susano · Shopify Partner",
      },
      { key: "footerRight", label: "Footer right", type: "text" },
    ],
    settings: {
      description:
        "Got a Shopify build, a landing page, or a custom feature that needs an experienced hand? Send a message directly, or reach out using the direct links.",
      nameLabel: "Name",
      namePlaceholder: "Your name",
      emailLabel: "Email",
      emailPlaceholder: "email@example.com",
      messageLabel: "Message",
      messagePlaceholder: "Tell me about your project...",
      submitLabel: "Send Message",
      sendingLabel: "Sending...",
      successTitle: "Message sent successfully!",
      successBody: "Thank you for reaching out, Rafael will get back to you shortly.",
      linksLabel: "// Direct Contact",
      footerLeft: "Rafael Susano · Shopify Partner",
      footerRight: "Built by Rafael Susano",
    },
    itemLabel: "Link",
    itemFields: [
      { key: "label", label: "Label", type: "text" },
      { key: "href", label: "URL", type: "text", help: "Use mailto: for email links." },
      {
        key: "icon",
        label: "Icon",
        type: "select",
        options: [
          { label: "None", value: "none" },
          { label: "Email", value: "mail" },
          { label: "GitHub", value: "github" },
          { label: "LinkedIn", value: "linkedin" },
          { label: "Upwork", value: "upwork" },
        ],
      },
      {
        key: "style",
        label: "Style",
        type: "select",
        options: [
          { label: "Primary", value: "primary" },
          { label: "Outline", value: "outline" },
        ],
      },
    ],
    items: [
      {
        label: "Email me",
        href: "mailto:rsusano123s@gmail.com",
        icon: "none",
        style: "primary",
      },
      {
        label: "GitHub · @rsusano",
        href: "https://github.com/rsusano",
        icon: "none",
        style: "outline",
      },
      {
        label: "LinkedIn · Rafael Susano",
        href: "https://www.linkedin.com/in/rafael-susano/",
        icon: "linkedin",
        style: "outline",
      },
      {
        label: "Upwork · Top-Rated",
        href: "https://www.upwork.com/freelancers/~01c2f2fbb4c2fa2b8b",
        icon: "upwork",
        style: "outline",
      },
    ],
  },
];

export const SECTION_MAP = new Map(SECTIONS.map((s) => [s.key, s]));

export function getDefinition(key: string): SectionDefinition | undefined {
  return SECTION_MAP.get(key as SectionKey);
}

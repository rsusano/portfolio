export type ProjectMedia =
  | {
      kind: "image";
      src: string;
      caption?: string;
      headline?: string;
      description?: string;
    }
  | {
      kind: "video";
      src: string;
      caption?: string;
      headline?: string;
      description?: string;
      poster?: string;
    };

export type Project = {
  slug: string;
  title: string;
  role: string;
  /** Short line shown on the grid card. */
  blurb: string;
  /** Full write-up shown in the modal. */
  description: string;
  skills: string[];
  cover: string;
  published: string;
  media: ProjectMedia[];
  link?: { label: string; url: string; note?: string };
};

/**
 * Cover/media paths point at /public/projects/*. Any file that isn't there yet
 * falls back to a branded placeholder, so real screenshots can be dropped in
 * later without touching the components.
 */
export const projects: Project[] = [
  {
    slug: "figma-to-shopify-cro-product-page",
    title: "Figma to Shopify: CRO Product Page with Custom Bundle & Subscription",
    role: "Shopify Theme Developer",
    blurb: "Zero-app OS 2.0 product page with a dynamic bundle picker and subscribe & save toggle.",
    description:
      "Converted a Figma design into a custom Shopify OS 2.0 product page section with zero apps required. Built a dynamic bundle picker that instantly swaps variant ID, quantity, and price on card select. Added a subscribe and save toggle that injects or removes the selling_plan field in real time, compatible with Recharge, Skio, and native Shopify Subscriptions. All elements including badges, trust signals, carousel, benefits grid, and rating block are configurable via the Theme Editor. No code edits needed. Built for DTC brands that want CRO results without bloating their app stack.",
    skills: [
      "Shopify Development",
      "Liquid",
      "JavaScript",
      "Conversion Rate Optimization",
      "Theme Development",
    ],
    cover: "/projects/figma-to-shopify-cro-product-page/cover.png",
    published: "Mar 18, 2026",
    media: [
      {
        kind: "video",
        src: "/projects/figma-to-shopify-cro-product-page/demo.mp4",
        caption: "Demo Video",
      },
      {
        kind: "image",
        src: "/projects/figma-to-shopify-cro-product-page/figma.png",
        caption: "Figma Design: Desktop and Mobile",
      },
    ],
    link: {
      label: "Check It Here",
      url: "https://ecomlanderstest.myshopify.com/products/turmeric-curcumin-capsules-1000mg",
      note: "Password: 1",
    },
  },
  {
    slug: "custom-shopify-cro-cart-drawer",
    title: "Custom Shopify CRO Cart Drawer (Mobile-First)",
    role: "Shopify Theme Developer",
    blurb:
      "Theme-native cart drawer with free shipping progress, upsells, and zero monthly app fees.",
    description:
      "A mobile-first cart drawer built entirely in Liquid and JSON schema, with no app dependency and no monthly fees. Includes a free shipping progress bar, smart cross-sell and in-cart upsells, built-in trust signals, and quantity and discount handling that updates without a page reload. Every block is fully customizable from the Theme Editor and built for performance and scalability on high-traffic stores.",
    skills: ["Shopify Development", "Liquid", "JSON Schema", "CRO", "Mobile-First"],
    cover: "/projects/custom-shopify-cro-cart-drawer/cover.png",
    published: "Feb 2, 2026",
    media: [
      {
        kind: "video",
        src: "/projects/custom-shopify-cro-cart-drawer/demo.mp4",
        caption: "Demo Video",
      },
      {
        kind: "image",
        src: "/projects/custom-shopify-cro-cart-drawer/drawer.png",
        caption: "Cart drawer states: empty, progress bar, upsell",
      },
    ],
  },
  {
    slug: "seranova-beauty-store",
    title: "Seranova Beauty Store Development and Design",
    role: "Shopify Theme Developer",
    blurb: "Full storefront design and build for a skincare brand, from homepage to checkout.",
    description:
      "End-to-end store development and design for a beauty and skincare brand. Built a custom homepage with hero, bestsellers, ingredient storytelling, and social proof modules, plus collection and product templates tuned for mobile conversion. Delivered a fast, responsive theme with reusable sections the client can rearrange themselves.",
    skills: ["Shopify Development", "Web Design", "Liquid", "Responsive Design"],
    cover: "/projects/seranova-beauty-store/cover.png",
    published: "Jan 12, 2026",
    media: [
      {
        kind: "image",
        src: "/projects/seranova-beauty-store/homepage.png",
        caption: "Homepage: Desktop and Mobile",
      },
    ],
  },
  {
    slug: "moringa-oil-skincare-kit-gempages",
    title: "Moringa Oil Skincare Kit Product Page (GemPages Build)",
    role: "Landing Page Developer",
    blurb: "High-converting GemPages product page with bundle offers and conversion-led layout.",
    description:
      "Designed and built a conversion-focused product page in GemPages for a skincare kit. Structured the page around a clear offer stack: hero with benefit-led headline, bundle pricing tiers, ingredient breakdown, before and after proof, review wall, and an FAQ that handles objections before checkout. Fully responsive and editable by the client without developer help.",
    skills: ["GemPages", "Landing Page", "CRO", "Web Design"],
    cover: "/projects/moringa-oil-skincare-kit-gempages/cover.png",
    published: "Dec 4, 2025",
    media: [
      {
        kind: "image",
        src: "/projects/moringa-oil-skincare-kit-gempages/page.png",
        caption: "Full page: Desktop and Mobile",
      },
    ],
  },
  {
    slug: "sample-project-five",
    title: "Sample Project Five",
    role: "Shopify Theme Developer",
    blurb: "Replace this entry with a real project — the structure is ready to fill in.",
    description:
      "Placeholder entry. Swap the title, role, description, skills, and media paths in src/data/projects.ts to publish a real project here.",
    skills: ["Shopify Development", "Liquid"],
    cover: "/projects/sample-project-five/cover.png",
    published: "Nov 2025",
    media: [{ kind: "image", src: "/projects/sample-project-five/shot.png" }],
  },
  {
    slug: "sample-project-six",
    title: "Sample Project Six",
    role: "Landing Page Developer",
    blurb: "Replace this entry with a real project — the structure is ready to fill in.",
    description:
      "Placeholder entry. Swap the title, role, description, skills, and media paths in src/data/projects.ts to publish a real project here.",
    skills: ["Replo", "CRO"],
    cover: "/projects/sample-project-six/cover.png",
    published: "Oct 2025",
    media: [{ kind: "image", src: "/projects/sample-project-six/shot.png" }],
  },
  {
    slug: "sample-project-seven",
    title: "Sample Project Seven",
    role: "Shopify Theme Developer",
    blurb: "Replace this entry with a real project — the structure is ready to fill in.",
    description:
      "Placeholder entry. Swap the title, role, description, skills, and media paths in src/data/projects.ts to publish a real project here.",
    skills: ["Shopify Plus", "Speed Optimization"],
    cover: "/projects/sample-project-seven/cover.png",
    published: "Sep 2025",
    media: [{ kind: "image", src: "/projects/sample-project-seven/shot.png" }],
  },
];

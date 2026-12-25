import type { LucideIcon } from "lucide-react";
import {
  Clock,
  Github,
  Globe,
  Image as ImageIcon,
  Layers,
  Linkedin,
  Mail,
  Mailbox,
  MapPin,
} from "lucide-react";
import type { IconType } from "react-icons";
import {
  SiCss,
  SiFigma,
  SiGit,
  SiHtml5,
  SiJavascript,
  SiNodedotjs,
  SiReact,
  SiShopify,
  SiTailwindcss,
  SiTypescript,
  SiUpwork,
  SiWoo,
  SiWordpress,
} from "react-icons/si";

export type ProfileIcon = LucideIcon | IconType;

const FACT_ICONS: Record<string, ProfileIcon> = {
  mapPin: MapPin,
  globe: Globe,
  mail: Mail,
  clock: Clock,
};

const STACK_ICONS: Record<string, ProfileIcon> = {
  shopify: SiShopify,
  html5: SiHtml5,
  css: SiCss,
  javascript: SiJavascript,
  typescript: SiTypescript,
  react: SiReact,
  tailwind: SiTailwindcss,
  nodejs: SiNodedotjs,
  wordpress: SiWordpress,
  woo: SiWoo,
  figma: SiFigma,
  git: SiGit,
  layers: Layers,
  mail: Mailbox,
  image: ImageIcon,
};

const SOCIAL_ICONS: Record<string, ProfileIcon> = {
  github: Github,
  linkedin: Linkedin,
  upwork: SiUpwork,
  mail: Mail,
};

export function factIcon(key: string): ProfileIcon {
  return FACT_ICONS[key] ?? MapPin;
}

export function stackIcon(key: string): ProfileIcon {
  return STACK_ICONS[key] ?? Layers;
}

export function socialIcon(key: string): ProfileIcon {
  return SOCIAL_ICONS[key] ?? Mail;
}

export function clampPct(raw: string, fallback = 0): number {
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(100, Math.max(0, parsed));
}

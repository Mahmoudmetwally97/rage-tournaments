export type Locale = 'ar' | 'en';

/** Everything that makes one copy of the site look and feel like "its own server". */
export type BrandConfig = {
  /** Short id of this preset (file name). */
  id: string;
  /** Full site name, shown in titles, footer, share cards. Example: "RAGE TOURNAMENTS". */
  name: string;
  /** Big word in the top bar. Example: "RAGE". */
  wordmark: string;
  /** Small word under the wordmark, per language. */
  sublabel: { en: string; ar: string };
  /** One line used in the footer and the page description. */
  tagline: { en: string; ar: string };
  /** Short prefix used for generated registration codes. Example: "RAGE". */
  codePrefix: string;
  /** Name of the optional external account players can link (or null to hide the wording). */
  accountName: string;
  /** Example email shown in the sign-up field. */
  emailPlaceholder: string;
  /** Example in-game name shown in registration fields. */
  ignPlaceholder: string;
  /** Images, files inside /public. */
  images: {
    /** Logo mark (square or wide, transparent PNG). */
    logo: string;
    /** Hero + default tournament cover. */
    cover: string;
    /** Share image (1200x630). */
    og: string;
  };
  colors: {
    /** Main brand color: buttons, highlights, lines. */
    accent: string;
    /** Accent when hovered. */
    accentHover: string;
    /** Text color placed ON the accent (must be readable). */
    accentInk: string;
    /** Page background. */
    bg: string;
    /** Cards. */
    surface: string;
    /** Raised cards and inputs. */
    elevated: string;
    /** Prize color. Keep gold, only for prizes. */
    gold: string;
  };
  links: {
    website: { label: string; url: string } | null;
    discord: string | null;
    facebook: string | null;
  };
  game: {
    /** Game name, English and Arabic. */
    en: string;
    ar: string;
  };
  /** Which tournament types the admin can create in this copy. */
  modes: {
    ffa: boolean;
    teamSd: boolean;
    duels: boolean;
    /** The "Sniper 1v1" variant is CrossFire specific. Turn it off for other games. */
    sniperVariant: boolean;
  };
  locales: {
    /** Languages the site serves. One entry hides the language switch. */
    enabled: Locale[];
    default: Locale;
  };
};

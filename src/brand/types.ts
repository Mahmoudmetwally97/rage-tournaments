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
  /**
   * IMAGE SLOTS. Put the files in /public/brand and write the path here. Same file name = overwrite in place.
   * See docs/NEW_COPY_SETUP.md for sizes and where each one shows.
   */
  images: {
    /** Wide logo. Shows on the login/sign-up card and the featured tournament card on the home page.
     *  Transparent PNG, about 850x340 (2.5:1), light on dark. */
    logo: string;
    /** Top bar logo. Optional: null keeps the text wordmark. When set, the image replaces the wordmark.
     *  Transparent PNG, about 400x120, height shows at 32px. */
    navLogo: string | null;
    /** Hero background on the home page AND the default art for every tournament without its own cover
     *  (tournament cards, tournament page, admin). 1672x941 (16:9) PNG or JPG, keep under 500 KB. Subject on the right. */
    cover: string;
    /** Share image shown when the link is posted on Discord/WhatsApp/Facebook. 1200x630 JPG. */
    og: string;
    /** Browser tab icon. Square, 64x64 or larger, .ico or .png. */
    favicon: string;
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

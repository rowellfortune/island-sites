/** Locale codes the builder can generate. */
export type Locale = "en" | "nl";

/** Market-specific defaults injected into prompts and the renderer. */
export interface RegionPreset {
  code: "GY" | "SR";
  country: string;
  currency: string;
  /** International dialling prefix without the plus sign. */
  dialCode: string;
  defaultLocales: Locale[];
  /** Hints for the model so copy sounds local, not generic. */
  promptNotes: string;
}

export const REGIONS: Record<"GY" | "SR", RegionPreset> = {
  GY: {
    code: "GY",
    country: "Guyana",
    currency: "GYD",
    dialCode: "592",
    defaultLocales: ["en"],
    promptNotes:
      "Guyanese English. Use GYD for prices. Georgetown, Berbice, Essequibo, Linden are common places. " +
      "WhatsApp is the main contact channel. Avoid American idioms such as 'zip code'.",
  },
  SR: {
    code: "SR",
    country: "Suriname",
    currency: "SRD",
    dialCode: "597",
    defaultLocales: ["en", "nl"],
    promptNotes:
      "Suriname. Dutch is the official language, English is common in business. Use SRD for prices; " +
      "many businesses also quote USD. Paramaribo, Wanica, Nickerie, Albina are common places. " +
      "WhatsApp is the main contact channel. Dutch copy must use Surinamese business Dutch, not Flemish.",
  },
};

/**
 * Normalise a local phone number to digits-only international format.
 * Example: ("597", "811-2345") -> "5978112345".
 */
export function toInternationalPhone(dialCode: string, raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith(dialCode) && digits.length > dialCode.length + 5) return digits;
  return dialCode + digits.replace(/^0+/, "");
}

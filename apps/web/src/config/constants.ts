import { DEFAULT_COUNTRY } from "@kairiq-monorepo/api";
import worldCountries from "world-countries";
import { hasFlag } from "country-flag-icons";
import getUnicodeFlagIcon from "country-flag-icons/unicode";

// ─── Countries ───────────────────────────────────────────

export interface Country {
  /** ISO 3166-1 alpha-2 code (e.g. "US") */
  code: string;
  /** Common English name (e.g. "United States") */
  name: string;
  /** Unicode emoji flag (e.g. "🇺🇸") */
  flag: string;
  /** Has an SVG flag icon in country-flag-icons */
  hasSvgFlag: boolean;
}

/** All countries derived from world-countries + country-flag-icons */
export const COUNTRIES: Country[] = worldCountries
  .map((c) => ({
    code: c.cca2,
    name: c.name.common,
    flag: getUnicodeFlagIcon(c.cca2),
    hasSvgFlag: hasFlag(c.cca2),
  }))
  .sort((a, b) => a.name.localeCompare(b.name));

/** Quick lookup map: code -> Country */
export const COUNTRY_MAP = new Map(COUNTRIES.map((c) => [c.code, c]));

/** Helper: get country by code */
export function getCountry(code: string): Country | undefined {
  return COUNTRY_MAP.get(code.toUpperCase());
}

/** Helper: get country name by code */
export function getCountryName(code: string): string {
  return COUNTRY_MAP.get(code.toUpperCase())?.name ?? code;
}

/** Helper: get flag by code (unicode emoji) */
export function getCountryFlag(code: string): string {
  return COUNTRY_MAP.get(code.toUpperCase())?.flag ?? "";
}

/**
 * Commonly used countries pinned to the top of selectors.
 * These are the main App Store markets.
 */
export const PINNED_COUNTRY_CODES = [
  "US",
  "GB",
  "CA",
  "AU",
  "DE",
  "FR",
  "ES",
  "BR",
  "MX",
  "AR",
  "JP",
  "KR",
  "CN",
  "IN",
  "IT",
] as const;

/** Default country for new tracked apps (shared with API/types) */
export const DEFAULT_COUNTRY_CODE = DEFAULT_COUNTRY;

// ─── iTunes API ──────────────────────────────────────────

/** iTunes Search API base URL */
export const ITUNES_SEARCH_URL = "https://itunes.apple.com/search";
export const ITUNES_LOOKUP_URL = "https://itunes.apple.com/lookup";

/** Search cache TTL in minutes */
export const SEARCH_CACHE_TTL_MINUTES = 60;

/** Max search results from iTunes API (hard cap is 200) */
export const MAX_SEARCH_RESULTS = 200;

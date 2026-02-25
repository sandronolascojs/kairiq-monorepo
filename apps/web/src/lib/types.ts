// ─── iTunes Search API raw response types ────────────────

export interface ITunesSearchResponse {
  resultCount: number;
  results: ITunesAppResult[];
}

export interface ITunesAppResult {
  trackId: number;
  trackName: string;
  bundleId: string;
  artworkUrl60: string;
  artworkUrl100: string;
  artworkUrl512: string;
  artistName: string;
  artistId: number;
  sellerName?: string;
  primaryGenreName: string;
  genreIds: string[];
  genres: string[];
  averageUserRating?: number;
  userRatingCount?: number;
  averageUserRatingForCurrentVersion?: number;
  userRatingCountForCurrentVersion?: number;
  price?: number;
  formattedPrice?: string;
  currency?: string;
  trackViewUrl: string;
  description?: string;
  releaseDate?: string;
  currentVersionReleaseDate?: string;
  version?: string;
  minimumOsVersion?: string;
  fileSizeBytes?: string;
  contentAdvisoryRating?: string;
  advisories?: string[];
  screenshotUrls?: string[];
  ipadScreenshotUrls?: string[];
  languageCodesISO2A?: string[];
  releaseNotes?: string;
  sellerUrl?: string;
  isGameCenterEnabled?: boolean;
  features?: string[];
}

// ─── Normalized app types (internal) ─────────────────────

export interface AppSearchResult {
  /** Position in search results (1-indexed) */
  position: number;
  /** Apple trackId as string */
  appId: string;
  /** App name */
  appName: string;
  /** App Store URL */
  appStoreUrl: string;
  /** App icon URL (100px) */
  iconUrl: string;
  /** Developer / artist name */
  developerName: string;
  /** Primary category */
  category: string;
  /** Average rating (0-5) */
  averageRating: number | null;
  /** Total rating count */
  ratingCount: number;
  /** Price (0 = free) */
  price: number;
  /** Formatted price string */
  formattedPrice?: string;
  /** Bundle ID */
  bundleId: string;
  /** App description */
  description?: string;
  /** Current app version */
  version?: string;
  /** File size in bytes (string from API) */
  fileSizeBytes?: string;
  /** Age rating e.g. "12+" */
  contentAdvisoryRating?: string;
  /** Minimum iOS version */
  minimumOsVersion?: string;
  /** Original release date */
  releaseDate?: string;
  /** Current version release date */
  currentVersionReleaseDate?: string;
  /** What's new in this version */
  releaseNotes?: string;
  /** Developer website */
  sellerUrl?: string;
  /** Languages */
  languageCodesISO2A?: string[];
  /** Screenshot URLs */
  screenshotUrls?: string[];
  /** iPad screenshot URLs */
  ipadScreenshotUrls?: string[];
  /** Registered seller name (may differ from developer name) */
  sellerName?: string;
  /** All genres (not just primary) */
  genres?: string[];
  /** Content advisories e.g. "Infrequent/Mild Violence" */
  advisories?: string[];
  /** Current version average rating */
  currentVersionRating?: number | null;
  /** Current version rating count */
  currentVersionRatingCount?: number;
  /** Game Center enabled */
  isGameCenterEnabled?: boolean;
  /** Universal app, etc. */
  features?: string[];
  /** Currency code e.g. "USD" */
  currency?: string;
}

export interface AppSearchParams {
  term: string;
  country: string; // ISO 3166-1 alpha-2
  limit?: number;
}

export interface AppSearchResponse {
  term: string;
  country: string;
  results: AppSearchResult[];
  totalResults: number;
  cachedAt?: string;
}

// ─── Tracking types ──────────────────────────────────────

export type RankChangeType = "IMPROVED" | "DROPPED" | "STABLE" | "NEW" | "LOST";

export interface RankDelta {
  type: RankChangeType;
  /** Positive = improved, negative = dropped, null = new/lost */
  delta: number | null;
  currentRank: number | null;
  previousRank: number | null;
}

export interface DashboardStats {
  totalTrackedApps: number;
  totalActiveKeywords: number;
  avgLatestRank: number | null;
  improvedToday: number;
  droppedToday: number;
  notFoundToday: number;
}

export interface RecentRankChange {
  keywordId: string;
  keyword: string;
  country: string;
  appName: string;
  appId: string;
  currentRank: number | null;
  previousRank: number | null;
  changeType: RankChangeType;
  checkedAt: string;
}

// ─── Top app summary (stored in snapshot JSON) ───────────

export interface TopAppSummary {
  position: number;
  appId: string;
  appName: string;
  developerName: string;
  iconUrl: string;
  averageRating: number | null;
  ratingCount: number;
}

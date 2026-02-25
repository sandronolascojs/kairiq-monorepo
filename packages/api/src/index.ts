/**
 * @kairiq-monorepo/api
 *
 * Full tRPC API implementation with type exports.
 * Following the pattern from https://github.com/rizrmdhn/hono-trpc-next-expo
 */

// Export inference helpers
export type { inferRouterInputs, inferRouterOutputs } from "@trpc/server";
// Export tRPC setup
export { type Context, createContext } from "./context";
export type { AppRouter } from "./routers/index";
// Export the main router and its type
export { appRouter } from "./routers/index";
export {
	createCallerFactory,
	protectedProcedure,
	publicProcedure,
	router,
} from "./trpc";

// Re-export shared enums and types for client use
export {
	CHART_TYPE_SLUG,
	DEFAULT_COUNTRY,
	STORE,
	type ChartTypeSlug,
	type CountryCode,
	type Store,
} from "@kairiq-monorepo/types";

// Re-export shared types for convenience
export interface AppSearchResult {
	position: number;
	appId: string;
	appName: string;
	appStoreUrl: string;
	iconUrl: string;
	developerName: string;
	category: string;
	averageRating: number | null;
	ratingCount: number;
	price: number;
	formattedPrice?: string;
	bundleId: string;
}

export type RankChangeType = "IMPROVED" | "DROPPED" | "STABLE" | "NEW" | "LOST";

export interface ChartEntry {
	position: number;
	id: string;
	name: string;
	artistName: string;
	artworkUrl100: string;
	url: string;
	primaryGenreName?: string;
	genres?: string[];
	averageRating: number | null;
	ratingCount: number;
	price: number;
	formattedPrice: string;
	currency?: string;
	fileSizeBytes?: string;
	contentAdvisoryRating?: string;
	minimumOsVersion?: string;
	version?: string;
	releaseDate?: string;
	currentVersionReleaseDate?: string;
	description?: string;
	releaseNotes?: string;
	sellerName?: string;
	sellerUrl?: string;
	bundleId?: string;
	languageCodesISO2A?: string[];
	screenshotUrls?: string[];
	ipadScreenshotUrls?: string[];
	advisories?: string[];
	isGameCenterEnabled?: boolean;
	features?: string[];
}

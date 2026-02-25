/**
 * Shared types for tRPC routers.
 */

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

/**
 * Tracked Apps Service
 *
 * Business logic layer for tracked apps operations.
 */

import { ITunesSearchAPI } from "@kairiq-monorepo/scraper";
import type { Store } from "@kairiq-monorepo/types";
import type { TrackedAppsRepository } from "../repositories/tracked-apps-repository";

export class TrackedAppsService {
	private itunesApi = new ITunesSearchAPI();

	constructor(private repository: TrackedAppsRepository) {}

	async listAll(userId: string) {
		const apps = await this.repository.findAllByUser(userId, false);
		// Surface storeAppId as appId for frontend compatibility
		return apps.map((r) => ({ ...r, appId: r.storeAppId }));
	}

	async listPaginated(userId: string, page = 1, limit = 12) {
		const result = await this.repository.findPaginated(userId, {
			page,
			limit,
			isArchived: false,
		});

		// Add stub keyword count — tracked_keyword FK not joined here for perf
		return {
			...result,
			items: result.items.map((app) => ({ ...app, _count: { keywords: 0 } })),
		};
	}

	async getById(id: string, userId: string) {
		const app = await this.repository.findById(id, userId);
		if (!app) {
			throw new Error("App not found");
		}
		return { ...app, appId: app.storeAppId };
	}

	async create(userId: string, appId: string, country: string, store: Store) {
		const normalizedCountry = country.toUpperCase();

		// Check if already tracked
		const existing = await this.repository.findByStoreAppId(
			appId,
			userId,
			store,
		);

		if (existing) {
			// Unarchive if previously archived
			if (existing.isArchived) {
				await this.repository.unarchive(existing.id, userId);
			}
			return { id: existing.id, created: false };
		}

		// Fetch app metadata from iTunes
		const app = await this.itunesApi.lookup(appId, normalizedCountry);
		if (!app) {
			throw new Error(`App ID ${appId} not found in the App Store`);
		}

		const inserted = await this.repository.create({
			userId,
			storeAppId: String(app.trackId),
			store,
			appName: app.trackName,
			appStoreUrl: app.trackViewUrl,
			iconUrl: app.artworkUrl100,
			developerName: app.artistName,
			category: app.primaryGenreName ?? null,
			defaultCountry: normalizedCountry,
			bundleId: app.bundleId ?? null,
			description: app.description ?? null,
			version: app.version ?? null,
			fileSizeBytes: app.fileSizeBytes ? Number(app.fileSizeBytes) : null,
			price: app.price ?? null,
			formattedPrice: app.formattedPrice ?? null,
			contentAdvisoryRating: app.contentAdvisoryRating ?? null,
			minimumOsVersion: app.minimumOsVersion ?? null,
			sellerName: app.sellerName ?? null,
			sellerUrl: app.sellerUrl ?? null,
			genres: app.genres ?? null,
		});

		if (!inserted) {
			throw new Error("Failed to create app");
		}

		return { id: inserted.id, created: true };
	}

	async getItunesDetail(appId: string, country: string) {
		const app = await this.itunesApi.lookup(appId, country.toUpperCase());
		if (!app) return null;

		return {
			appId: String(app.trackId),
			appName: app.trackName,
			appStoreUrl: app.trackViewUrl,
			iconUrl: app.artworkUrl100,
			developerName: app.artistName,
			category: app.primaryGenreName ?? null,
			bundleId: app.bundleId ?? null,
			description: app.description ?? null,
			version: app.version ?? null,
			releaseDate: app.releaseDate ?? null,
			currentVersionReleaseDate: app.currentVersionReleaseDate ?? null,
			releaseNotes: app.releaseNotes ?? null,
			fileSizeBytes: app.fileSizeBytes ?? null,
			price: app.price ?? 0,
			formattedPrice: app.formattedPrice ?? "Free",
			contentAdvisoryRating: app.contentAdvisoryRating ?? null,
			minimumOsVersion: app.minimumOsVersion ?? null,
			sellerName: app.sellerName ?? null,
			sellerUrl: app.sellerUrl ?? null,
			genres: app.genres ?? [],
			languageCodesISO2A: app.languageCodesISO2A ?? [],
			screenshotUrls: app.screenshotUrls ?? [],
			ipadScreenshotUrls: app.ipadScreenshotUrls ?? [],
			averageRating: app.averageUserRating ?? null,
			ratingCount: app.userRatingCount ?? 0,
			currentVersionRating: app.averageUserRatingForCurrentVersion ?? null,
			currentVersionRatingCount: app.userRatingCountForCurrentVersion ?? null,
			isGameCenterEnabled: false,
			features: [] as string[],
			advisories: [] as string[],
		};
	}

	async archive(id: string, userId: string) {
		const updated = await this.repository.archive(id, userId);
		if (!updated) {
			throw new Error("App not found");
		}
		return { success: true };
	}

	async unarchive(id: string, userId: string) {
		const updated = await this.repository.unarchive(id, userId);
		if (!updated) {
			throw new Error("App not found");
		}
		return { success: true };
	}

	async listArchived(userId: string) {
		return this.repository.findAllByUser(userId, true);
	}
}

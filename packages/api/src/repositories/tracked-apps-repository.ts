/**
 * Tracked Apps Repository
 *
 * Data access layer for tracked_app table operations.
 */

import type { Database } from "@kairiq-monorepo/db";
import { trackedApp } from "@kairiq-monorepo/db/schema/tracked-apps";
import type { Store } from "@kairiq-monorepo/types";
import { and, asc, count, desc, eq } from "drizzle-orm";

export class TrackedAppsRepository {
	constructor(private db: Database) {}

	async findAllByUser(userId: string, isArchived = false) {
		return this.db
			.select({
				id: trackedApp.id,
				storeAppId: trackedApp.storeAppId,
				store: trackedApp.store,
				appName: trackedApp.appName,
				iconUrl: trackedApp.iconUrl,
				developerName: trackedApp.developerName,
				category: trackedApp.category,
				defaultCountry: trackedApp.defaultCountry,
				updatedAt: trackedApp.updatedAt,
			})
			.from(trackedApp)
			.where(
				and(
					eq(trackedApp.userId, userId),
					eq(trackedApp.isArchived, isArchived),
				),
			)
			.orderBy(
				isArchived ? desc(trackedApp.updatedAt) : asc(trackedApp.appName),
			);
	}

	async findPaginated(
		userId: string,
		options: { page: number; limit: number; isArchived?: boolean },
	) {
		const { page, limit, isArchived = false } = options;
		const offset = (page - 1) * limit;

		const items = await this.db
			.select({
				id: trackedApp.id,
				appId: trackedApp.storeAppId,
				storeAppId: trackedApp.storeAppId,
				store: trackedApp.store,
				appName: trackedApp.appName,
				iconUrl: trackedApp.iconUrl,
				developerName: trackedApp.developerName,
				category: trackedApp.category,
				defaultCountry: trackedApp.defaultCountry,
				appStoreUrl: trackedApp.appStoreUrl,
				updatedAt: trackedApp.updatedAt,
			})
			.from(trackedApp)
			.where(
				and(
					eq(trackedApp.userId, userId),
					eq(trackedApp.isArchived, isArchived),
				),
			)
			.orderBy(asc(trackedApp.appName))
			.limit(limit)
			.offset(offset);

		const [countRow] = await this.db
			.select({ total: count() })
			.from(trackedApp)
			.where(
				and(
					eq(trackedApp.userId, userId),
					eq(trackedApp.isArchived, isArchived),
				),
			);

		const total = Number(countRow?.total ?? 0);

		return {
			items,
			total,
			page,
			totalPages: Math.ceil(total / limit),
		};
	}

	async findById(id: string, userId: string) {
		const [app] = await this.db
			.select()
			.from(trackedApp)
			.where(and(eq(trackedApp.id, id), eq(trackedApp.userId, userId)))
			.limit(1);

		return app ?? null;
	}

	async findByStoreAppId(storeAppId: string, userId: string, store: Store) {
		const [app] = await this.db
			.select({ id: trackedApp.id, isArchived: trackedApp.isArchived })
			.from(trackedApp)
			.where(
				and(
					eq(trackedApp.userId, userId),
					eq(trackedApp.storeAppId, storeAppId),
					eq(trackedApp.store, store),
				),
			)
			.limit(1);

		return app ?? null;
	}

	async create(data: {
		userId: string;
		storeAppId: string;
		store: Store;
		appName: string;
		appStoreUrl: string | null;
		iconUrl: string | null;
		developerName: string | null;
		category: string | null;
		defaultCountry: string;
		bundleId: string | null;
		description: string | null;
		version: string | null;
		fileSizeBytes: number | null;
		price: number | null;
		formattedPrice: string | null;
		contentAdvisoryRating: string | null;
		minimumOsVersion: string | null;
		sellerName: string | null;
		sellerUrl: string | null;
		genres: string[] | null;
	}) {
		const values: any = {
			userId: data.userId,
			storeAppId: data.storeAppId,
			store: data.store,
			appName: data.appName,
			defaultCountry: data.defaultCountry,
			metadataRefreshedAt: new Date(),
		};

		// Only add optional fields if they're not null
		if (data.appStoreUrl) values.appStoreUrl = data.appStoreUrl;
		if (data.iconUrl) values.iconUrl = data.iconUrl;
		if (data.developerName) values.developerName = data.developerName;
		if (data.category) values.category = data.category;
		if (data.bundleId) values.bundleId = data.bundleId;
		if (data.description) values.description = data.description;
		if (data.version) values.version = data.version;
		if (data.fileSizeBytes !== null) values.fileSizeBytes = data.fileSizeBytes;
		if (data.price !== null) values.price = data.price;
		if (data.formattedPrice) values.formattedPrice = data.formattedPrice;
		if (data.contentAdvisoryRating)
			values.contentAdvisoryRating = data.contentAdvisoryRating;
		if (data.minimumOsVersion) values.minimumOsVersion = data.minimumOsVersion;
		if (data.sellerName) values.sellerName = data.sellerName;
		if (data.sellerUrl) values.sellerUrl = data.sellerUrl;
		if (data.genres) values.genres = data.genres;

		const [inserted] = await this.db
			.insert(trackedApp)
			.values(values)
			.returning();

		return inserted ?? null;
	}

	async update(
		id: string,
		userId: string,
		data: Partial<typeof trackedApp.$inferInsert>,
	) {
		const [updated] = await this.db
			.update(trackedApp)
			.set({ ...data, updatedAt: new Date() })
			.where(and(eq(trackedApp.id, id), eq(trackedApp.userId, userId)))
			.returning({ id: trackedApp.id });

		return updated ?? null;
	}

	async archive(id: string, userId: string) {
		return this.update(id, userId, { isArchived: true });
	}

	async unarchive(id: string, userId: string) {
		return this.update(id, userId, { isArchived: false });
	}
}

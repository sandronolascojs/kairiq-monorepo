import {
	CountryUserActivityService,
	KeywordPriorityService,
	KeywordService,
} from "@kairiq-monorepo/api/services";
import { CacheManager } from "@kairiq-monorepo/cache";
import { createDb, type Database } from "@kairiq-monorepo/db";

export interface RequestContext {
	db: Database;
	cache: CacheManager;
	services: {
		keywords: KeywordService;
		priority: KeywordPriorityService;
		countryActivity: CountryUserActivityService;
	};
}

export function createRequestContext(
	hyperdriveConnectionString: string,
	kvCache: KVNamespace,
): RequestContext {
	const db = createDb(hyperdriveConnectionString);
	const cache = new CacheManager(kvCache);

	const services = {
		keywords: new KeywordService(db),
		priority: new KeywordPriorityService(db),
		countryActivity: new CountryUserActivityService(db),
	};

	return { db, cache, services };
}

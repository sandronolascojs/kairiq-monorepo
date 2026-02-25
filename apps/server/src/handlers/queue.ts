/**
 * Queue Consumer Handler — Self-Throttling
 */
import {
	CountryUserActivityService,
	KeywordPriorityService,
	KeywordService,
} from "@kairiq-monorepo/api/services";
import type { Database } from "@kairiq-monorepo/db";
import { createDb } from "@kairiq-monorepo/db";
import { globalKeyword } from "@kairiq-monorepo/db/schema/global-keywords";
import { jitter, sleep } from "@kairiq-monorepo/scraper";
import type { Store } from "@kairiq-monorepo/types";
import {
	KEYWORD_ON_DEMAND_STALENESS_HOURS,
	QUEUE_POLITE_DELAY_MS,
	QUEUE_POLITE_JITTER_MS,
} from "@kairiq-monorepo/types";
import { and, eq, gte } from "drizzle-orm";

export interface KeywordScrapeMessage {
	keyword: string;
	country: string;
	store: Store;
}

interface QueueEnv {
	HYPERDRIVE: { connectionString: string };
}

export async function handleQueue(
	batch: MessageBatch<KeywordScrapeMessage>,
	env: QueueEnv,
): Promise<void> {
	const db = createDb(env.HYPERDRIVE.connectionString);
	const services = {
		keywords: new KeywordService(db),
		priority: new KeywordPriorityService(db),
		countryActivity: new CountryUserActivityService(db),
	};
	let rateLimitHit = false;

	console.log(
		`[Queue] Processing batch of ${batch.messages.length} keyword scrape jobs`,
	);

	for (const message of batch.messages) {
		if (rateLimitHit) {
			message.retry();
			continue;
		}

		const { keyword, country, store } = message.body;

		try {
			const isFresh = await checkFreshness(db, keyword, country, store);
			if (isFresh) {
				message.ack();
				continue;
			}

			await sleep(jitter(QUEUE_POLITE_DELAY_MS, QUEUE_POLITE_JITTER_MS));

			const result = await services.keywords.scrapeKeyword(
				keyword,
				country,
				store,
			);

			if (result.status === "ok" || result.status === "no_results") {
				message.ack();
			} else if (result.status === "rate_limited") {
				console.warn(
					`[Queue] Rate limited on "${keyword}" [${country}]. Retrying remaining...`,
				);
				message.retry();
				rateLimitHit = true;
			} else {
				console.error(
					`[Queue] Error scraping "${keyword}" [${country}]: ${result.error}`,
				);
				message.ack();
			}
		} catch (err) {
			console.error(
				`[Queue] Unexpected error for "${keyword}" [${country}]:`,
				err,
			);
			message.retry();
		}
	}

	console.log("[Queue] Batch complete");
}

async function checkFreshness(
	db: Database,
	keyword: string,
	country: string,
	store: Store,
): Promise<boolean> {
	const threshold = new Date();
	threshold.setHours(threshold.getHours() - KEYWORD_ON_DEMAND_STALENESS_HOURS);

	const rows = await db
		.select({ id: globalKeyword.id })
		.from(globalKeyword)
		.where(
			and(
				eq(globalKeyword.keyword, keyword.toLowerCase().trim()),
				eq(globalKeyword.country, country.toUpperCase()),
				eq(globalKeyword.store, store),
				gte(globalKeyword.metricsUpdatedAt, threshold),
			),
		)
		.limit(1);

	return rows.length > 0;
}

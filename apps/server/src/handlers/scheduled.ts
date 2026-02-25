/**
 * Scheduled (Cron) Handler — Priority-Based Daily Refresh
 */
import {
	CountryUserActivityService,
	KeywordPriorityService,
	KeywordService,
} from "@kairiq-monorepo/api/services";
import { createDb } from "@kairiq-monorepo/db";
import type { KeywordScrapeMessage } from "./queue";

interface ScheduledEnv {
	HYPERDRIVE: { connectionString: string };
	KAIRIQ_KEYWORD_SCRAPE_QUEUE: Queue<KeywordScrapeMessage>;
}

export async function handleScheduled(
	_event: ScheduledEvent,
	env: ScheduledEnv,
): Promise<void> {
	const db = createDb(env.HYPERDRIVE.connectionString);
	const services = {
		keywords: new KeywordService(db),
		priority: new KeywordPriorityService(db),
		countryActivity: new CountryUserActivityService(db),
	};

	console.log("[Cron] Aggregating country user activity...");
	const { totalCountries, inserted, updated, zeroed } =
		await services.countryActivity.aggregate();
	console.log(
		`[Cron] Country activity: ${totalCountries} countries, ` +
			`${inserted} new, ${updated} updated, ${zeroed} zeroed.`,
	);

	console.log("[Cron] Decaying search counts...");
	await services.priority.decayAllSearchCounts();

	console.log("[Cron] Recomputing priorities...");
	const { updated: priUpdated, skipped } =
		await services.priority.recomputeAllPriorities();
	console.log(
		`[Cron] Priorities recomputed: ${priUpdated} updated, ${skipped} unchanged`,
	);

	const batch = await services.priority.getDailyBatch();

	if (batch.keywords.length === 0) {
		console.log("[Cron] No keywords above priority threshold. Done.");
		return;
	}

	const messages: { body: KeywordScrapeMessage }[] = batch.keywords.map(
		(kw) => ({
			body: {
				keyword: kw.keyword,
				country: kw.country,
				store: kw.store,
			},
		}),
	);

	const BATCH_SIZE = 100;
	let sent = 0;

	for (let i = 0; i < messages.length; i += BATCH_SIZE) {
		const chunk = messages.slice(i, i + BATCH_SIZE);
		await env.KAIRIQ_KEYWORD_SCRAPE_QUEUE.sendBatch(chunk);
		sent += chunk.length;
	}

	console.log(
		`[Cron] Queued ${sent} jobs ` +
			`(${batch.totalActiveKeywords} active, ` +
			`budget: ${batch.dailyBudget}/day, ` +
			`rotation: ${batch.rotationDays}d)`,
	);
}

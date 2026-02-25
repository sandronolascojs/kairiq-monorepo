/**
 * Drizzle pgEnum definitions
 *
 * Pattern: import const enum values from @kairiq-monorepo/types,
 * use explicit values (not Object.values) in pgEnum arrays.
 */

import {
	CHART_TYPE,
	JOB_STATUS,
	RANK_CHANGE,
	SCRAPE_SOURCE,
	STORE,
	SUGGESTION_SOURCE,
	TREND_DIRECTION,
} from "@kairiq-monorepo/types";
import { pgEnum } from "drizzle-orm/pg-core";

// ─── Store Enum ───────────────────────────────────────────────────────────────
export const storeEnum = pgEnum("store", [STORE.APP_STORE, STORE.PLAY_STORE]);

// ─── Rank Change Enum ─────────────────────────────────────────────────────────
export const rankChangeEnum = pgEnum("rank_change", [
	RANK_CHANGE.IMPROVED,
	RANK_CHANGE.DROPPED,
	RANK_CHANGE.STABLE,
	RANK_CHANGE.NEW,
	RANK_CHANGE.LOST,
]);

// ─── Job Status Enum ──────────────────────────────────────────────────────────
export const jobStatusEnum = pgEnum("job_status", [
	JOB_STATUS.PENDING,
	JOB_STATUS.RUNNING,
	JOB_STATUS.COMPLETED,
	JOB_STATUS.FAILED,
]);

// ─── Trend Direction Enum ─────────────────────────────────────────────────────
export const trendDirectionEnum = pgEnum("trend_direction", [
	TREND_DIRECTION.UP,
	TREND_DIRECTION.DOWN,
	TREND_DIRECTION.STABLE,
	TREND_DIRECTION.NEW,
]);

// ─── Suggestion Source Enum ───────────────────────────────────────────────────
export const suggestionSourceEnum = pgEnum("suggestion_source", [
	SUGGESTION_SOURCE.COMPETITOR_TITLE,
	SUGGESTION_SOURCE.AUTOCOMPLETE,
	SUGGESTION_SOURCE.ANALYSIS,
	SUGGESTION_SOURCE.MANUAL,
]);

// ─── Chart Type Enum ──────────────────────────────────────────────────────────
export const chartTypeEnum = pgEnum("chart_type", [
	CHART_TYPE.TOP_FREE,
	CHART_TYPE.TOP_PAID,
	CHART_TYPE.TOP_GROSSING,
]);

// ─── Scrape Source Enum ───────────────────────────────────────────────────────
export const scrapeSourceEnum = pgEnum("scrape_source", [
	SCRAPE_SOURCE.ITUNES_SEARCH,
	SCRAPE_SOURCE.ITUNES_LOOKUP,
	SCRAPE_SOURCE.PLAY_STORE_API,
]);

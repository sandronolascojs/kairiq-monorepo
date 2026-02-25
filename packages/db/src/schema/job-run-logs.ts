/**
 * Job Run Log Schema
 *
 * Tracks background job executions (cron, queue consumers, etc.).
 * Used for observability and debugging.
 *
 * Indexes:
 *   - (function_id) — list runs for a function
 *   - (started_at) — time-range queries
 *   - (status) — filter by status
 */
import { index, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

import { createdAt, id } from "../utils/columns";
import { jobStatusEnum } from "../utils/enums";

// ─── Job Run Log ──────────────────────────────────────────────────────────────

export const jobRunLog = pgTable(
	"job_run_log",
	{
		id: id(),
		functionId: text("function_id").notNull(),
		status: jobStatusEnum("status").notNull().default("PENDING"),
		startedAt: timestamp("started_at", { mode: "date" }).defaultNow().notNull(),
		completedAt: timestamp("completed_at", { mode: "date" }),
		summary: text("summary"),
		errorMsg: text("error_msg"),
		metadata: jsonb("metadata"),

		createdAt: createdAt(),
	},
	(t) => [
		index("job_run_log_function_id_idx").on(t.functionId),
		index("job_run_log_started_at_idx").on(t.startedAt),
		index("job_run_log_status_idx").on(t.status),
	],
);

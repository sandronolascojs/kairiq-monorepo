/**
 * Jobs Router
 *
 * Observability for background job executions (CF Queues, Crons).
 * Reads from the job_run_log table which is written by CF Workers.
 */

import { CacheKeys, CacheTTL } from "@kairiq-monorepo/cache";
import { jobRunLog } from "@kairiq-monorepo/db/schema/job-run-logs";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { protectedProcedure, router } from "../trpc";

export const jobsRouter = router({
	getLastRuns: protectedProcedure
		.input(
			z
				.object({
					limit: z.number().int().min(1).max(100).default(10),
					functionId: z.string().optional(),
				})
				.optional(),
		)
		.query(async ({ ctx, input }) => {
			const limit = input?.limit ?? 10;
			const functionId = input?.functionId;

			return ctx.cache.getOrSet(
				CacheKeys.jobsLastRuns(limit, functionId),
				async () => {
					const query = ctx.db
						.select({
							id: jobRunLog.id,
							functionId: jobRunLog.functionId,
							status: jobRunLog.status,
							startedAt: jobRunLog.startedAt,
							completedAt: jobRunLog.completedAt,
							summary: jobRunLog.summary,
							errorMsg: jobRunLog.errorMsg,
							createdAt: jobRunLog.createdAt,
						})
						.from(jobRunLog)
						.orderBy(desc(jobRunLog.startedAt))
						.limit(limit);

					if (functionId) {
						return query.where(eq(jobRunLog.functionId, functionId));
					}

					return query;
				},
				CacheTTL.JOB_LOGS,
			);
		}),
});

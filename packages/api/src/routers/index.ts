import { publicProcedure, router } from "../trpc";
import { analysisRouter } from "./analysis";
import { appsRouter } from "./apps";
import { asoRouter } from "./aso";
import { chartsRouter } from "./charts";
import { competitorsRouter } from "./competitors";
import { jobsRouter } from "./jobs";
import { keywordsRouter } from "./keywords";
import { ratingsRouter } from "./ratings";
import { searchRouter } from "./search";
import { suggestionsRouter } from "./suggestions";
import { trackingRouter } from "./tracking";

export const appRouter = router({
	healthCheck: publicProcedure.query(() => {
		return "OK";
	}),
	analysis: analysisRouter,
	apps: appsRouter,
	aso: asoRouter,
	charts: chartsRouter,
	competitors: competitorsRouter,
	jobs: jobsRouter,
	keywords: keywordsRouter,
	ratings: ratingsRouter,
	search: searchRouter,
	suggestions: suggestionsRouter,
	tracking: trackingRouter,
});

export type AppRouter = typeof appRouter;

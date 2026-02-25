/**
 * Keyword Intelligence Algorithm — v6 (Enterprise Edition)
 *
 * Adapted for multi-store architecture. See original file header for full
 * algorithm documentation (popularity, difficulty, opportunity scoring).
 *
 * Data sources:
 *   1. iTunes Search API → up to 200 apps per keyword
 *   2. Apple Autocomplete API → bonus signal only (unreliable)
 */
import { sleep } from "./utils";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface SearchResultApp {
	position: number;
	appId: string;
	appName: string;
	developerName: string | null;
	iconUrl: string | null;
	rating: number | null;
	ratingCount: number | null;
	price: string | null;
	isUniversal: boolean;
}

export interface KeywordSignals {
	keyword: string;
	country: string;

	// Autocomplete (unreliable — bonus signal only)
	autocompletePosition: number | null;
	autocompleteHints: string[];

	// Full search data
	searchPageResultCount: number;
	top10Apps: Top10App[];

	// Derived signals — popularity
	totalReviewsTop10: number;
	medianAppAgeYears: number;

	// Derived signals — difficulty
	titleMatchCount: number;
	titleMatchDensity: number;
	avgRatingTop10: number | null;
	medianReviewsTop10: number;
	avgReviewsTop10: number | null;
	paidFractionTop10: number;
	top3MoatCount: number;
	maxDevConcentration: number;
	weakIncumbentsInTop5: number;
}

export interface Top10App {
	position: number;
	appId: string;
	appName: string;
	developerName: string | null;
	iconUrl: string | null;
	averageRating: number | null;
	ratingCount: number | null;
	isPaid: boolean;
}

export interface KeywordMetrics {
	keyword: string;
	country: string;
	popularity: number;
	difficulty: number;
	opportunity: number;
	trendDirection: "up" | "down" | "stable" | "new";
	popularityDelta: number;
	difficultyDelta: number;
	opportunityDelta: number;
	signals: KeywordSignals;
	insights: OpportunityInsights;
	computedAt: Date;
}

export interface OpportunityInsights {
	level: "excellent" | "good" | "moderate" | "challenging";
	message: string;
	advice: string[];
	factors: {
		label: string;
		impact: "positive" | "negative" | "neutral";
		detail: string;
	}[];
}

export interface PriorMetrics {
	popularity: number | null;
	difficulty: number | null;
	opportunity: number | null;
}

// ─── Autocomplete API (bonus signal only) ─────────────────────────────────────

export async function fetchAutocomplete(
	term: string,
	country: string,
): Promise<string[]> {
	const url =
		"https://search.itunes.apple.com/WebObjects/MZSearchHints.woa/wa/hints" +
		`?clientApplication=Software&term=${encodeURIComponent(term)}&country=${country.toUpperCase()}`;
	try {
		const res = await fetch(url, {
			headers: {
				"User-Agent": "iTunes/12.0 (Macintosh; OS X 10_15_7)",
				Accept: "application/json",
				"Accept-Language": "en-US,en;q=0.9",
			},
			signal: AbortSignal.timeout(10_000),
		});
		if (!res.ok) return [];
		const data = (await res.json()) as { hints?: { term: string }[] };
		return (data.hints ?? []).map((h) => h.term).filter(Boolean);
	} catch {
		return [];
	}
}

// ─── Utility functions ────────────────────────────────────────────────────────

function median(arr: number[]): number {
	if (arr.length === 0) return 0;
	const sorted = [...arr].sort((a, b) => a - b);
	const mid = Math.floor(sorted.length / 2);
	return sorted.length % 2 !== 0
		? sorted[mid]!
		: (sorted[mid - 1]! + sorted[mid]!) / 2;
}

function clamp(value: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, value));
}

// ─── Signal collection ────────────────────────────────────────────────────────

export async function collectSignals(
	keyword: string,
	country: string,
	scrapedApps: SearchResultApp[],
	scrapedTotalResults: number | null,
	delayMs = 600,
): Promise<KeywordSignals> {
	const kwLower = keyword.toLowerCase().trim();

	const hints = await fetchAutocomplete(keyword, country);
	await sleep(delayMs);

	const exactIdx = hints.findIndex((h) => h.toLowerCase() === kwLower);
	let autocompletePosition: number | null = null;

	if (exactIdx >= 0) {
		autocompletePosition = exactIdx;
	} else if (hints.length > 0) {
		const containsIdx = hints.findIndex((h) =>
			h.toLowerCase().includes(kwLower),
		);
		if (containsIdx >= 0) {
			autocompletePosition = -(containsIdx + 1);
		}
	}

	const top10Raw = scrapedApps.slice(0, 10);

	const top10Apps: Top10App[] = top10Raw.map((r, i) => ({
		position: i + 1,
		appId: r.appId,
		appName: r.appName,
		developerName: r.developerName,
		iconUrl: r.iconUrl ?? null,
		averageRating: r.rating,
		ratingCount: r.ratingCount,
		isPaid: !!(
			r.price &&
			r.price !== "Free" &&
			r.price !== "GET" &&
			r.price !== ""
		),
	}));

	const titleMatchCount = top10Apps.filter((a) =>
		a.appName.toLowerCase().includes(kwLower),
	).length;
	const titleMatchDensity =
		top10Apps.length > 0 ? titleMatchCount / top10Apps.length : 0;

	const rated = top10Apps.filter(
		(a) => a.averageRating !== null && a.averageRating > 0,
	);
	const avgRatingTop10 =
		rated.length > 0
			? rated.reduce((s, a) => s + a.averageRating!, 0) / rated.length
			: null;

	const reviewCounts = top10Apps
		.map((a) => a.ratingCount ?? 0)
		.filter((c) => c > 0);
	const medianReviewsTop10 = median(reviewCounts);
	const avgReviewsTop10 =
		reviewCounts.length > 0
			? reviewCounts.reduce((s, c) => s + c, 0) / reviewCounts.length
			: null;
	const totalReviewsTop10 = reviewCounts.reduce((s, c) => s + c, 0);

	const paidCount = top10Apps.filter((a) => a.isPaid).length;
	const paidFractionTop10 =
		top10Apps.length > 0 ? paidCount / top10Apps.length : 0;

	const top3 = top10Apps.slice(0, 3);
	const top3MoatCount = top3.filter(
		(app) =>
			(app.averageRating ?? 0) >= 4.5 && (app.ratingCount ?? 0) >= 50_000,
	).length;

	const devCounts = new Map<string, number>();
	for (const app of top10Apps) {
		const dev = (app.developerName ?? "").toLowerCase().trim();
		if (dev) devCounts.set(dev, (devCounts.get(dev) ?? 0) + 1);
	}
	const maxDevConcentration =
		devCounts.size > 0 ? Math.max(...devCounts.values()) : 0;

	const top5 = top10Apps.slice(0, 5);
	const weakIncumbentsInTop5 = top5.filter(
		(app) => (app.ratingCount ?? 0) < 1000,
	).length;

	const resultCount = scrapedTotalResults ?? scrapedApps.length;
	const estimatedMedianAgeYears =
		resultCount >= 150
			? 5
			: resultCount >= 100
				? 4
				: resultCount >= 50
					? 3
					: resultCount >= 20
						? 2
						: 1;

	return {
		keyword,
		country,
		autocompletePosition,
		autocompleteHints: hints,
		searchPageResultCount: resultCount,
		top10Apps,
		totalReviewsTop10,
		medianAppAgeYears: estimatedMedianAgeYears,
		titleMatchCount,
		titleMatchDensity,
		avgRatingTop10,
		medianReviewsTop10,
		avgReviewsTop10,
		paidFractionTop10,
		top3MoatCount,
		maxDevConcentration,
		weakIncumbentsInTop5,
	};
}

// ─── POPULARITY (0–100) ───────────────────────────────────────────────────────

export function computePopularity(signals: KeywordSignals): number {
	const resultVolume = clamp(
		Math.round(Math.log2(signals.searchPageResultCount + 1) * 4.5),
		0,
		35,
	);

	const reviewVelocity = clamp(
		Math.round(
			(Math.log10(signals.totalReviewsTop10 + 1) / Math.log10(2_000_000)) * 30,
		),
		0,
		30,
	);

	const maturity = clamp(Math.round(signals.medianAppAgeYears * 4), 0, 20);

	let autoBonus = 0;
	if (signals.autocompletePosition !== null) {
		if (signals.autocompletePosition >= 0) {
			autoBonus = clamp(
				Math.round(15 - signals.autocompletePosition * 1),
				5,
				15,
			);
		} else {
			autoBonus = 5;
		}
	}

	return clamp(resultVolume + reviewVelocity + maturity + autoBonus, 0, 100);
}

// ─── DIFFICULTY (0–100) ───────────────────────────────────────────────────────

export function computeDifficulty(signals: KeywordSignals): number {
	const incumbentStrength = clamp(
		Math.round(
			(Math.log10(signals.medianReviewsTop10 + 1) / Math.log10(500_000)) * 25,
		),
		0,
		25,
	);

	let qualityBar = 10;
	if (signals.avgRatingTop10 !== null) {
		if (signals.avgRatingTop10 >= 4.7) qualityBar = 20;
		else if (signals.avgRatingTop10 >= 4.5) qualityBar = 16;
		else if (signals.avgRatingTop10 >= 4.0) qualityBar = 12;
		else qualityBar = 6;
	}

	const titleDensity = Math.round(signals.titleMatchDensity * 20);

	const moatScore =
		signals.top3MoatCount >= 3
			? 15
			: signals.top3MoatCount === 2
				? 10
				: signals.top3MoatCount === 1
					? 5
					: 0;

	const devConcentration =
		signals.maxDevConcentration >= 4
			? 10
			: signals.maxDevConcentration >= 3
				? 7
				: signals.maxDevConcentration >= 2
					? 3
					: 0;

	const crowding =
		signals.searchPageResultCount >= 150
			? 10
			: signals.searchPageResultCount >= 100
				? 7
				: signals.searchPageResultCount >= 50
					? 4
					: 0;

	return clamp(
		incumbentStrength +
			qualityBar +
			titleDensity +
			moatScore +
			devConcentration +
			crowding,
		0,
		100,
	);
}

// ─── OPPORTUNITY (0–100) ──────────────────────────────────────────────────────

export function computeOpportunity(
	popularity: number,
	difficulty: number,
	signals: KeywordSignals,
): number {
	const base = popularity * 0.55 + (100 - difficulty) * 0.45;
	let multiplier = 1.0;

	if (signals.avgRatingTop10 !== null && signals.avgRatingTop10 < 4.3) {
		multiplier *= 1.15;
	}

	if (signals.weakIncumbentsInTop5 >= 2) {
		multiplier *= 1.12;
	} else if (signals.weakIncumbentsInTop5 >= 1) {
		multiplier *= 1.06;
	}

	if (signals.medianAppAgeYears < 2) {
		multiplier *= 1.08;
	}

	if (signals.maxDevConcentration >= 3) {
		multiplier *= 0.85;
	}

	if (signals.top3MoatCount === 0) {
		multiplier *= 1.1;
	}

	return clamp(Math.round(base * multiplier), 0, 100);
}

// ─── OPPORTUNITY INSIGHTS ─────────────────────────────────────────────────────

export function getOpportunityInsights(
	popularity: number,
	difficulty: number,
	opportunity: number,
	signals: KeywordSignals,
): OpportunityInsights {
	const factors: OpportunityInsights["factors"] = [];

	if (signals.totalReviewsTop10 > 500_000) {
		factors.push({
			label: "High traffic",
			impact: "positive",
			detail: `Top 10 apps have ${(signals.totalReviewsTop10 / 1000).toFixed(0)}K+ total reviews — strong search demand`,
		});
	} else if (signals.totalReviewsTop10 < 10_000) {
		factors.push({
			label: "Low traffic",
			impact: "negative",
			detail: `Top 10 apps have only ${signals.totalReviewsTop10.toLocaleString()} total reviews — limited search volume`,
		});
	}

	if (signals.searchPageResultCount >= 150) {
		factors.push({
			label: "Large market",
			impact: "positive",
			detail: `${signals.searchPageResultCount} apps compete for this keyword — established demand`,
		});
	} else if (signals.searchPageResultCount < 30) {
		factors.push({
			label: "Small market",
			impact: "negative",
			detail: `Only ${signals.searchPageResultCount} apps found — niche or low-demand keyword`,
		});
	}

	if (signals.top3MoatCount >= 2) {
		factors.push({
			label: "Strong leaders",
			impact: "negative",
			detail: `${signals.top3MoatCount} of top 3 apps have 4.5+ rating and 50K+ reviews — hard to crack`,
		});
	} else if (signals.top3MoatCount === 0) {
		factors.push({
			label: "Vulnerable top 3",
			impact: "positive",
			detail: "No dominant leaders in top 3 — positions are achievable",
		});
	}

	if (signals.weakIncumbentsInTop5 >= 2) {
		factors.push({
			label: "Weak incumbents",
			impact: "positive",
			detail: `${signals.weakIncumbentsInTop5} apps in top 5 have <1K reviews — easy to displace`,
		});
	}

	if (signals.avgRatingTop10 !== null && signals.avgRatingTop10 < 4.3) {
		factors.push({
			label: "Quality gap",
			impact: "positive",
			detail: `Average rating of top 10 is ${signals.avgRatingTop10.toFixed(1)} — a well-made app can stand out`,
		});
	} else if (signals.avgRatingTop10 !== null && signals.avgRatingTop10 >= 4.7) {
		factors.push({
			label: "High quality bar",
			impact: "negative",
			detail: `Average rating is ${signals.avgRatingTop10.toFixed(1)} — you need a polished app to compete`,
		});
	}

	if (signals.maxDevConcentration >= 3) {
		factors.push({
			label: "Developer monopoly",
			impact: "negative",
			detail: `One developer has ${signals.maxDevConcentration} of top 10 positions — market is controlled`,
		});
	}

	if (signals.titleMatchDensity >= 0.7) {
		factors.push({
			label: "Keyword-optimized",
			impact: "negative",
			detail: `${signals.titleMatchCount}/10 top apps have "${signals.keyword}" in their title — heavy ASO competition`,
		});
	} else if (signals.titleMatchDensity <= 0.2) {
		factors.push({
			label: "Low title density",
			impact: "positive",
			detail: `Only ${signals.titleMatchCount}/10 top apps use this keyword in title — ASO opportunity`,
		});
	}

	if (opportunity >= 65) {
		return {
			level: "excellent",
			message: "Strong opportunity — good traffic with beatable competition",
			advice: [
				"Target this keyword in your app title or subtitle",
				"Focus on getting early reviews to build momentum",
				"Monitor weekly to track your ranking progress",
			],
			factors,
		};
	}

	if (opportunity >= 45) {
		if (popularity >= 50 && difficulty >= 60) {
			return {
				level: "good",
				message:
					"Competitive but rewarding — high traffic justifies the effort",
				advice: [
					"High traffic keyword worth targeting if you can build a quality app",
					"Invest in app quality and review acquisition before going aggressive",
					"Consider using in subtitle rather than title to avoid head-on competition",
				],
				factors,
			};
		}
		if (popularity < 40 && difficulty < 40) {
			return {
				level: "good",
				message: "Easy win with moderate traffic — good for new apps",
				advice: [
					"Low competition makes this a quick win for a new app",
					"Good as a secondary keyword to build initial ranking history",
					"Pair with higher-traffic keywords in your metadata",
				],
				factors,
			};
		}
		return {
			level: "good",
			message: "Solid keyword — balanced traffic and competition",
			advice: [
				"Include in your keyword strategy as a medium-priority target",
				"Track ranking changes to optimize placement over time",
				"Look for long-tail variants that might score higher",
			],
			factors,
		};
	}

	if (opportunity >= 30) {
		if (difficulty >= 70) {
			return {
				level: "moderate",
				message: "Very competitive — established apps dominate this keyword",
				advice: [
					"Consider long-tail variants (e.g., add a qualifier like 'for beginners')",
					"Build app quality and reviews before targeting this keyword",
					"Use as a secondary/description keyword, not primary",
				],
				factors,
			};
		}
		if (popularity < 30) {
			return {
				level: "moderate",
				message: "Low traffic volume — limited ROI for optimization effort",
				advice: [
					"Search volume may not justify heavy investment",
					"Useful as part of a broader long-tail strategy",
					"Look for related keywords with higher traffic potential",
				],
				factors,
			};
		}
		return {
			level: "moderate",
			message: "Moderate opportunity — evaluate against alternatives",
			advice: [
				"Compare this keyword's opportunity score against related keywords",
				"May be worth targeting if closely aligned with your app's core feature",
				"Monitor competition levels before committing resources",
			],
			factors,
		};
	}

	return {
		level: "challenging",
		message: "Not recommended — better keywords likely exist for your app",
		advice: [
			"Search for related keywords with better opportunity scores",
			"Consider niche or long-tail variations of this keyword",
			"Focus your ASO budget on keywords where you can realistically rank",
		],
		factors,
	};
}

// ─── Full metric pipeline ─────────────────────────────────────────────────────

export async function computeKeywordMetrics(
	keyword: string,
	country: string,
	scrapedApps: SearchResultApp[],
	scrapedTotalResults: number | null,
	priorMetrics?: PriorMetrics | null,
	delayMs = 600,
): Promise<KeywordMetrics> {
	const signals = await collectSignals(
		keyword,
		country,
		scrapedApps,
		scrapedTotalResults,
		delayMs,
	);
	const popularity = computePopularity(signals);
	const difficulty = computeDifficulty(signals);
	const opportunity = computeOpportunity(popularity, difficulty, signals);

	let trendDirection: KeywordMetrics["trendDirection"] = "new";
	let popularityDelta = 0;
	let difficultyDelta = 0;
	let opportunityDelta = 0;

	if (priorMetrics?.popularity != null) {
		popularityDelta = popularity - priorMetrics.popularity;
		difficultyDelta = difficulty - (priorMetrics.difficulty ?? difficulty);
		opportunityDelta = opportunity - (priorMetrics.opportunity ?? opportunity);

		if (Math.abs(popularityDelta) <= 3) {
			trendDirection = "stable";
		} else {
			trendDirection = popularityDelta > 0 ? "up" : "down";
		}
	}

	const insights = getOpportunityInsights(
		popularity,
		difficulty,
		opportunity,
		signals,
	);

	return {
		keyword,
		country,
		popularity,
		difficulty,
		opportunity,
		trendDirection,
		popularityDelta,
		difficultyDelta,
		opportunityDelta,
		signals,
		insights,
		computedAt: new Date(),
	};
}

CREATE TYPE "public"."chart_type" AS ENUM('top_free', 'top_paid', 'top_grossing');--> statement-breakpoint
CREATE TYPE "public"."job_status" AS ENUM('PENDING', 'RUNNING', 'COMPLETED', 'FAILED');--> statement-breakpoint
CREATE TYPE "public"."rank_change" AS ENUM('IMPROVED', 'DROPPED', 'STABLE', 'NEW', 'LOST');--> statement-breakpoint
CREATE TYPE "public"."scrape_source" AS ENUM('itunes_search', 'itunes_lookup', 'play_store_api');--> statement-breakpoint
CREATE TYPE "public"."store" AS ENUM('APP_STORE', 'PLAY_STORE');--> statement-breakpoint
CREATE TYPE "public"."suggestion_source" AS ENUM('competitor_title', 'autocomplete', 'analysis', 'manual');--> statement-breakpoint
CREATE TYPE "public"."trend_direction" AS ENUM('up', 'down', 'stable', 'new');--> statement-breakpoint
CREATE TABLE "app_rating_snapshot" (
	"id" text PRIMARY KEY NOT NULL,
	"store_app_id" text NOT NULL,
	"store" "store" NOT NULL,
	"country" text DEFAULT 'US' NOT NULL,
	"average_rating" real,
	"rating_count" integer,
	"current_version_rating" real,
	"current_version_rating_count" integer,
	"stars_1" integer,
	"stars_2" integer,
	"stars_3" integer,
	"stars_4" integer,
	"stars_5" integer,
	"version" text,
	"checked_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "app_review" (
	"id" text PRIMARY KEY NOT NULL,
	"store_app_id" text NOT NULL,
	"store" "store" NOT NULL,
	"country" text DEFAULT 'US' NOT NULL,
	"review_id" text NOT NULL,
	"title" text,
	"body" text,
	"rating" integer,
	"author_name" text,
	"review_date" timestamp,
	"app_version" text,
	"scraped_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "app_store_search_snapshot" (
	"id" text PRIMARY KEY NOT NULL,
	"keyword" text NOT NULL,
	"country" text DEFAULT 'US' NOT NULL,
	"store" "store" NOT NULL,
	"store_app_id" text NOT NULL,
	"rank_position" integer,
	"total_results" integer,
	"top_apps_json" jsonb,
	"source" "scrape_source" NOT NULL,
	"scraped_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp,
	"refresh_token_expires_at" timestamp,
	"scope" text,
	"password" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "category_chart_snapshot" (
	"id" text PRIMARY KEY NOT NULL,
	"store_app_id" text NOT NULL,
	"store" "store" NOT NULL,
	"chart_type" chart_type NOT NULL,
	"country" text DEFAULT 'US' NOT NULL,
	"category_id" text NOT NULL,
	"category_name" text,
	"position" integer,
	"top_apps_json" text,
	"scraped_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "chart_snapshot" (
	"id" text PRIMARY KEY NOT NULL,
	"store_app_id" text NOT NULL,
	"store" "store" NOT NULL,
	"chart_type" chart_type NOT NULL,
	"country" text DEFAULT 'US' NOT NULL,
	"position" integer,
	"checked_at" timestamp DEFAULT now() NOT NULL,
	"average_rating" real,
	"rating_count" integer,
	"price" real,
	"version" text,
	"primary_genre" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "competitor_app" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"store_app_id" text NOT NULL,
	"store" "store" NOT NULL,
	"app_name" text NOT NULL,
	"app_store_url" text NOT NULL,
	"icon_url" text NOT NULL,
	"developer_name" text NOT NULL,
	"category" text,
	"country" text DEFAULT 'US' NOT NULL,
	"bundle_id" text,
	"description" text,
	"version" text,
	"release_date" timestamp,
	"current_version_release_date" timestamp,
	"price" real,
	"formatted_price" text,
	"average_rating" real,
	"rating_count" integer,
	"content_advisory_rating" text,
	"minimum_os_version" text,
	"file_size_bytes" text,
	"seller_name" text,
	"genres" text[],
	"metadata_refreshed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "country_user_activity" (
	"id" text PRIMARY KEY NOT NULL,
	"country" text NOT NULL,
	"active_user_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "favorite_keyword" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"keyword" text NOT NULL,
	"country" text DEFAULT 'US' NOT NULL,
	"store" "store" NOT NULL,
	"global_keyword_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "global_keyword" (
	"id" text PRIMARY KEY NOT NULL,
	"keyword" text NOT NULL,
	"country" text DEFAULT 'US' NOT NULL,
	"store" "store" NOT NULL,
	"niche" text NOT NULL,
	"popularity" integer,
	"difficulty" integer,
	"opportunity" integer,
	"autocomplete_position" integer,
	"title_match_count" integer,
	"search_results_count" integer,
	"metrics_updated_at" timestamp,
	"trend_direction" "trend_direction" DEFAULT 'new',
	"popularity_delta" integer,
	"top_apps_json" jsonb,
	"search_count_30d" integer DEFAULT 0 NOT NULL,
	"favorite_count" integer DEFAULT 0 NOT NULL,
	"tracked_app_count" integer DEFAULT 0 NOT NULL,
	"last_searched_at" timestamp,
	"refresh_priority" real DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_run_log" (
	"id" text PRIMARY KEY NOT NULL,
	"function_id" text NOT NULL,
	"status" "job_status" DEFAULT 'PENDING' NOT NULL,
	"started_at" timestamp DEFAULT now() NOT NULL,
	"completed_at" timestamp,
	"summary" text,
	"error_msg" text,
	"metadata" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "keyword_app_ranking" (
	"id" text PRIMARY KEY NOT NULL,
	"keyword" text NOT NULL,
	"country" text NOT NULL,
	"store" "store" NOT NULL,
	"store_app_id" text NOT NULL,
	"app_name" text NOT NULL,
	"developer_name" text,
	"position" integer NOT NULL,
	"icon_url" text,
	"average_rating" real,
	"rating_count" integer,
	"price" real,
	"scraped_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "keyword_position_history" (
	"id" text PRIMARY KEY NOT NULL,
	"tracked_app_id" text NOT NULL,
	"keyword" text NOT NULL,
	"country" text NOT NULL,
	"store" "store" NOT NULL,
	"snapshot_date" date NOT NULL,
	"position" integer,
	"previous_position" integer,
	"position_change" integer,
	"change_type" "rank_change",
	"total_results" integer,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "keyword_snapshot" (
	"id" text PRIMARY KEY NOT NULL,
	"tracked_keyword_id" text NOT NULL,
	"checked_at" timestamp DEFAULT now() NOT NULL,
	"rank_position" integer,
	"previous_rank" integer,
	"rank_change" "rank_change",
	"results_count" integer DEFAULT 0 NOT NULL,
	"top_apps_json" jsonb,
	"source" "scrape_source" NOT NULL,
	"popularity" integer,
	"difficulty" integer,
	"opportunity" integer,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "keyword_suggestion" (
	"id" text PRIMARY KEY NOT NULL,
	"tracked_app_id" text NOT NULL,
	"keyword" text NOT NULL,
	"country" text DEFAULT 'US' NOT NULL,
	"store" "store" NOT NULL,
	"source" "suggestion_source" NOT NULL,
	"source_app_id" text,
	"popularity" integer,
	"difficulty" integer,
	"opportunity" integer,
	"results_count" integer,
	"metrics_updated_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "search_cache" (
	"id" text PRIMARY KEY NOT NULL,
	"cache_key" text NOT NULL,
	"store" "store" NOT NULL,
	"data" jsonb NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "system_config" (
	"id" text PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"value" text NOT NULL,
	"description" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tracked_app" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"store_app_id" text NOT NULL,
	"store" "store" NOT NULL,
	"app_name" text NOT NULL,
	"app_store_url" text NOT NULL,
	"icon_url" text NOT NULL,
	"developer_name" text NOT NULL,
	"category" text,
	"default_country" text DEFAULT 'US' NOT NULL,
	"is_archived" boolean DEFAULT false NOT NULL,
	"bundle_id" text,
	"description" text,
	"version" text,
	"release_date" timestamp,
	"current_version_release_date" timestamp,
	"release_notes" text,
	"file_size_bytes" text,
	"price" real,
	"formatted_price" text,
	"content_advisory_rating" text,
	"minimum_os_version" text,
	"seller_name" text,
	"seller_url" text,
	"genres" text[],
	"language_count" integer,
	"screenshot_count" integer,
	"metadata_refreshed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tracked_keyword" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"tracked_app_id" text NOT NULL,
	"keyword" text NOT NULL,
	"country" text DEFAULT 'US' NOT NULL,
	"store" "store" NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"popularity" integer,
	"difficulty" integer,
	"opportunity" integer,
	"autocomplete_position" integer,
	"title_match_count" integer,
	"search_results_count" integer,
	"metrics_updated_at" timestamp,
	"trend_direction" "trend_direction" DEFAULT 'new',
	"popularity_delta" integer,
	"difficulty_delta" integer,
	"opportunity_delta" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "competitor_app" ADD CONSTRAINT "competitor_app_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "favorite_keyword" ADD CONSTRAINT "favorite_keyword_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "favorite_keyword" ADD CONSTRAINT "favorite_keyword_global_keyword_id_global_keyword_id_fk" FOREIGN KEY ("global_keyword_id") REFERENCES "public"."global_keyword"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "keyword_position_history" ADD CONSTRAINT "keyword_position_history_tracked_app_id_tracked_app_id_fk" FOREIGN KEY ("tracked_app_id") REFERENCES "public"."tracked_app"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "keyword_snapshot" ADD CONSTRAINT "keyword_snapshot_tracked_keyword_id_tracked_keyword_id_fk" FOREIGN KEY ("tracked_keyword_id") REFERENCES "public"."tracked_keyword"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "keyword_suggestion" ADD CONSTRAINT "keyword_suggestion_tracked_app_id_tracked_app_id_fk" FOREIGN KEY ("tracked_app_id") REFERENCES "public"."tracked_app"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tracked_app" ADD CONSTRAINT "tracked_app_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tracked_keyword" ADD CONSTRAINT "tracked_keyword_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tracked_keyword" ADD CONSTRAINT "tracked_keyword_tracked_app_id_tracked_app_id_fk" FOREIGN KEY ("tracked_app_id") REFERENCES "public"."tracked_app"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "app_rating_snapshot_unique_idx" ON "app_rating_snapshot" USING btree ("store_app_id","store","country","checked_at");--> statement-breakpoint
CREATE INDEX "app_rating_snapshot_store_app_id_idx" ON "app_rating_snapshot" USING btree ("store_app_id");--> statement-breakpoint
CREATE INDEX "app_rating_snapshot_checked_at_idx" ON "app_rating_snapshot" USING btree ("checked_at");--> statement-breakpoint
CREATE UNIQUE INDEX "app_review_unique_idx" ON "app_review" USING btree ("store_app_id","store","country","review_id");--> statement-breakpoint
CREATE INDEX "app_review_store_app_id_idx" ON "app_review" USING btree ("store_app_id");--> statement-breakpoint
CREATE INDEX "app_review_country_idx" ON "app_review" USING btree ("country");--> statement-breakpoint
CREATE INDEX "app_review_review_date_idx" ON "app_review" USING btree ("review_date");--> statement-breakpoint
CREATE INDEX "app_review_scraped_at_idx" ON "app_review" USING btree ("scraped_at");--> statement-breakpoint
CREATE UNIQUE INDEX "app_store_search_snapshot_unique_idx" ON "app_store_search_snapshot" USING btree ("keyword","country","store","store_app_id","scraped_at");--> statement-breakpoint
CREATE INDEX "app_store_search_snapshot_keyword_country_store_idx" ON "app_store_search_snapshot" USING btree ("keyword","country","store");--> statement-breakpoint
CREATE INDEX "app_store_search_snapshot_store_app_id_idx" ON "app_store_search_snapshot" USING btree ("store_app_id");--> statement-breakpoint
CREATE INDEX "app_store_search_snapshot_scraped_at_idx" ON "app_store_search_snapshot" USING btree ("scraped_at");--> statement-breakpoint
CREATE INDEX "account_userId_idx" ON "account" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "session_userId_idx" ON "session" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "verification" USING btree ("identifier");--> statement-breakpoint
CREATE UNIQUE INDEX "category_chart_snapshot_unique_idx" ON "category_chart_snapshot" USING btree ("store_app_id","store","chart_type","country","category_id","scraped_at");--> statement-breakpoint
CREATE INDEX "category_chart_snapshot_store_app_id_idx" ON "category_chart_snapshot" USING btree ("store_app_id");--> statement-breakpoint
CREATE INDEX "category_chart_snapshot_chart_country_category_idx" ON "category_chart_snapshot" USING btree ("chart_type","country","category_id");--> statement-breakpoint
CREATE INDEX "category_chart_snapshot_scraped_at_idx" ON "category_chart_snapshot" USING btree ("scraped_at");--> statement-breakpoint
CREATE UNIQUE INDEX "chart_snapshot_unique_idx" ON "chart_snapshot" USING btree ("store_app_id","store","chart_type","country","checked_at");--> statement-breakpoint
CREATE INDEX "chart_snapshot_store_app_id_idx" ON "chart_snapshot" USING btree ("store_app_id");--> statement-breakpoint
CREATE INDEX "chart_snapshot_checked_at_idx" ON "chart_snapshot" USING btree ("checked_at");--> statement-breakpoint
CREATE UNIQUE INDEX "competitor_app_user_store_app_idx" ON "competitor_app" USING btree ("user_id","store_app_id","store");--> statement-breakpoint
CREATE INDEX "competitor_app_user_id_idx" ON "competitor_app" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "country_user_activity_country_idx" ON "country_user_activity" USING btree ("country");--> statement-breakpoint
CREATE UNIQUE INDEX "favorite_keyword_user_keyword_country_store_idx" ON "favorite_keyword" USING btree ("user_id","keyword","country","store");--> statement-breakpoint
CREATE INDEX "favorite_keyword_user_id_idx" ON "favorite_keyword" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "favorite_keyword_global_keyword_id_idx" ON "favorite_keyword" USING btree ("global_keyword_id");--> statement-breakpoint
CREATE UNIQUE INDEX "global_keyword_keyword_country_store_idx" ON "global_keyword" USING btree ("keyword","country","store");--> statement-breakpoint
CREATE INDEX "global_keyword_priority_staleness_idx" ON "global_keyword" USING btree ("refresh_priority","metrics_updated_at");--> statement-breakpoint
CREATE INDEX "global_keyword_country_idx" ON "global_keyword" USING btree ("country");--> statement-breakpoint
CREATE INDEX "global_keyword_store_idx" ON "global_keyword" USING btree ("store");--> statement-breakpoint
CREATE INDEX "global_keyword_popularity_idx" ON "global_keyword" USING btree ("popularity");--> statement-breakpoint
CREATE INDEX "global_keyword_difficulty_idx" ON "global_keyword" USING btree ("difficulty");--> statement-breakpoint
CREATE INDEX "global_keyword_opportunity_idx" ON "global_keyword" USING btree ("opportunity");--> statement-breakpoint
CREATE INDEX "global_keyword_metrics_updated_at_idx" ON "global_keyword" USING btree ("metrics_updated_at");--> statement-breakpoint
CREATE INDEX "job_run_log_function_id_idx" ON "job_run_log" USING btree ("function_id");--> statement-breakpoint
CREATE INDEX "job_run_log_started_at_idx" ON "job_run_log" USING btree ("started_at");--> statement-breakpoint
CREATE INDEX "job_run_log_status_idx" ON "job_run_log" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "keyword_app_ranking_unique_idx" ON "keyword_app_ranking" USING btree ("keyword","country","store","store_app_id","scraped_at");--> statement-breakpoint
CREATE INDEX "keyword_app_ranking_keyword_country_store_idx" ON "keyword_app_ranking" USING btree ("keyword","country","store");--> statement-breakpoint
CREATE INDEX "keyword_app_ranking_store_app_id_idx" ON "keyword_app_ranking" USING btree ("store_app_id");--> statement-breakpoint
CREATE INDEX "keyword_app_ranking_position_idx" ON "keyword_app_ranking" USING btree ("keyword","country","store","position");--> statement-breakpoint
CREATE INDEX "keyword_app_ranking_scraped_at_idx" ON "keyword_app_ranking" USING btree ("scraped_at");--> statement-breakpoint
CREATE UNIQUE INDEX "keyword_position_history_unique_idx" ON "keyword_position_history" USING btree ("tracked_app_id","keyword","country","store","snapshot_date");--> statement-breakpoint
CREATE INDEX "keyword_position_history_tracked_app_id_idx" ON "keyword_position_history" USING btree ("tracked_app_id");--> statement-breakpoint
CREATE INDEX "keyword_position_history_keyword_country_store_idx" ON "keyword_position_history" USING btree ("keyword","country","store");--> statement-breakpoint
CREATE INDEX "keyword_position_history_snapshot_date_idx" ON "keyword_position_history" USING btree ("snapshot_date");--> statement-breakpoint
CREATE UNIQUE INDEX "keyword_snapshot_keyword_checked_idx" ON "keyword_snapshot" USING btree ("tracked_keyword_id","checked_at");--> statement-breakpoint
CREATE INDEX "keyword_snapshot_tracked_keyword_id_idx" ON "keyword_snapshot" USING btree ("tracked_keyword_id");--> statement-breakpoint
CREATE INDEX "keyword_snapshot_checked_at_idx" ON "keyword_snapshot" USING btree ("checked_at");--> statement-breakpoint
CREATE UNIQUE INDEX "keyword_suggestion_app_keyword_country_store_idx" ON "keyword_suggestion" USING btree ("tracked_app_id","keyword","country","store");--> statement-breakpoint
CREATE INDEX "keyword_suggestion_tracked_app_id_idx" ON "keyword_suggestion" USING btree ("tracked_app_id");--> statement-breakpoint
CREATE INDEX "keyword_suggestion_opportunity_idx" ON "keyword_suggestion" USING btree ("opportunity");--> statement-breakpoint
CREATE UNIQUE INDEX "search_cache_cache_key_store_idx" ON "search_cache" USING btree ("cache_key","store");--> statement-breakpoint
CREATE INDEX "search_cache_expires_at_idx" ON "search_cache" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "system_config_key_idx" ON "system_config" USING btree ("key");--> statement-breakpoint
CREATE INDEX "tracked_app_user_id_idx" ON "tracked_app" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "tracked_app_store_idx" ON "tracked_app" USING btree ("store");--> statement-breakpoint
CREATE UNIQUE INDEX "tracked_app_user_store_app_idx" ON "tracked_app" USING btree ("user_id","store_app_id","store");--> statement-breakpoint
CREATE UNIQUE INDEX "tracked_keyword_app_keyword_country_store_idx" ON "tracked_keyword" USING btree ("tracked_app_id","keyword","country","store");--> statement-breakpoint
CREATE INDEX "tracked_keyword_user_id_idx" ON "tracked_keyword" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "tracked_keyword_tracked_app_id_idx" ON "tracked_keyword" USING btree ("tracked_app_id");--> statement-breakpoint
CREATE INDEX "tracked_keyword_popularity_idx" ON "tracked_keyword" USING btree ("popularity");--> statement-breakpoint
CREATE INDEX "tracked_keyword_difficulty_idx" ON "tracked_keyword" USING btree ("difficulty");
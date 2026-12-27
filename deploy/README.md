# IqamaTime public feed rollout

## Working assumptions

The current web deployment is iqamatime-v2. Keep the production URL and existing Supabase project. No additional database, paid plan, custom domain, Worker script, storage bucket or external monitoring subscription is required. Static asset delivery uses Workers Free. Vercel still serves the website. Supabase still handles scrapers, private profiles, backups, maintenance, and origin fallback. A free plan can hit limits or suspend service.

### Data boundary

- Serve a single versioned /v1/dfw.json with daily schedules, Friday services, reviewed coordinates, regional adhan and public events. A single request prevents mismatched Friday and daily schedules during rollout. Use the reviewed masjid website as the public link. Original scrape source URLs stay available in the independent existing origin API.
- The publisher reads explicitly selected data with a publishable or anonymous key. No private backup inputs, browser cookies, account records, settings or check-ins. Keep all credentials out of JSON and logs. Deploy only build/public-feed from a clean runner.
- The main branch workflow runs after successful scraping and maintenance, serializes uploads, skips identical bytes, retries transient errors and verifies the final file. No pull request can publish through this workflow. A failed prerequisite leaves the previous deployment in place. A failed verification after upload requires investigating the serving version.
- The server accepts only the dedicated HTTPS workers.dev endpoint. It validates response type, size, schema, source dates, roster, Friday windows and prayer sequence. Missing required data triggers live origin fallback. Missing events or adhan trigger their own fallback. Requests share one result for up to 30 seconds per process, ending at Dallas midnight. This is not a global rate limit. Monitor egress during failures.
- The offline page stores only today's public times and timestamps on the device. It excludes out-of-date records and labels saved times. Offline changes cannot be detected until reconnection.

## Rollout order

1. Check the production project identity and compare current grants, RPC owners, policies and migration history with the repository. Confirm a recovery copy exists. Test migration 006 on disposable PostgreSQL in Quality checks. Review any production differences, especially private profile helpers. Apply only migration 006 to the identified project. Never replay the seed or the disposable SQL test in production. Verify public reads, scheduled scraper writes and authorized profile actions.
2. Merge the tested branch with both feed switches unset. Check the existing /api/health, /api/prayers, /api/prayers?schedule=friday-only, / and /updates. The website is deployed manually. Deploy to preview first.
3. In the intended Cloudflare Free account, provision a dedicated static Worker named iqamatime-data with its workers.dev hostname. Verify no existing unrelated Worker has that name. Use a scoped Worker deployment token for this resource with no DNS or billing rights. In GitHub Actions secrets set CLOUDFLARE_ACCOUNT_ID, IQAMA_FEED_DEPLOY_TOKEN, NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY. Never use a service key for the anonymous reader.
4. Set the GitHub repository variable IQAMA_FEED_ORIGIN to https://iqamatime-data.<account-subdomain>.workers.dev without a trailing slash. Run Publish public schedules manually. Confirm the byte comparison, version, date, public headers, roster and individual source times. Check the next automated run and monitoring. Leave Vercel unset during this stage.
5. Set the same server-side IQAMA_FEED_ORIGIN in the Vercel preview. Compare rendered schedules with both direct origin APIs. Exercise unavailable, corrupt, expired and delayed feeds. Check offline reopening, disabled storage, DST, Dallas midnight, Friday labels, Jumu'ah exceptions and both light and dark modes. Enable production only after verification. Keep the mobile consumer on the same v1 contract.
6. Before App Store release, run a full Friday cycle and a local midnight transition. Check quota trends against a pre-rollout baseline, deployment freshness, backups, and private profile smoke tests. Verify that alerts reach the maintainer. Keep a log of failures and safe recovery times.

## Maintenance and rollback

Production uptime includes the feed when the GitHub variable is set. The original origin API and health probe remain independent so the scheduled gap recovery checks cannot accidentally read their own cache. Keep the ChatGPT outage watcher read-only. Daily and weekly reviews should include Publish public schedules, its most recent successful verification, and disagreement between the public copy and the origin. Never create parallel repair loops. No task should treat a blocked network request as proof of an outage.

If data is wrong, unset the Vercel variable and redeploy iqamatime-v2 or restore the previous known-good web deployment. Disable publishing by unsetting the GitHub variable separately. Confirm the direct origin against the affected masjid. Repair the source and publish again before reenabling reads. Do not label an older schedule as current. If credentials are exposed, revoke and rotate them without posting values in reports.

Check monthly Supabase egress, database and backup sizes, Vercel transfer and functions, and GitHub usage. Investigate at 50%, 75% and 90% of each actual quota. Do not silently enable overages or paid plans. Verify public repository workflow activity regularly. A missed schedule should trigger investigation even if users still see a cached timetable.

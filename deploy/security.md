# IqamaTime abuse protection

The two production firewall rules belong to iqamatime-v2 on the latrahimo Hobby team. Keep the free fixed-window IP limit at 90 calls per 60 seconds on /api/ and deny absent Authorization headers on /api/scrape, /api/scrape-events and /api/recover. The handlers still validate the secret. Never include credentials in firewall rules. Vercel rate counters are regional. Normal pages and static files are outside this API rule. The public prayer handler shares identical database work for at most ten seconds per process, bounded by Dallas midnight.

The web and phone clients use the same Supabase profile functions. Migration 009 applies after 007, with or without the independent profile deletion feature. It preserves sessions, user data, and profile function names. IP grouping is approximate on shared Wi-Fi. It uses a salted bucket per IPv4 or IPv6 /64. Account limits survive changes of network. Do not raise an exception after recording a rejected login, since PostgreSQL would roll back the counter.

- Limit signup attempts to 6 per network per hour, with a site ceiling of 120 per hour.
- Limit login requests to 40 per network and 1,500 sitewide per 15 minutes. Five wrong PINs in one account window stop new logins until the window expires. A successful login clears the account counter.
- Existing sessions, preferences and check-ins continue to work. Failed authentication issues no token. Throttled calls request HTTP 429.
- Expired buckets are ignored and pruned in small batches on activity. Raw IPs and PINs are excluded from counters and alerts.

Security monitoring uses the existing repository secrets on main, with an hourly schedule at minute 38 UTC. It reads only the aggregate monitoring RPC. It fails if the RPC is unavailable, database size reaches 375 MB, or the current and preceding UTC hour combined have at least 30 registrations, 30 failed logins or 10 throttled calls. GitHub scheduling and notifications may be delayed. Review the Vercel firewall, Supabase usage and the most recent successful run before adjusting limits. Database size is separate from transfer usage. Do not enable paid capacity or automatic upgrades.

Run npm run check and the disposable PostgreSQL tests in .github/workflows/quality.yml before publishing. Test shared Wi-Fi, correct and incorrect PINs, counter expiry, session isolation, schedule visibility and recovery. Never run the fixture SQL on the hosted database.

For incidents, disable only the affected firewall rule, or restore the prior ready web deployment with production environment variables. For database issues replace the affected functions in a transaction using the preceding reviewed definitions, retaining the search paths and grants from migration 007. Do not replay the whole profile seed or delete profile tables. Keep monitoring independent of scraper and backup success.

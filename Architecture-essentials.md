# Architecture essentials

Status: executable prototype started 2026-09-28. Architecture.md is authoritative; update both when decisions change.

## Mobile back navigation and PWA settings — 2026-11-29

Android Back traverses actual screen visits and stays in Tripora at the root.
The PWA maps browser Back to screen visits and open overlays. Account changes
clear screen history. The navigation row appears when it provides a back
action. PWA installation help and manual version checks are under app settings
on login and Account. Automatic update checks and the waiting-update notice
remain available.

## Place visit status on maps and in the schedule — 2026-11-28

Visited markers show a green check badge beside the category icon. Places,
Plan and linked schedule activity details edit the same saved place's
`visited` field via the local transaction and place outbox. Linked days and
the trip overview read from that saved record. Activity completion uses
each plan entry's own `done` field.

## Map location, external exports and trip covers — 2026-11-20

- Places and Plan render a blue device-location marker on inline and fullscreen maps. The center control starts foreground access on demand and explicitly moves the camera. Later fixes update the marker; leaving the map ends the subscription. Tripora keeps fixes in memory. The web shell permits its own geolocation, subject to browser and OS permissions.
- Export reuses the local place scopes. Google Maps and Apple Maps URLs open one place or a route of up to five stops. Plan routes order unique saved places by their first visit in the selected scope. Google My Maps CSV holds names and coordinates or addresses, with at most 1,999 places plus a header per file.
- A trip cover is an owner-managed, versioned record in the existing entry store. The private photo queue makes full and thumbnail copies durable on the device, uploads before publication and downloads both copies after metadata sync for active participants. An empty cover reference removes the image.

## Offline preparation and audit follow-up — 2026-11-19

Account SQLite v4 preserves the first queued trip operation and stages the
latest local edit or deletion for acknowledgement. Existing queues and v3
readiness timestamps migrate in place. The app records offline readiness
after metadata pulls and reports media cleanup separately. Trip status shows
last download, local photos and pending work. Photo preparation can overlap
network sync, with account changes blocked until the local action finishes.
The initial roster request waits for active sync to finish.

Fullscreen map details manage keyboard focus on web and filter rows indicate
overflow. The daily picker searches saved place names and addresses locally.
GeoJSON has an optional notes-free variant with coordinates and visit dates.

## Places in the daily plan and file exports — 2026-11-18

Daily plan entries reference the existing saved place by `placeId`. A place
can have entries on several days. Each entry can be removed independently.
The plan reuses the Places map, details, category/status/search filters and
fullscreen frame, with an additional date scope and one pin per distinct place.
The new `accommodation` category uses a bed icon and defaults to activity
type `stay` when added from saved places. Storage schemas remain compatible.

JSON and GeoJSON are built locally from accessible account snapshots, with
scopes for all accessible trips, one trip, the whole plan or one day. JSON
includes places without coordinates. GeoJSON contains map points. Browsers
download directly and native sharing uses Expo Sharing.

## Category icon markers - 2026-11-16

Markers use the application's outline SVG icons instead of initials: pin for
place, utensils for food, cocktail glass for nightlife. Unknown/missing categories
fall back to the pin. These are the only persisted categories; no inferred venue
subtypes, schema or provider lookup is introduced. Native Icon and Leaflet SVG
share the same paths and category palette. A fixed 52 px target contains a 40 px
face; selection adds a contrasting outer ring and raises the marker without
changing its coordinates or remounting the map. Full category/place names remain
accessible, including keyboard activation on web. Last selection survives sheets
and inline/fullscreen transitions while the map component remains mounted.

## Compact fullscreen map - 2026-11-16

Fullscreen uses a shared native/web frame: a compact local search and accessible
48 px close icon above an otherwise expanding map. Category and visit-status
filters float above the bottom attribution, with horizontally scrollable rows
that sit side by side on wide screens. SafeAreaView on native and CSS safe-area
insets on web protect controls from cutouts/home indicators. Details/editing keep
their embedded sheet and retained camera behavior. Search still matches saved
name/address/display-name text; no provider lookup or data contract changes.
Inline/list controls retain their existing layout.

## Free hosting wake mitigation - 2026-11-10

User requested eliminating the observed server wait and explicitly reaffirmed
**0 cost and no payment card**, declining the proposed paid Render Starter option.
A single external UptimeRobot Free HTTP monitor checks only the public
`/health/live` endpoint every 300 seconds. The user signed in/created the monitor
account; monitor setup uses no API key, app credentials, trip data or private
media. No alert contacts/integrations or public status page were attached.
This supersedes the earlier no-keepalive implementation boundary for this beta.
The monitor runs outside Codex/the laptop, independently of the mobile app.

Render's platform health path changes from `/health/ready` to `/health/live`,
both in the existing service settings and `render.yaml`. Liveness performs no DB
query; readiness still validates the database and remains the separate release/
incident gate. Render sends health probes every few seconds: keeping the API
awake with the old DB-backed health path would also keep Neon awake. At the
recorded 0.25 CU minimum, continuously active compute would use roughly 180-186
CU-hours/month, above the currently documented 100 CU-hour Free allowance.
Neon scale-to-zero remains enabled; short database wakes can therefore remain.
A liveness success is not a claim that auth, database, sync or media are healthy.

This mitigates ordinary idle spin-down; it does not disable Render's Free policy
or promise an SLA. Missing external checks, provider restarts, quota exhaustion
and network faults can still produce a cold start. Render's 750 running hours
are shared across the workspace; one always-running service uses 720-744 hours
in a 30/31-day month, leaving little room for another Free service. No unrelated
service is changed. Current activation and idle-window evidence:
[hosting wake report](docs/SERVER_WAKE_2026-11-10.md) and [status](docs/STATUS.md).

## Map return, filters and startup responsiveness - 2026-11-10

User requested return from place details to the same map position, map filtering by
city/place/category, meaningful spot labels and investigation of slow startup.
Fullscreen details and editing now render as an embedded sheet inside the existing
map modal. Closing the sheet or pressing Android Back closes that sheet first;
the map stays mounted. Inline details retain the usual modal. Native camera
center/zoom/bearing/pitch and web center/zoom survive inline/fullscreen remounts.
Filtering to zero matches retains the map and controls. Category/status and a local,
accent-insensitive name/address/location-display-name query are available in both
map sizes. City matching uses saved address/display-name text; there is no separate
structured city field or geocoder call. Labels use category M/H/I plus up to two
name initials, keeping category colors and accessible full place names.

Session restore already reads local credentials without contacting the server.
Previously initial/foreground sync set the global busy state and locked local
writes/navigation until the network finished. Sync now has a separate visible
status and permits local transactions through the existing immutable outbox and
dirty-record reconciliation. Account changes and online lifecycle actions remain
serialized with sync. Foreground retry cadence, API/auth/schema/media contracts
and the 75-second request timeout are unchanged. A read-only public readiness
measurement returned 200 after 44,633 ms, then 200 after 243 ms, consistent with
an idle hosting wake-up; this does not measure the native launch time or prove
server-side timing attribution. Local use no longer waits for that response.
First login, fresh remote data and online maps still require the server/network.
No paid service, keepalive or provider change is introduced.

## iPhone PWA — accepted 2026-11-03

User selected Safari Home Screen PWA at zero Apple membership cost; native Android
remains. Reuse Expo UI, Identity and sync. Web uses sql.js SQLite/WASM with the same
schema/outbox/cursors. One atomic localStorage snapshot per account commits after SQL
and before reporting success; on storage failure restore both in-memory records and
outbox to the previous snapshot. A single-tab Web Lock prevents overwrites. This
first-beta metadata store has a small browser quota (commonly about 5 MiB before
base64/string overhead); quota failure preserves previous data and the draft. Photos
and tokens use separate IndexedDB stores. There is no OPFS dependency, Expo web vendor
patch or volatile fallback. Native SQLite/WAL remains unchanged.

Browser tokens are not Keychain-protected. Same-origin HTTPS, CSP/no third-party
scripts and private/no-store API responses are required. HTML dates/confirmations and
online Leaflet maps replace native bridges on web. Public PWA assets ship with the
existing API image; no extra provider/CORS. Service worker caches build assets only,
normally waits for old clients to close and preserves snapshots/outbox/photos. Eviction/user
clearing and no background-sync guarantee remain explicit. All autonomous checks
precede physical iPhone acceptance. [Plan](docs/IPHONE_PWA_PLAN.md) and STATUS track
browser, deployment and device evidence separately. This supersedes iPhone deferral.

PWA updates (2026-11-17) check on startup/foreground/reconnect and offer a manual
check plus a visible update notice. Explicit confirmation may activate the waiting
worker with one open window and reload only that page; multiple windows block the
action. Warn about unsaved drafts; retain all saved account data and pending work.
Legacy cache-first clients can load `/?update=20261117` without clearing storage;
the new entry removes that recovery query for subsequent offline root reloads.

## Trip overview and expanded map — 2026-11-02

Follow-up: the same shared TripHero component renders each trip in “Moja putovanja” (upcoming/current/past, including newly created trips) and the selected-trip overview. List cards retain their accessible open action plus trip/sync/access status below the shared title/destination/date/role content.

User requested a prominent trip header, quieter budget placement and a fullscreen map. The overview uses a local SVG travel-card background; budget/expenses are a standard row under “Za tvoje putovanje”, retaining pending-inclusive totals. Places can open the filtered native map in a fullScreen Modal with SafeAreaView and no ScrollView, isolating gestures from the app scroll. Only one map is mounted. The 2026-11-10 follow-up above supersedes the original refit/close-on-marker behavior: camera position is retained and fullscreen details/editing stay inside the map modal. Android Back closes an open sheet before the map. Attribution stays enabled. No new service, dependency, schema or sync behavior. Native gesture/layout acceptance remains pending.

## Existing foundation

- User decisions 2026-10-30: zero-cost internet beta using Render Free, Supabase Free PostgreSQL/private objects and Brevo Free transactional email. Identity remains the auth system; no Supabase Auth/sync. Provider accounts/credentials, delivery and real deployment are not provisioned. See docs/FREE_BETA_SETUP.md.
- Confirmed-email login is required in hosted mode; local private outbox supports synthetic tests. Native confirmation/resend/reset forms use Identity codes (one hour). Password reset revokes prior access/refresh tokens.
- User-requested deletion requires password, exact phrase and final confirmation; erases owned trips plus own contributions in other trips. Persist erased tombstones/minimal credential-free identity stub, revoke sessions/membership/invitations, clear receipt/PII, purge this device's account scope. Pending remote byte deletion remains tracked/retriable; downloaded copies/backups are not remotely erased.
- Place creator IDs are persisted/backfilled from earliest retained receipts. Hosted keys persist in PostgreSQL and are certificate-encrypted; photo bytes use a private Supabase bucket. Startup checks closed Data API schema/private bucket, HTTPS origins and verified DB TLS. API ephemeral disk is not durable storage.
- Launcher branding is a source SVG suitcase/airplane with generated ordinary/adaptive PNGs in the existing theme. No paid assets.

- Android and iPhone, offline read/write, shared trips and memories are confirmed.
- Working prototype: Expo SDK 57/React Native/TypeScript, local SQLite, ASP.NET Core .NET 10.
- EF Core/PostgreSQL and Identity opaque bearer/refresh tokens are implemented; the user selected free hosted providers above, but deployment remains pending.
- One mobile client, one backend; feature-based organization.
- UI reads local data. Save entity and outbox operation in one local transaction.
- Stable client IDs, operation deduplication, record versions, tombstones and server pull cursor.
- Never silently overwrite a dirty local record or discard an unresolved conflict.
- Retry an operation with the same ID; do not duplicate expenses.
- Server checks membership on all data and media access.
- Offline revocation is not instantaneous; do not claim it is.
- Keep credentials in platform secure storage; local data is account-scoped.
- Money uses exact representation; one currency per trip initially.
- Implemented money: canonical integer-minor-unit strings, server Int64 validation and client BigInt totals. EUR/USD/GBP have two decimals; owner sets currency/budget, currency locks after any expense. Payer differs from immutable author; no debt settlement.
- Calendar dates/local itinerary times differ from UTC audit timestamps.
- Places/Food/Nightlife are separate views over a shared place concept.
- Images need durable local copies, private remote storage and a separate upload queue.
- User confirmed personal packing on 2026-10-22. Only its author sees/changes it, including against owner access. Active members share plan edits; expense/memory author edits own content and owner can moderate (prototype default).
- Plan uses optional calendar date/local HH:mm and references places. Shortening a trip rejects activities outside the new dates until explicitly adjusted/unscheduled.
- SQLite v3 adds validated entry payloads, queue/follow-up state and local-media metadata without losing old queues. Old readiness timestamps are invalidated. Sync: trips/access → places → referenced image uploads → entries (budget first) → acknowledged cleanup.
- Photos: native gallery → bounded PNG 1280 px + thumbnail 320 px → account document storage → hashed, idempotent private upload. Limits: one image/memory, 100 assets/trip, 8 MiB image and 1 MiB thumbnail. Supabase Free private objects selected for hosted beta; local filesystem remains for development.
- Photo sizing uses decoded dimensions after EXIF rotation. Pending oversized PNGs rejected with 400/invalid_media can be hash-verified and prepared at new paths without changing the asset ID or immutable entry outbox; persisted repaired copies survive retries/restarts, while tracked originals remain until guarded cleanup. Accepted/downloaded media and other errors are excluded. No schema/API change.
- API validates PNG structure/CRC/decompression bounds, checks membership/publication on downloads and returns private/no-store responses. Downloads are explicit/hash-verified; metadata readiness excludes image bytes. Interrupted uploads retry whole files.
- Unreferenced confirmed-deleted media is cleaned only when no active/pending reference needs it. Other orphans expire after seven days; .part files after one day on foreground/manual cleanup. Uploader/owner moderation is enforced.
- No promises of synchronization while the app is closed.
- No microservices, CQRS framework, chat, AI, booking or debt settlement in initial scope.
- Current mobile UI: registration/login, persisted session, account-scoped trip create/list/update/delete, synchronization and explicit conflict choices.
- UX redesign 2026-10-23: global Trips/Sync/Account navigation is separate from selected-trip Overview/Plan/Places/Expenses/More. Personal packing, memories, membership and settings are routed from More/overview shortcuts. Existing React state navigation gains typed sections and Android back handling; forms/details use native modals, shared raspberry/pale-sky tokens and SVG icons. Native SDK 57 date/time controls preserve calendar-only YYYY-MM-DD/HH:mm payloads; no DB/API/sync contract changes. See docs/UX_REDESIGN.md for acceptance and device limits.
- Server: owners write trip metadata; accepted members can pull shared trips. Owners and active members maintain shared places/food/nightlife and plan. Invitations, revocation and member removal are online; authenticated private media is implemented for development.
- Places use one category model, separate views, notes/address/HTTP(S) link, visited filter/status and local CRUD. Account SQLite v2 adds place tables/cursor without losing v1 queued work.
- Offline place edits keep the first request immutable and stage a follow-up ID. Acknowledgement atomically queues the latest draft against its server version; conflicts retain that draft and require an explicit choice.
- Sync reconciles parent trips/access before places. Membership grant bumps child versions; trip deletion atomically tombstones children. Place API rechecks membership/parent on every operation under the existing transaction lock.
- Prepare for offline records a persisted metadata snapshot timestamp only after trip/place/entry paginated downloads finish. Interrupted pulls resume. Photos require explicit download; the timestamp does not promise offline maps, image bytes or native cold-start proof.
- Invitations: existing registered recipient, manually shared 256-bit code, seven-day expiry, SHA-256 hash stored; invitations are not emailed. Account verification/recovery has the separate email adapter above. Only owner manages base trip metadata/membership.
- Accept/revoke/remove and sync use one transaction lock. Acceptance bumps trip version; every pull atomically reconciles a full accessible ID/role snapshot. Revoked copies/pending work remain local and visibly stop uploading; offline erasure is not promised.
- Logout confirms retention of unsent work; session expiry preserves local data and requests reauthentication. Foreground sync retries every 30 seconds and on resume/manual action; overlapping sync/refresh calls share work.
- Automated SQLite, component and mobile-core HTTP tests pass; native SecureStore/SQLite bridges and physical devices remain unverified. Consult docs/STATUS.md before continuing.
- Prototype data uses tripora-prototype.db; do not reuse it as an authenticated account database.
- Automated desktop SQLite tests and mobile bundle exports are not native-device persistence proof.
- Phase 9: local trip overview includes pending-inclusive exact money, personal packing and explicit image availability. Storage failures keep previous commits/queues; native photo preparation uses an advisory 32 MiB free-space check and error cleanup.
- Secure-storage writes/clear are serialized and generation-guarded against logout races. Auth/API responses use private/no-store. Development Data Protection keys live in Tripora:KeyRoot beside DB/media; switching from host-default keys requires reauthentication.
- Session restore waits for queued storage changes and checks the session generation after asynchronous reads/scope validation. Requests and their one authorized retry stay bound to the starting generation; late responses cannot be applied or retried under another account. Refresh coalescing is generation-scoped; logout immediately blocks new requests.
- Local backup/restore uses a runner/maintenance lock, clean pg_ctl shutdown and SHA-256 manifests for PostgreSQL 17, media, keys and settings. Restore only into a new local-data folder on the same platform/architecture. No overwrite, encrypted/off-host backup or phone-outbox backup is implied; private beta still needs device and production recovery/distribution decisions.

## Visual and connection update — 2026-10-31

The explicit user palette supersedes raspberry/pale-sky: primary #0593C6, surface #FCFFFF, accent #D83995, with darker text variants and blue/pink tinted panels. Existing global/trip navigation, account scopes, DB/API/sync payloads remain. Shared tokens, cards, controls, day selector and launcher assets follow this palette.

SessionClient bounds each JSON request, including response-body consumption, with AbortController and a cleared 75-second timer instead of the old 15-second fetch-only AbortSignal.timeout. This accommodates an approximately one-minute free-host cold start; it is no availability guarantee. Arbitrary POSTs are not automatically replayed on network failures. Existing immutable sync operation IDs, foreground/resume retry and session-generation checks remain. Failure preserves account credentials and local outbox. The UI's existing global busy lock can remain active while a slow request waits; independent editing during sync needs a separate bounded change.

The current QA endpoint is a local computer HTTPS service, not internet hosting. No hosted URL/credentials are provisioned. Stopped laptop processes, stale runner locks, missing USB forwarding or laptop sleep can make it unreachable. Render Free wakes on demand after idle; Supabase Free can pause after prolonged inactivity. There is no zero-cost always-on guarantee. No paid hosting, OS auto-start service or keepalive automation has been enabled.

Maps remain proposal-only: no dependencies, schema, endpoints or map UI added. See [map research](docs/MAP_RESEARCH.md) and [connection evidence](docs/DESIGN_CONNECTION_2026-10-31.md). Provider, persistence rights, EEA rules and costs require agreement before implementation.

## Maps and card-free beta — accepted 2026-10-31

This section supersedes the earlier research-only map boundary and the Supabase-based hosting proposal. The user authorized implementation of name+city lookup with candidate confirmation, an online trip map, offline saved lists, zero cost and no bank card even for hosting. Small initial audience; market release requires a new capacity review. Full decision: [0005](docs/decisions/0005-maps-and-no-card-beta.md).

MapLibre 11.5.1 adds a native Popis/Karta view within Places, category/status filters, numbered category-colored markers, existing details and external Google Maps directions by coordinates (no Google API key). SDK 57/new architecture compatibility is checked through typecheck/exports and Android compilation; new native install required. Runtime config provides tile URL/attribution; the beta default is OSM raster with application User-Agent, visible attribution and normal HTTP cache, without offline packs/prefetch. Saved lists remain available when the map/provider cannot load.

Authenticated /api/places/search accepts a trip and optional public name/address/city after a user action; at least one nonblank search field and current trip membership are required. Name/city-only older clients remain compatible. Queries preserve diacritics, normalize Unicode/whitespace and deduplicate comma-separated components. An empty full name/address/city lookup can fall back to the supplied address/city, never a fabricated or automatically selected position. Both calls share the global PostgreSQL transaction advisory lock, 1.1-second spacing and default 200/day budget; per-account limit remains 12/minute. Nominatim-compatible responses yield at most five finite/bounded, deduplicated OSM candidates. Invalid individual rows are skipped; wholly malformed responses return unavailable, separately from empty results and quota errors. A versioned hashed-query cache survives restarts: positive results last 30 days, empty results five minutes; the new version bypasses legacy 30-day empty entries. Logs record provider status/failure type without search text/URLs. No autocomplete, bulk backfill or confidential notes sent to providers. Search and map tile origins are server-configurable. Cache rows retain public results, not raw queries or account identities. Public OSM service limits are not a production SLA. See [search repair and verification](docs/PLACE_SEARCH_FIX_2026-11-01.md).

Place location is optional latitude/longitude/displayName/provider/providerId, stored in existing SQLite JSON and server nullable LocationJson via an additive migration, plus PlaceSearchCache. No existing outbox rewrite/local DB version bump. Existing entity+operation atomic writes, immutable IDs/follow-ups, retry, pull, conflicts, removals and tombstones carry coordinates. Null location is omitted from server mutation serialization to preserve old receipt digest shapes. Renaming/address/city changes clear stale location; asynchronous search generations prevent old results attaching to a new draft. Conflict descriptions include both coordinate versions. Place/account deletion clears server coordinates.

Hosting uses Render Free API, Neon Free PostgreSQL, Cloudinary Free authenticated original/thumbnail objects and Brevo Free email. The four accounts are connected and the API is live; verified transport evidence and remaining acceptance gates are in [the hosted checkpoint](docs/HOSTED_BETA_2026-10-31.md). Supabase support remains optional for prior environments. Neon does not replace Identity/auth/sync. Production still requires hosted opt-in, confirmed email, durable certificate-encrypted DB keys and verified DB TLS; Neon mode rejects unexpected exposed Data API roles without requiring Supabase roles. Cloudinary signed upload/download/delete and inventory operate server-side; provider URLs/credentials never reach clients. Stable IDs, exact PNG/hash checks, existing API authorization and retriable byte deletion remain. Inventory is limited to every 30 minutes per process; confirmed deletions are independent. Setup and all external gates: [no-card guide](docs/NO_CARD_SETUP.md).

The user initially had no provider accounts and requested registration steps; all four are now registered. Card-required registration, quotas or provider rejection cannot be hidden by a paid upgrade. Short automatic cold start is acceptable, but full unattended availability and hosted combined backup still need acceptance. No keepalive automation or OS autostart is introduced.

Publication checkpoint — 2026-10-31: user made the repository public and authorized commit/push to codex/offline-foundation. Source 4890618 is live on Render Free at https://tripora-l4c7.onrender.com. Provider secrets and the verified sender address were connected with explicit approval; actual readiness/restart, Brevo test delivery and private Cloudinary adapter transport pass. This is not full hosted auth/sync, device, idle/multi-day or backup acceptance. Main and parent legacy history remain unchanged. Current setup state is in docs/STATUS.md.

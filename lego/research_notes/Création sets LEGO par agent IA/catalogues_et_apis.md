# LEGO parts catalogues and APIs for turning an LDraw model into a purchasable BOM (state: 8 Dec 2026)

Reading notes for the report writer:

- "Verified locally" means I downloaded the file on 2026-12-08 and inspected it myself (Rebrickable CDN CSV dumps last-modified 7-8 Dec 2026, `LDConfig.ldr` update 2026-11-09, `rb.db` release of ~7 Dec 2026, Rebrickable Swagger JSON).
- Pages I could NOT read: `rebrickable.com/downloads/`, `/terms/`, `/colors/` (Cloudflare JavaScript challenge, HTTP 403) and everything on `www.bricklink.com` / `studio.bricklink.com` (HTTP 405 to automated clients). Claims that depend on those pages are listed under Gaps, not as findings.
- `rebrickable.com/api/v3/docs/` answered HTTP 402 to the WebFetch tool but was readable with a plain HTTP client; the quotes below come from that page as served on 2026-12-08.
- No Rebrickable/BrickLink/BrickOwl API key was available, so no authenticated API call was made. Response field names are taken from documentation, not from live responses.

## 1. Rebrickable: API v3, endpoints, limits, CSV dumps, licence

### Takeaway
Rebrickable is the only source that is free, key-based, and bulk-downloadable, and as of December 2026 its CDN publishes `part_mappings.csv.gz` and `color_mappings.csv.gz`, so the full cross-reference (Rebrickable ↔ BrickLink / BrickOwl / LEGO / LDraw) for parts and colours is available offline without the API. The API is throttled to about 1 request/second and its owner explicitly asks bulk users to use the CSV files instead.

### Cited Findings

API basics
- Base URL is `https://rebrickable.com/api/v3/`; every call must be authenticated either with an HTTP header `Authorization: key <your_key>` (the key must be prefixed with the text `key `) or with a `key` GET/POST parameter — [Rebrickable API v3 docs](https://rebrickable.com/api/v3/docs/)
- Rate limit: HTTP 429 means "Request was throttled - you are sending too many requests too fast. Accounts are allowed to send on average one request/sec, with some small allowance for burst traffic." — [Rebrickable API v3 docs](https://rebrickable.com/api/v3/docs/)
- Ignoring 429 responses can get the IP "temporarily banned", with a wait of "1-2 days", and "in extreme cases, you may receive a permanent ban" — [Rebrickable API v3 docs](https://rebrickable.com/api/v3/docs/)
- The docs carry a banner: "The API is currently severely overloaded, to the point where I might have to prevent new apps. If you can use the CSV files instead, please do so." — [Rebrickable API v3 docs](https://rebrickable.com/api/v3/docs/)
- Bulk-usage rule: "If you just want a full list of all Sets/Parts/Minifigs/etc you must use the CSV files from the Downloads page instead." — [Rebrickable API v3 docs](https://rebrickable.com/api/v3/docs/)
- The API has no price data: "There is no Set/Part pricing data available, as that data is owned by external sites such as BrickLink or BrickOwl." — [Rebrickable API v3 docs](https://rebrickable.com/api/v3/docs/)
- Terms: the docs say "Make sure to review our Terms page for restrictions/allowed use of the API and the data it provides." (the Terms page itself was not readable, see Gaps) — [Rebrickable API v3 docs](https://rebrickable.com/api/v3/docs/)
- Pagination: `page` (base 1) and `page_size` (default 100, maximum 1000), plus `ordering`; list results carry `next` and `previous` URLs — [Rebrickable API v3 docs](https://rebrickable.com/api/v3/docs/)
- Batching: one call `/lego/parts/?part_nums=3001,3002,3003&inc_part_details=1` is recommended instead of one call per part; `inc_color_details=0` shrinks responses — [Rebrickable API v3 docs](https://rebrickable.com/api/v3/docs/)
- Most recent changelog entries: 2026-11-26 "Usage of inc_part_details=0 now properly disables part details output"; 2025-07-23 "print_of field removed from default parts list/search unless use inc_part_details=1" — [Rebrickable API v3 docs](https://rebrickable.com/api/v3/docs/)
- MOC data is not in the API: "2020-04-19 Removed support for MOCs. There are too many sites stealing our MOC data" — [Rebrickable API v3 docs](https://rebrickable.com/api/v3/docs/)
- The machine-readable spec is at `https://rebrickable.com/api/v3/swagger/?format=openapi` and was downloadable without a key (52 KB, `application/openapi+json`) — [Rebrickable Swagger](https://rebrickable.com/api/v3/swagger/?format=openapi)

Catalogue endpoints (all GET, from the Swagger file, verified locally)
- `/api/v3/lego/colors/` and `/api/v3/lego/colors/{id}/` — [Rebrickable Swagger](https://rebrickable.com/api/v3/swagger/?format=openapi)
- `/api/v3/lego/parts/` with query filters `part_num`, `part_nums`, `part_cat_id`, `color_id`, `bricklink_id`, `brickowl_id`, `lego_id`, `ldraw_id`, `search`, `ordering`, `page`, `page_size` — [Rebrickable Swagger](https://rebrickable.com/api/v3/swagger/?format=openapi)
- `/api/v3/lego/parts/{part_num}/` ("Get details about a specific Part") — [Rebrickable Swagger](https://rebrickable.com/api/v3/swagger/?format=openapi)
- `/api/v3/lego/parts/{part_num}/colors/` ("Get a list of all Colors a Part has appeared in") — [Rebrickable Swagger](https://rebrickable.com/api/v3/swagger/?format=openapi)
- `/api/v3/lego/parts/{part_num}/colors/{color_id}/` and `/api/v3/lego/parts/{part_num}/colors/{color_id}/sets/` — [Rebrickable Swagger](https://rebrickable.com/api/v3/swagger/?format=openapi)
- `/api/v3/lego/elements/{element_id}/` exists only as a single-item lookup; there is no list endpoint `/lego/elements/` in the spec — [Rebrickable Swagger](https://rebrickable.com/api/v3/swagger/?format=openapi)
- Also `/lego/part_categories/`, `/lego/sets/`, `/lego/sets/{set_num}/parts/`, `/lego/minifigs/`, `/lego/themes/`, and user-collection paths under `/users/{user_token}/…` (partlists, setlists, lost_parts, allparts, build) — [Rebrickable Swagger](https://rebrickable.com/api/v3/swagger/?format=openapi)
- The Swagger file's `definitions` object is empty, so it does not document response fields — [Rebrickable Swagger](https://rebrickable.com/api/v3/swagger/?format=openapi)
- `external_ids` was added to part listings on 2017-09-14, and since 2018-04-11 the "external system filters in /lego/parts/ no longer return the external part number if an external system mapping is in place" — [Rebrickable API v3 docs](https://rebrickable.com/api/v3/docs/)
- `/lego/parts/{part_num}/colors/` returns only colours that occur in sets ("was also returning colors with num_sets = 0" before the 2020-07-20 fix) — [Rebrickable API v3 docs](https://rebrickable.com/api/v3/docs/)
- A third-party schema (Microsoft Power Platform connector, page updated 2025-04-25) lists part fields `external_ids.BrickLink`, `external_ids.BrickOwl`, `external_ids.LDraw`, `external_ids.Brickset` (arrays of strings), `year_from`, `year_to`, and colour fields `external_ids.{BrickLink,BrickOwl,LEGO,Peeron,LDraw}.ext_ids` and `.ext_descrs` — [Microsoft Learn connector reference](https://learn.microsoft.com/en-us/connectors/rebrickableip/)

CSV database dumps (verified locally by downloading each file)
- These CDN URLs returned HTTP 200 on 2026-12-08: `https://cdn.rebrickable.com/media/downloads/{name}.csv.gz` for `colors`, `parts`, `elements`, `part_relationships`, `part_categories`, `inventories`, `inventory_parts`, `inventory_minifigs`, `inventory_sets`, `sets`, `minifigs`, `themes`, `color_mappings`, `part_mappings`, `set_mappings`; a `.csv.zip` variant of `parts` also answered 200 — [Rebrickable CDN, parts.csv.gz](https://cdn.rebrickable.com/media/downloads/parts.csv.gz)
- The files carried `Last-Modified: Mon, 07 Dec 2026 07:12 GMT` (set_mappings: 8 Dec 2026), consistent with a daily rebuild — [Rebrickable CDN, part_mappings.csv.gz](https://cdn.rebrickable.com/media/downloads/part_mappings.csv.gz)
- `parts.csv` columns: `part_num,name,part_cat_id,part_material`; 65,058 rows; it contains NO external IDs — [Rebrickable CDN, parts.csv.gz](https://cdn.rebrickable.com/media/downloads/parts.csv.gz)
- `colors.csv` columns: `id,name,rgb,is_trans,num_parts,num_sets,y1,y2`; 275 rows; it contains NO external IDs — [Rebrickable CDN, colors.csv.gz](https://cdn.rebrickable.com/media/downloads/colors.csv.gz)
- `elements.csv` columns: `element_id,part_num,color_id,design_id`; 114,860 rows, of which 93,114 have a `design_id` — [Rebrickable CDN, elements.csv.gz](https://cdn.rebrickable.com/media/downloads/elements.csv.gz)
- `part_relationships.csv` columns: `rel_type,child_part_num,parent_part_num`; 37,644 rows: P 30,233, R 3,021, B 1,572, A 1,191, M 1,165, T 462 — [Rebrickable CDN, part_relationships.csv.gz](https://cdn.rebrickable.com/media/downloads/part_relationships.csv.gz)
- `inventory_parts.csv` columns: `inventory_id,part_num,color_id,quantity,is_spare,img_url`; 1,576,458 rows — [Rebrickable CDN, inventory_parts.csv.gz](https://cdn.rebrickable.com/media/downloads/inventory_parts.csv.gz)
- `inventories.csv` columns: `id,version,set_num` (48,275 rows) — [Rebrickable CDN, inventories.csv.gz](https://cdn.rebrickable.com/media/downloads/inventories.csv.gz)
- `part_mappings.csv` columns: `part_num,ext_system,ext_id,is_export_id,is_import_id`; 183,649 rows; `ext_system` is one of BL, BO, LE, LD — [Rebrickable CDN, part_mappings.csv.gz](https://cdn.rebrickable.com/media/downloads/part_mappings.csv.gz)
- `color_mappings.csv` columns: `id,ext_system,ext_id,ext_descr,is_export_id,is_import_id`; 846 rows; example row `0,BL,11,"[""Black""]",True,True` — [Rebrickable CDN, color_mappings.csv.gz](https://cdn.rebrickable.com/media/downloads/color_mappings.csv.gz)
- `set_mappings.csv` columns: `set_num,ext_system,ext_id` (72,660 rows; systems include BS = Brickset) — [Rebrickable CDN, set_mappings.csv.gz](https://cdn.rebrickable.com/media/downloads/set_mappings.csv.gz)
- Mapping-system codes: "BL BrickLink, BO BrickOwl, LE LEGO, LD LDraw"; in documented examples `is_export_id` is used for Rebrickable→external lookups and `is_import_id` for external→Rebrickable lookups — [rb.db documentation](https://rbdb.ojuuji.com/)
- Relationship codes: A = Alternate, B = Sub-Part, M = Mold, P = Print, R = Pair, T = Pattern — [rb.db documentation](https://rbdb.ojuuji.com/)
- The three mapping tables are recent additions: rb.db's changelog says "Updated on 02-Dec-2026: added three new tables" (`color_mappings`, `part_mappings`, `set_mappings`) — [rb.db documentation](https://rbdb.ojuuji.com/)
- Site footer statistics on 2026-12-08: 28,878 sets, 65,060 parts, 17,405 minifigs — [Rebrickable API v3 docs](https://rebrickable.com/api/v3/docs/)

### Inferences
- The brief's question "do the CSV dumps include external IDs / colour mappings or only the API?" has changed answer very recently: `parts.csv` and `colors.csv` still do not, but the separate `part_mappings.csv` and `color_mappings.csv` do. Because rb.db only added them on 2 Dec 2026, most tutorials and older tools still assume the API is required.
- A BOM tool should be built on the CSV dumps (one refresh per day at most) and use the API only for per-user features (part lists) or spot checks; this is both what the operator asks for and the only approach that fits the 1 req/s limit.
- `elements.csv` gives the LEGO element ID (part + colour) and design ID needed for LEGO Pick a Brick uploads, without any API call.

### Gaps
- Licence / terms of the data: I could not read `https://rebrickable.com/terms/` or `https://rebrickable.com/downloads/` (Cloudflare challenge). I found no reliable quotation of the licence text for the CSV dumps or of attribution/commercial-use conditions. This must be read by a human before redistribution of the data.
- Whether the Downloads page lists additional files beyond the 15 I verified, and its own schema diagram, was not checked.
- Exact JSON field names of `/lego/parts/{part_num}/colors/` (commonly `num_sets`, `num_set_parts`, `year_from`, `year_to`, `elements`) were not confirmed against a live response; the Microsoft connector page shows `year_from`/`year_to` on parts and an `elements` array, but I did not confirm them for the part-colour object.
- How to obtain an API key (believed to be: free account → Settings → API) was not confirmed from a readable page.

## 2. Colour mapping between LDraw, BrickLink, Rebrickable, LEGO and BrickOwl

### Takeaway
Rebrickable's `color_mappings.csv` maps every Rebrickable colour to BrickLink, BrickOwl, LEGO and LDraw IDs, and LDraw's own `LDConfig.ldr` carries LEGO colour IDs as comments. Rebrickable colour IDs equal LDraw codes for the common solid colours, but NOT universally: 101 of 215 mapped colours differ, including several transparent colours with low IDs, so the mapping table must always be used.

### Cited Findings
- Colour table, verified locally from `color_mappings.csv` (rows with `is_export_id = True`); LEGO IDs cross-checked against the `// LEGOID` comments in `LDConfig.ldr` — [Rebrickable CDN, color_mappings.csv.gz](https://cdn.rebrickable.com/media/downloads/color_mappings.csv.gz); [LDraw LDConfig.ldr](https://library.ldraw.org/library/official/LDConfig.ldr)

| Colour (BrickLink/Rebrickable name) | LDraw code | Rebrickable ID | BrickLink ID | LEGO ID (LEGO name) | BrickOwl ID |
|---|---|---|---|---|---|
| Black | 0 | 0 | 11 | 26 (Black) | 38 |
| White | 15 | 15 | 1 | 1 (White) | 92 |
| Red | 4 | 4 | 5 | 21 (Bright Red) | 81 |
| Blue | 1 | 1 | 7 | 23 (Bright Blue) | 39 |
| Yellow | 14 | 14 | 3 | 24 (Bright Yellow) | 93 |
| Green | 2 | 2 | 6 | 28 (Dark Green) | 61 |
| Light Bluish Gray | 71 | 71 | 86 | 194 (Medium Stone Grey) | 64 |
| Dark Bluish Gray | 72 | 72 | 85 | 199 (Dark Stone Grey) | 50 |
| Tan | 19 | 19 | 2 | 5 (Brick Yellow) | 89 |
| Reddish Brown | 70 | 70 | 88 | 192 (Reddish Brown) | 82 |
| Orange | 25 | 25 | 4 | 106 (Bright Orange) | 80 |
| Dark Green | 288 | 288 | 80 | 141 (Earth Green) | 20 |
| Lime | 27 | 27 | 34 | 119 (Bright Yellowish Green) | 70 |
| Medium Azure | 322 | 322 | 156 | 322 (Medium Azur) | 73 |
| Trans-Clear | 47 | 47 | 12 | 40 (Transparent) | 97 |

- Coverage of `color_mappings.csv` over the 275 Rebrickable colours: LDraw 219, BrickLink 216, BrickOwl 205, LEGO 190 — [Rebrickable CDN, color_mappings.csv.gz](https://cdn.rebrickable.com/media/downloads/color_mappings.csv.gz)
- Of 215 colours with an LDraw export ID, 114 have Rebrickable ID = LDraw code and 101 do not — [Rebrickable CDN, color_mappings.csv.gz](https://cdn.rebrickable.com/media/downloads/color_mappings.csv.gz)
- Colours with Rebrickable ID below 1000 whose LDraw code differs (Rebrickable ID → LDraw code): Trans-Dark Pink 45 → 37; Trans-Neon Orange 57 → 38; Trans-Very Lt Blue 43 → 39; Trans-Medium Blue 143 → 41; Trans-Light Blue 41 → 43; Trans-Light Purple 236 → 44; Trans-Pink 230 → 45; Trans-Orange 182 → 57; Yellowish Green 158 → 326; Olive Green 326 → 330 — [Rebrickable CDN, color_mappings.csv.gz](https://cdn.rebrickable.com/media/downloads/color_mappings.csv.gz)
- Reading an LDraw code as a Rebrickable ID therefore silently returns a wrong colour in these cases: LDraw 41 is Rebrickable 143 (Rebrickable 41 is a different colour), LDraw 45 is Rebrickable 230, LDraw 57 is Rebrickable 182, LDraw 326 is Rebrickable 158, and LDraw 158 (Trans_Neon_Red) is Rebrickable 1102 — [Rebrickable CDN, color_mappings.csv.gz](https://cdn.rebrickable.com/media/downloads/color_mappings.csv.gz)
- Rebrickable IDs from 1000 upward (Modulex, Glitter, Opal, Vintage, Pearl… colours) are Rebrickable's own numbering and map to unrelated LDraw codes (e.g. Rebrickable 1040 → LDraw 30082) — [Rebrickable CDN, color_mappings.csv.gz](https://cdn.rebrickable.com/media/downloads/color_mappings.csv.gz)
- One Rebrickable colour can have several external IDs: Black has LDraw import IDs 0 and 256 (Rubber_Black) and LEGO IDs 26 and 342 ("CONDUCT. BLACK"); only one per system is flagged `is_export_id`, except 7 colours that have more than one LEGO export ID — [Rebrickable CDN, color_mappings.csv.gz](https://cdn.rebrickable.com/media/downloads/color_mappings.csv.gz)
- 56 Rebrickable colours have no LDraw mapping at all — [Rebrickable CDN, color_mappings.csv.gz](https://cdn.rebrickable.com/media/downloads/color_mappings.csv.gz)
- `LDConfig.ldr` (header `!LDRAW_ORG Configuration UPDATE 2026-11-09`) states its design rules: "LDraw and BrickLink mostly share naming conventions for their colours", "Where possible LEGO colour numbers were used", and "The LEGO numbers, names and LDD colours are taken directly from LEGO Digital Designer"; it has 185 `LEGOID` comment lines, e.g. `// LEGOID 194 - Medium Stone Grey` for code 71 — [LDraw LDConfig.ldr](https://library.ldraw.org/library/official/LDConfig.ldr)
- LDraw RGB values differ from Rebrickable's for the same colour (Black `#1B2A34` vs `05131D`; Lime `#A5CA18` vs `BBE90B`), so RGB matching is not a reliable join key — [LDraw LDConfig.ldr](https://library.ldraw.org/library/official/LDConfig.ldr); [Rebrickable CDN, colors.csv.gz](https://cdn.rebrickable.com/media/downloads/colors.csv.gz)
- BrickOwl's own `GET /v1/catalog/color_list` is described as mapping "our color IDs to LEGO and LDraw color IDs" — [BrickOwl API docs](https://www.brickowl.com/api_docs)
- BrickStore's database is built from "BrickLink catalog data, Rebrickable color mappings, and LDraw.org color definitions", i.e. the main open-source BrickLink tool also relies on Rebrickable for colour mapping — [rgriebl/brickstore-database](https://github.com/rgriebl/brickstore-database)

### Inferences
- "Rebrickable colour IDs are largely based on LDraw codes" is true for all 15 common colours in the table and for about half of all colours, but the exceptions are exactly where bugs hide (transparent colours, Olive/Yellowish Green). A tool should always go LDraw code → `color_mappings` (LD, `is_import_id`) → Rebrickable ID → (BL / LE / BO, `is_export_id`).
- LDraw-only pseudo colours (16 main colour, 24 edge colour, and "direct colours" `0x2RRGGBB`) have no purchasable equivalent and must be rejected or resolved before BOM generation. (LDraw convention; not verified in a source during this research.)

### Gaps
- Whether the live `/lego/colors/` response still includes a `Peeron` block, and its exact JSON, was not confirmed (no API key); the only evidence is the 2025 third-party connector schema.
- BrickLink's official colour guide (`catalogColors.asp`) could not be read, so BrickLink IDs in the table rest on Rebrickable's mapping alone.

## 3. Part-number mapping pitfalls (LDraw ↔ Rebrickable ↔ BrickLink ↔ LEGO design ID)

### Takeaway
Basic bricks and plates map 1:1 (3001, 3005, 3024, 87087 are identical in LDraw, Rebrickable and BrickLink), but mould-variant suffixes differ per system: LDraw and Rebrickable say `3062b`, `3070b`, `3040b`, BrickLink says `3062`, `3070`, `3040`; Rebrickable says `6141` where BrickLink says `4073`. Printed parts use entirely different schemes. `part_mappings.csv` resolves all of this offline, and its LDraw import mapping is unambiguous.

### Cited Findings
- Examples verified locally in `part_mappings.csv` (Rebrickable part → BrickLink / LDraw export ID / LEGO export ID) — [Rebrickable CDN, part_mappings.csv.gz](https://cdn.rebrickable.com/media/downloads/part_mappings.csv.gz)

| Rebrickable | Name (Rebrickable) | BrickLink | LDraw (export; other accepted) | LEGO design ID (export) |
|---|---|---|---|---|
| 3001 | Brick 2 x 4 | 3001 | 3001 | 72841 (also 3001, 15589, 54534) |
| 3001a | Brick 2 x 4 without Cross Supports | 3001old | 3001 (export only) | – |
| 3005 | Brick 1 x 1 | 3005 | 3005 (30071) | 3005 |
| 3023 | Plate 1 x 2 | 3023 | 3023b (28653) | 3023 |
| 3024 | Plate 1 x 1 | 3024 | 3024 | 3024 |
| 3062b | Brick Round 1 x 1 Open Stud | 3062 | 3062b (30068) | 3062 |
| 3062a | Brick Round 1 x 1 Solid Stud | 3062a | 3062a | – |
| 4070 | Brick Special 1 x 1 with Headlight | 4070 | 4070 (30069) | 4070 |
| 87087 | Brick Special 1 x 1 with Stud on 1 Side | 87087 | 87087 | 87087 |
| 6141 | Plate Round 1 x 1 with Solid Stud | 4073 | 6141 (4073) | 30057 |
| 3040b | Brick Sloped 45° 2 x 1 with Bottom Pin | 3040 | 3040b | 3040 |
| 3040a | (older mould) | 3040old | 3040a | – |
| 3070b / 3069b / 3068b | Tile 1x1 / 1x2 / 2x2 with Groove | 3070 / 3069 / 3068 | 3070b / 3069b / 3068b | 3070 / 3069 / 3068 |
| 3794a | Jumper without Groove | 3794a | 3794a | 3794 |
| 3794b | Jumper with Groove | 3794b | 3794b | 3794 |
| 15573 | Jumper with Groove and Inside Stud Holder | 15573 | 15573 | 15573 |
| 2412b | Tile Special 1 x 2 Grille with Bottom Groove | 2412b | 2412b | 15561 |
| 3665 / 3660 | Inverted slopes | 3665 / 3660 | 3665b (3665a) / 3660b (3660c) | 3665 / 3660 |
| 60897 | Clip plate (current mould) | 4085d | 60897 | 93793 |
| 3626cpr3662 | Printed minifig head | 3626pb3113 | (none) | 1341 |
| 3068bpr0001 | Printed tile | 3068pb0311 | 3068bpc0 | 88044 |
| 973c26h01pr0391 | Printed torso assembly | 973pb0391c01 | 76382pa3 | 73403 |

- `4070` and `87087` are two distinct parts in every system (headlight brick vs. brick with one side stud); Rebrickable records no relationship between them (no row in `part_relationships.csv`), so the brief's "4070 → 87087" is not a mould succession — [Rebrickable CDN, part_relationships.csv.gz](https://cdn.rebrickable.com/media/downloads/part_relationships.csv.gz)
- Mould relations recorded by Rebrickable include `M,3001a,3001`, `M,3794b,3794a`, `M,15573,3794b`, `M,2412b,2412a`, `M,3040b,3040a`; alternates include `A,3062b,3062a` — [Rebrickable CDN, part_relationships.csv.gz](https://cdn.rebrickable.com/media/downloads/part_relationships.csv.gz)
- Rebrickable has no part numbered `3794`, `3040`, `3070` or `4073`; an LDraw or BrickLink ID used directly as a Rebrickable `part_num` fails for these — [Rebrickable CDN, parts.csv.gz](https://cdn.rebrickable.com/media/downloads/parts.csv.gz)
- The official LDraw library has separate files for many variants; `3040.dat`, `3040a.dat`, `3040b.dat`, `3794.dat`, `3794a.dat`, `3794b.dat`, `15573.dat`, `4073.dat`, `6141.dat`, `3062a.dat`, `3062b.dat`, `3070.dat`, `3070b.dat` all exist (HTTP 200) — [LDraw official library, parts/3794.dat](https://library.ldraw.org/library/official/parts/3794.dat)
- Coverage: of 65,058 Rebrickable parts, 61,730 have a BrickLink mapping, 58,787 BrickOwl, 42,900 LEGO, and only 14,248 LDraw — [Rebrickable CDN, part_mappings.csv.gz](https://cdn.rebrickable.com/media/downloads/part_mappings.csv.gz)
- Among ~13,338 Rebrickable parts that are not prints/patterns/stickers, 6,733 have an LDraw mapping — [Rebrickable CDN, part_mappings.csv.gz](https://cdn.rebrickable.com/media/downloads/part_mappings.csv.gz)
- BrickLink export IDs differ from the Rebrickable number for 51,532 mapping rows (mostly printed parts, `pr` vs `pb` numbering); LDraw export IDs differ for 8,735 rows — [Rebrickable CDN, part_mappings.csv.gz](https://cdn.rebrickable.com/media/downloads/part_mappings.csv.gz)
- No LDraw ID flagged `is_import_id` maps to more than one Rebrickable part, so LDraw → Rebrickable is a function wherever a mapping exists — [Rebrickable CDN, part_mappings.csv.gz](https://cdn.rebrickable.com/media/downloads/part_mappings.csv.gz)
- The reverse direction is many-to-one for other systems: 628 BrickLink IDs, 1,020 BrickOwl IDs and 1,027 LEGO IDs each map to more than one Rebrickable part — [Rebrickable CDN, part_mappings.csv.gz](https://cdn.rebrickable.com/media/downloads/part_mappings.csv.gz)
- One Rebrickable part usually has several LEGO design IDs (2412b: 2412, 30244, 51815, 71957, 35248, 78812, 72582, with 15561 as the export ID); Rebrickable flags one as export — [Rebrickable CDN, part_mappings.csv.gz](https://cdn.rebrickable.com/media/downloads/part_mappings.csv.gz)
- LDraw's part-number specification says: "If the part number (Design ID) used by LEGO is known, then that number should be used." — [LDraw Official Library Part Number Specification](https://ldraw.org/part-number-spec.html)
- rb.db adds derived tables: `part_rels_resolved` (A/M relations resolved so "it is enough to perform single lookup") and `part_rels_extra` ("extra relationships, not available on Rebrickable and maintained within rb.db") — [rb.db documentation](https://rbdb.ojuuji.com/)
- In `part_rels_resolved`, `3794a` and `3794b` resolve to `15573`, `2412a` to `2412b`, `4085c` to `60897`, but `3001a` resolves to `3556` — [rb.db latest release](https://github.com/ojuuji/rb.db/releases/download/latest/rb.db.xz)
- BrickStore added "item ID mapping so the 3D view works for parts whose LDraw and BrickLink IDs differ" in version 2023.2.1, and fixed "LDraw/Studio imports merging lots regardless of color when item IDs were unknown" in 2024.2.1 — [BrickStore CHANGELOG](https://github.com/rgriebl/brickstore/blob/main/CHANGELOG.md)
- BrickLink's own API manual uses `3001old` as its example part number, confirming the `old` suffix convention for superseded moulds — [BrickLink API Manual (static copy)](https://static.bricklink.com/alpha/default/api_wiki.html)

### Inferences
- Recommended resolution order for a BOM tool: (1) LDraw file name without `.dat` → `part_mappings` where `ext_system = LD` and `is_import_id`; (2) if absent, try the same string as a Rebrickable `part_num`; (3) if still absent, flag as unresolved rather than guessing. Then Rebrickable → BrickLink / LEGO via `is_export_id` rows.
- A designer agent should prefer current-mould LDraw IDs (`3794b`/`15573`, `3062b`, `3070b`, `3040b`, `2412b`, `60897`) because old-mould IDs map to BrickLink items (`3001old`, `3040old`, `3794a`) that are scarce and expensive, even though buyers would accept the modern mould.
- For purchase purposes, mould variants should be collapsed with Rebrickable `M` relations, but automatic collapsing needs a whitelist: the rb.db result `3001a → 3556` shows that blind "final successor" resolution can land on an unexpected part number.
- Only ~14k of 65k Rebrickable parts have LDraw geometry mapped, but the reverse matters more: an LDraw model can only contain parts that exist in LDraw, and for those the mapping is unambiguous when present. Unofficial LDraw parts and sub-part/shortcut files (e.g. assemblies like `76382pa3`) are the residual risk.

### Gaps
- I did not measure what fraction of the official LDraw library (file list) has a Rebrickable mapping; only the Rebrickable-side coverage was measured.
- BrickLink's own "alternate item number" and catalogue change-log data could not be read (site blocked), so BrickLink-side mould merging rules (e.g. which variants BrickLink has merged into one catalogue entry) are not documented here.
- No authoritative statement was found on how LEGO design IDs for old vs. new moulds map to Pick a Brick stock.

## 4. BrickLink: catalogue download, Store API, terms, access for buyers, post-acquisition changes

### Takeaway
BrickLink's API is an OAuth 1.0 "Store API" at `https://api.bricklink.com/api/store/v1`, tied to a BrickLink account and registered IP addresses, and referenced in the terms only under Seller obligations; BrickLink's Terms of Service (last updated 18 Sep 2025) forbid robots/scraping and redistribution of site data. BrickLink was offline from about 5 November 2026 after "unusual activity", and its primary pages were unreachable to me, so several API details remain unverified.

### Cited Findings
- Getting credentials: "Login with your BrickLink account to get your consumer key and consumer secret." then "Register static IP addresses of your endpoint client, then access tokens and token secrets will be issued for each of your IP addresses. You can access the BrickLink resources only from the registered location." The access token "has no expiration date" — [BrickLink API Manual (static copy)](https://static.bricklink.com/alpha/default/api_wiki.html)
- Base URL `https://api.bricklink.com/api/store/v1`; OAuth 1.0 parameters `oauth_version`, `oauth_consumer_key`, `oauth_token`, `oauth_timestamp`, `oauth_nonce`, `oauth_signature_method` (must be HMAC-SHA1), `oauth_signature` — [BrickLink API Manual (static copy)](https://static.bricklink.com/alpha/default/api_wiki.html)
- Catalogue methods documented in that manual: `GET /items/{type}/{no}` (item), `GET /items/{type}/{no}/supersets`, `GET /items/{type}/{no}/subsets`, `GET /items/{type}/{no}/price` (price guide; parameters include `color_id`, `guide_type=sold|stock`, `new_or_used`, `country_code`, `region`, `currency_code`; "returned price does not include VAT"), `GET /colors`, `GET /colors/{color_id}`, `GET /categories`, `GET /categories/{category_id}` — [BrickLink API Manual (static copy)](https://static.bricklink.com/alpha/default/api_wiki.html)
- Store methods in the same manual: `/orders…`, `/inventories…` (GET/POST/PUT/DELETE), `/feedback…`, `/notifications` — all seller-store operations; there is no cart, checkout or wanted-list endpoint — [BrickLink API Manual (static copy)](https://static.bricklink.com/alpha/default/api_wiki.html)
- A third-party wrapper says credentials come from `https://www.bricklink.com/v2/api/register_consumer.page` and that you "can use 0.0.0.0 to match any address" when registering the IP — [ryansh100/bricklink-api](https://github.com/ryansh100/bricklink-api)
- Terms of Service ("Last updated: Sep 18, 2025", agreement with "LEGO BrickLink, Inc., a Delaware, USA corporation"), Section 17 "Web Robots & Spiders": "You may not use any robot, spider, other automatic device, or manual process to monitor or copy our web pages" without prior written permission; "If you are using any of the above to harvest information from the Site, you must cease this activity immediately." — [BrickLink Terms of Service](https://v2.bricklink.com/terms-of-service)
- Section 15: users agree "not to distribute, disclose, upload, or transfer to any third party any content or data you receive from" the Site, including "the inventory data files in the form of XML, CSV, or Tab-Delimited format," except "when this is required for the operation of your BrickLink store." — [BrickLink Terms of Service](https://v2.bricklink.com/terms-of-service)
- Section 27 reserves "all rights to the content, including the right to exploit the content for the purposes of text and data mining" — [BrickLink Terms of Service](https://v2.bricklink.com/terms-of-service)
- The API Terms of Use are referenced in Section 4.1 "Seller Obligations": sellers must agree to the Seller Terms "(including the API Terms of Use, if applicable)" — [BrickLink Terms of Service](https://v2.bricklink.com/terms-of-service)
- LEGO-era rule changes started with the December 2019 terms update after the acquisition (LEGO-brand-only listings, no modified/custom-printed parts, IP-infringing Studio Gallery designs set to "Display Only") — [The Brick Fan, 19 Dec 2019](https://www.thebrickfan.com/?p=35763)
- November 2023: BrickLink closed after "credential stuffing attacks" — [Malwarebytes, Nov 2026](https://www.malwarebytes.com/blog/news/2026/11/legos-bricklink-taken-offline-after-unusual-activity-what-users-should-know)
- April 2024: BrickLink began blocking price-guide requests that did not send an API key ("BrickLink started blocking these requests on April 4th"); BrickStore had moved its price guide to "BrickLink's AffiliateV1 API, downloading in batches of 500 and requiring a private API key" in February 2023 — [BrickStore CHANGELOG](https://github.com/rgriebl/brickstore/blob/main/CHANGELOG.md)
- September-November 2025: BrickLink replaced username/password logins for third-party tools with "an access token valid for 30 days"; BrickStore 2025.9.1 and 2025.11.1 had to adapt, and order downloads and database updates "broke due to a login loop" in between — [BrickStore CHANGELOG](https://github.com/rgriebl/brickstore/blob/main/CHANGELOG.md)
- November 2026: BrickLink "reportedly went offline around November 5"; LEGO said "We took BrickLink offline after identifying unusual activity on the platform."; as of 12 Nov 2026 it was still offline with no return date, and the article says the evidence "does not yet justify calling it a confirmed data breach" — [Malwarebytes, Nov 2026](https://www.malwarebytes.com/blog/news/2026/11/legos-bricklink-taken-offline-after-unusual-activity-what-users-should-know)
- BrickLink's wanted-list upload accepts pasted BrickLink XML (an `<INVENTORY>` root with `<ITEM>` entries), which is the practical buyer-side integration path — [BrickLink help page 207 (via search summary; page not directly readable)](https://www.bricklink.com/help.asp?helpID=207)

### Inferences
- For a buyer-side tool, the BrickLink API is not a dependable building block in late 2026: it is framed as a seller/store API, tied to registered IPs, has no cart or wanted-list endpoints, and the platform has had three access-model disruptions in three years (2023 lockdown, 2024 price-guide key enforcement, 2025 token login) plus the November 2026 outage.
- The robust BrickLink integration is file-based: generate BrickLink Wanted List XML (BrickLink item numbers + BrickLink colour IDs from Rebrickable's mapping tables) and let the human upload it; this needs no API key and does not touch the scraping prohibition.
- Section 15 of the ToS means a tool should not redistribute BrickLink catalogue or price data; using Rebrickable's mapping tables (which contain BrickLink IDs as cross-references) is a different data source with its own terms.

### Gaps
- Could not read `https://www.bricklink.com/v3/api.page` or `https://www.bricklink.com/v3/terms_of_use_api.page` (HTTP 405). The following are my unverified recollection and need checking: endpoints `GET /items/{type}/{no}/colors` (known colours), `GET /item_mapping/{type}/{no}` (item → LEGO element IDs) and `GET /item_mapping/{element_id}`; a default limit of 5,000 API calls per day (only an anecdotal forum mention was found); API Terms clauses restricting caching and display of price-guide data.
- Whether a buyer account with no store can register an API consumer in 2026: no official statement found. One forum post describes the API as "typically a feature reserved for sellers" and another developer wrote that they "registered as a seller" to get keys; both are anecdotal.
- Whether `catalogDownload.asp` requires login and which files it offers (colours, item codes "Part and Color Codes", categories; tab-delimited or XML) could not be verified; a forum thread only confirms the page exists and yields a list of all parts.
- Status of BrickLink after 12 Nov 2026 (whether it is back online on 8 Dec 2026, and whether API keys were reset) was not established; a search summary mentions a statement that "some of the information associated with your account was accessed and disclosed by an unauthorised party" and "a week of downtime", but I could not open that source (Brick Fanatics returned 403).
- No source found on a ransom demand or on API-policy changes directly caused by the 2023 incident.

## 5. BrickOwl API

### Takeaway
BrickOwl has the most buyer-friendly documented API: key-based, with ID lookup across LDraw/BrickLink/Rebrickable/design IDs, per-country availability, a basket price estimate, and full wishlist management. Detailed catalogue data needs partner approval, and marketplaces may not use the API.

### Cited Findings
- Base URL `https://api.brickowl.com`, paths under `/v1/`; authentication "Send the key in an `Authorization` header with every request, for example `Authorization: Bearer KEY`" (the legacy `key` parameter still works); keys are managed at `https://www.brickowl.com/user/api_keys` and each key has per-method permissions — [BrickOwl API docs](https://www.brickowl.com/api_docs)
- Rate limits: "The API is rated limited to 600 requests per minute for most requests", "All resources also have a separate daily quota"; batch endpoint limited to 100 requests per minute — [BrickOwl API docs](https://www.brickowl.com/api_docs)
- `GET /v1/catalog/id_lookup` (params `id`, `type`, optional `id_type`; 10,000/day). `id_type` values: `item_no`, `design_id`, `bl_item_no`, `rebrickable_id`, `set_number`, `ean`, `upc`, `ldraw`. `type` values: Part, Set, Minifigure, Gear, Sticker, Minibuild, Instructions, Packaging — [BrickOwl API docs](https://www.brickowl.com/api_docs)
- `GET /v1/catalog/id_list` (`type`, `id_type`; 100/day) returns the whole mapping for one ID type — [BrickOwl API docs](https://www.brickowl.com/api_docs)
- `GET /v1/catalog/availability` (`boid`, `country`, optional `quantity`, `condition`, `store_country`, `limit`; 2,000/day) returns lots for sale; `GET /v1/catalog/availability_basic` (`boid` or `minifigure_id` or `item_no`, `country`; 1,000/day) — [BrickOwl API docs](https://www.brickowl.com/api_docs)
- `POST /v1/catalog/cart_basic` (`items`, `condition`, `country`; 100/day) creates a cart and returns a total price in the destination country's currency — [BrickOwl API docs](https://www.brickowl.com/api_docs)
- `GET /v1/catalog/price_history` (`boid`; 8,000/day), `GET /v1/catalog/color_list` (500/day), `GET /v1/catalog/list` (100/day), `GET /v1/catalog/inventory` (`boid`; 1,000/day) — [BrickOwl API docs](https://www.brickowl.com/api_docs)
- Approval: `GET /v1/catalog/lookup` (5,000/day) and `GET /v1/catalog/bulk` (20/day) are marked "Catalog Approval required"; "detailed catalog information is restricted to existing partners"; in `catalog/list`, "Item name is only included for accounts with catalog permission." — [BrickOwl API docs](https://www.brickowl.com/api_docs)
- Wishlist endpoints: `GET /v1/wishlist/lists`, `GET /v1/wishlist/lots`, `POST /v1/wishlist/create_list` (`name`; 500/day), `POST /v1/wishlist/create_lot` (`wishlist_id`, `boid`, optional `color_id`; 50,000/day), `POST /v1/wishlist/update` (`minimum_quantity`, `maximum_price`, `note`, `minimum_condition`), `delete_lot`, `update_list`, `delete_list` — [BrickOwl API docs](https://www.brickowl.com/api_docs)
- Order endpoints (`/v1/order/list`, `/view`, `/items`, `/tracking`, `/note`, `/feedback`, `/set_status`) and store inventory endpoints exist; there is no endpoint that places an order or checks out a cart — [BrickOwl API docs](https://www.brickowl.com/api_docs)
- Usage terms summarised on the docs page: API use must follow the API section of the terms; marketplaces (and services that provide one) may not use the API; displayed catalogue and pricing data must link back to Brick Owl; every request needs a unique User-Agent; images carry no licence; personal data must be handled under GDPR — [BrickOwl API docs](https://www.brickowl.com/api_docs)

### Inferences
- A complete automated path exists on BrickOwl without scraping: LDraw ID → BOID via `id_lookup` (`id_type=ldraw`), BrickOwl colour via Rebrickable `color_mappings` (BO) or `color_list`, then `wishlist/create_list` + `create_lot`, and `availability` / `cart_basic` for a price estimate. The human still performs checkout.
- The 2,000/day `availability` quota is enough for one or two typical MOC BOMs per day (hundreds of distinct lots), not for market-wide price mining.

### Gaps
- Response schemas for `availability`, `cart_basic` and `color_list` are not documented on the page; whether `color_list` also returns BrickLink colour IDs was not confirmed.
- How BOIDs encode colour (BOID suffix vs. separate `color_id`) was not verified.
- Whether wishlist permission is granted to any account by default or needs a request was not stated explicitly.
- The full BrickOwl Terms (`brickowl.com/terms`) API section was not read.

## 6. LEGO official: Pick a Brick, element IDs, unofficial endpoints

### Takeaway
LEGO offers no public developer API for its catalogue, prices or Pick a Brick stock; the only sanctioned machine interface is the Pick a Brick "upload list" (CSV, JSON or LXFML, up to 200 pieces). Unofficial libraries that call LEGO's internal web API exist but are undocumented and fragile.

### Cited Findings
- "Lego does not offer a public developer API for its catalogue or its shop prices." (a commercial price-comparison site's guide, updated 3 Nov 2026) — [Brickfact LEGO API guide](https://brickfact.com/blog/guidebooks/lego-api)
- The Pick a Brick page offers file uploads in CSV, JSON or LXFML format, up to 200 pieces and 5 MB, and reports "Unavailable Pieces" after upload — [LEGO Pick a Brick (en-us)](https://www.lego.com/en-us/pick-and-build/pick-a-brick)
- Filters on the page: piece type (LEGO, TECHNIC, DUPLO), category, colour, availability (Available Now / Out of Stock), sort order; 20, 50 or 100 pieces per page; each tile shows an element number (e.g. "Element 6596024"), a name, an "ID" value and a price — [LEGO Pick a Brick (en-us)](https://www.lego.com/en-us/pick-and-build/pick-a-brick)
- US fee text on the page (Dec 2026): "A $7 service fee applies to Bricks and Pieces orders under $14. This will be calculated at checkout." and "FREE Shipping with orders over $35!" — [LEGO Pick a Brick (en-us)](https://www.lego.com/en-us/pick-and-build/pick-a-brick)
- Bestseller vs Standard, from a search summary of LEGO help pages (not opened directly, undated): the two categories ship as separate orders, each with its own service fee; Bestseller within about 5 business days; Standard quoted as 11-15 business days and sometimes far longer, shipping from Denmark — [LEGO help: All about Pick a Brick](https://lego.com/en-us/service/help/all-about-pick-a-brick-kA009000001KdYFCA0)
- Pick a Brick prices are country-specific and move: in February 2026 "Australia has had the price of more than 17,000 elements increased and 161 reduced" (as summarised by search; article not opened) — [New Elementary, Feb 2026](https://www.newelementary.com/2026/02/lego-pick-brick-new-elements-for.html)
- LegoSharp is "an unofficial C# library for interacting with Lego's web APIs" (MIT) exposing `graphClient.pickABrick` and `graphClient.productSearch` — [rolledback/LegoSharp](https://github.com/rolledback/LegoSharp)
- The npm package `brick-harvester` scrapes lego.com's Pick a Brick HTML, and its author warns that it breaks whenever lego.com changes anything (per search summary) — [brick-harvester on npm](https://www.npmjs.com/package/brick-harvester)
- Rebrickable's `elements.csv` provides `element_id, part_num, color_id, design_id` for 114,860 elements, i.e. the element IDs LEGO's shop uses — [Rebrickable CDN, elements.csv.gz](https://cdn.rebrickable.com/media/downloads/elements.csv.gz)

### Inferences
- The safe LEGO path is: BOM → element IDs via `elements.csv` → a Pick a Brick upload file → human reviews the "Unavailable Pieces" report and checks out. Lists above 200 lots must be split.
- Because Bestseller and Standard are separate orders with separate fee thresholds, a cost optimiser needs each element's category, which is only visible on lego.com; without an API this is the main piece of information that cannot be obtained cleanly.
- The current US page text speaks of one "Bricks and Pieces" service fee and did not show the Bestseller/Standard wording in the portion I could read, so the two-tier model may have been renamed or changed; treat the Bestseller/Standard description as needing re-verification.

### Gaps
- The unofficial GraphQL endpoint: I found no readable source naming the URL, operation names or fields. My unverified recollection is `https://www.lego.com/api/graphql/PickABrickQuery` with a persisted query returning element ID, design ID, price, `maxOrderQuantity` and a delivery channel (`pab` = Bestseller, `bap` = Standard). None of this was confirmed.
- LEGO.com terms of use regarding automated access, and observed blocking (bot protection, rate limiting), were not read from a primary source.
- The exact column format of the Pick a Brick CSV/JSON upload (believed to be element ID + quantity) was not verified.
- Per-element maximum order quantity and current Standard delivery times in Europe (the user appears French-speaking) were not verified.

## 7. How to decide whether a part exists in a colour and is currently available

### Takeaway
"Exists in this colour" can be answered offline from Rebrickable (`inventory_parts` joined to `sets.year`, or `elements.csv`); "currently produced" can only be approximated by "appeared in a set in the last 1-2 years"; "in stock right now" requires a marketplace (BrickOwl availability API, BrickLink, or LEGO Pick a Brick) and cannot be known from static data.

### Cited Findings
- `inventory_parts.csv` (part, colour, quantity, spare flag per inventory) joined via `inventories.csv` to `sets.csv` (which has a year) gives, for each part-colour pair, the number of sets and the first/last year; the rb.db view `part_color_stats` does exactly this (`num_sets`, `min_year`, `max_year`, `num_parts`) — [rb.db documentation](https://rbdb.ojuuji.com/)
- Example values from that view (Dec 2026 data): 3001 Black — 1,121 sets, 1980-2026; 3001 Medium Azure — 105 sets, 2012-2026; 3001 Olive Green — 3 sets, 2013 only; 4070 Medium Azure — 1 set, 2026; 87087 Olive Green — 12 sets, 2023-2026 — [rb.db latest release](https://github.com/ojuuji/rb.db/releases/download/latest/rb.db.xz)
- `colors.csv` carries per-colour first/last years (`y1`, `y2`): Light Gray 1954-2007 and Dark Gray 1978-2006 are retired, Light Bluish Gray 2002-2026 and Medium Azure 2012-2026 are current; the data already contains 2027 sets — [Rebrickable CDN, colors.csv.gz](https://cdn.rebrickable.com/media/downloads/colors.csv.gz)
- The API equivalent `/lego/parts/{part_num}/colors/` "only return[s] colors within sets" — [Rebrickable API v3 docs](https://rebrickable.com/api/v3/docs/)
- `elements.csv` proves an official element ID exists for a part-colour pair (e.g. 300126 = 3001 Black, 4558954 = 87087 Black) but has no availability or date column — [Rebrickable CDN, elements.csv.gz](https://cdn.rebrickable.com/media/downloads/elements.csv.gz)
- The API documents that it includes "disabled Elements in responses" (2017-09-26), so an element ID's presence does not mean it is current — [Rebrickable API v3 docs](https://rebrickable.com/api/v3/docs/)
- Live stock and price by destination country: BrickOwl `GET /v1/catalog/availability` (`boid`, `country`, `quantity`) — [BrickOwl API docs](https://www.brickowl.com/api_docs)
- Market prices: BrickLink `GET /items/{type}/{no}/price` with `color_id`, `guide_type` (sold or stock), `new_or_used`, `country_code`/`region` — [BrickLink API Manual (static copy)](https://static.bricklink.com/alpha/default/api_wiki.html)
- LEGO Pick a Brick has an availability filter (Available Now / Out of Stock) and an "Unavailable Pieces" report after list upload — [LEGO Pick a Brick (en-us)](https://www.lego.com/en-us/pick-and-build/pick-a-brick)

### Inferences
- A practical three-level check for a design agent: (a) hard constraint — the part-colour pair must exist in `inventory_parts` (otherwise it was never produced in that colour); (b) soft score — `max_year` within the last 2 years and `num_sets` high means cheap and easy to buy, `num_sets` under ~5 or `max_year` older than ~5 years means rare/expensive; (c) optional live check via BrickOwl availability before finalising.
- Set appearance under-reports availability for parts sold only through Pick a Brick or older stock still plentiful on the secondary market, and over-reports for parts that appeared once in an expensive set; `num_sets` and `num_parts` should be used together.

### Gaps
- No source defines an authoritative "currently in production" flag; LEGO does not publish one.
- BrickLink "known colours" semantics (BrickLink help says catalogue detail pages use real-time data while other pages are cached daily, per a search summary of help page 145) could not be read directly.

## 8. Open, offline datasets and mapping projects

### Takeaway
The strongest ready-made offline bundle is rb.db, a daily-rebuilt SQLite file (27 MB compressed) containing all Rebrickable tables including the new part/colour/set mappings, MIT-licensed tooling. A GPL Python package (`rebrickable` on PyPI) already implements an LDraw-BOM → Rebrickable translation with BrickLink XML export. BrickStore's database covers the BrickLink catalogue but its data is BrickLink-owned.

### Cited Findings
- rb.db is "a SQLite database built from Rebrickable Downloads", rebuilt automatically "once a day, but only if there have been changes"; permanent URL `https://github.com/ojuuji/rb.db/releases/download/latest/rb.db.xz` (26.7 MB; also `.gz` and `.zip` at 50.5 MB); schema version 9; STRICT tables with foreign keys — [rb.db documentation](https://rbdb.ojuuji.com/)
- rb.db tables: `colors`, `themes`, `part_categories`, `parts`, `part_relationships`, `elements`, `minifigs`, `sets`, `inventories`, `inventory_minifigs`, `inventory_parts`, `inventory_sets`, `color_mappings`, `part_mappings`, `set_mappings`, `set_nums`; custom tables `color_properties`, `similar_colors`, `part_rels_resolved`, `part_rels_extra`; views `part_color_stats`, `part_stats`, `color_stats` — [rb.db documentation](https://rbdb.ojuuji.com/)
- The rb.db repository is under the MIT licence (this covers the tooling; the data remain Rebrickable's) — [ojuuji/rb.db](https://github.com/ojuuji/rb.db)
- I downloaded and opened the release on 2026-12-08: 225 MB uncompressed, `data_timestamp` 1796677347 (about 7 Dec 2026), 183,649 part-mapping rows and 846 colour-mapping rows — [rb.db latest release](https://github.com/ojuuji/rb.db/releases/download/latest/rb.db.xz)
- `rebrickable` 1.1.0 on PyPI (released 3 Aug 2026, author Harold Martin, GPL-3.0-or-later, Python ≥ 3.12): "One explicit refresh downloads and validates the 12 daily catalog datasets"; wraps API v3 (63 operations); supports "BrickLink XML, Rebrickable CSV, and JSON"; and can "Translate an LDraw model or BOM into Rebrickable parts and colors, with resolved/ambiguous/unresolved status per row" via the optional extra `rebrickable[ldraw]` (pyldraw3) — [rebrickable on PyPI](https://pypi.org/project/rebrickable/)
- BrickStore's database is regenerated by a GitHub Actions workflow and "automatically released on GitHub"; it is built from BrickLink catalogue data, Rebrickable colour mappings and LDraw.org colour definitions; ownership statement: BrickLink data is "owned by BrickLink (all catalog data)" — [rgriebl/brickstore-database](https://github.com/rgriebl/brickstore-database)
- Since BrickStore 2024.5.1 "the database is regenerated and served through GitHub's infrastructure" — [BrickStore CHANGELOG](https://github.com/rgriebl/brickstore/blob/main/CHANGELOG.md)
- LDD's `ldraw.xml` mapping file has attribute names that "encode explicitly which is the lego number and which is the ldraw number" (LDraw forum, 2019, per search summary) — [LDraw forum: LEGO 2 LDraw 2 BL](https://forums.ldraw.org/post-31505.html)
- A 2024 LDraw forum thread asked whether an LDraw ↔ BrickLink/Studio/Rebrickable mapping exists as CSV; the search summary shows no settled answer at the time — [LDraw forum: Download the LDraw partlist as .csv or .xml](https://forums.ldraw.org/post-52944.html)
- `timonf/bricklib` converts LEGO Digital Designer files to BrickLink XML — [bricklib listing](https://awesome.ecosyste.ms/projects/github.com%2Ftimonf%2Fbricklib)
- A Rebrickable Python API wrapper is recommended by Rebrickable itself: `https://github.com/xxao/rebrick` — [Rebrickable API v3 docs](https://rebrickable.com/api/v3/docs/)

### Inferences
- For the POC, the lowest-effort dependable stack is: rb.db (or the raw CSVs) as the single offline catalogue, with LDraw as the modelling vocabulary. It answers part mapping, colour mapping, part-colour existence, element IDs and recency without any key, login or scraping.
- The PyPI `rebrickable` package overlaps heavily with the planned tool (LDraw BOM → Rebrickable with resolved/ambiguous/unresolved status, BrickLink XML export). Its GPL-3.0 licence matters if the project wants a permissive licence; it is worth evaluating before writing a mapper from scratch.

### Gaps
- Kaggle "LEGO Database" (a Rebrickable snapshot): not checked; no evidence gathered on its freshness. Given daily official dumps, a Kaggle copy offers no advantage.
- Studio's `StudioPartDefinition2.txt` / `StudioColorDefinition.txt` (shipped inside BrickLink Studio, mapping Studio/LDraw IDs to BrickLink items and colours): no readable source found; existence and licence unverified, and redistributing it would fall under BrickLink's terms.
- BrickStock (older fork of BrickStore): not researched.
- No stand-alone, maintained GitHub "ldraw-bricklink mapping" repository was found in searches; Rebrickable's `part_mappings` appears to be the de facto open mapping.
- The exact list of the "12 daily catalog datasets" used by the PyPI package, and whether it uses the new mapping CSVs, is not stated on its page.

## 9. BrickStore (open-source desktop app): formats, LDraw import, BrickLink XML export

### Takeaway
BrickStore (GPL-3, latest release 2026.9.1 on 2026-09-12) imports LDraw and Studio models and exports BrickLink XML, making it a ready-made human-in-the-loop bridge from an LDraw file to a BrickLink wanted list or store upload; it depends on a BrickLink login token for price guides and orders.

### Cited Findings
- BrickStore is "An offline BrickLink inventory management tool", multi-platform (Windows, macOS, Linux, iOS, Android), licensed GPL version 3, © 2004-2026 Robert Griebl; "All data from www.bricklink.com is owned by BrickLink"; the LEGO Group "does not sponsor, authorize or endorse this software" — [rgriebl/brickstore](https://github.com/rgriebl/brickstore)
- Latest release 2026.9.1 dated 2026-09-12 — [BrickStore CHANGELOG](https://github.com/rgriebl/brickstore/blob/main/CHANGELOG.md)
- LDraw/Studio import history: 2021.3.1 "The LDraw model importer also accepts BrickLink Studio models"; 2022.3.1 BrickStore "automatically downloads and updates its own LDraw parts library"; 2022.11.1 fixed LDraw/Studio imports skipping sub-models; 2023.11.1 new unencrypted Studio files open like older encrypted ones — [BrickStore CHANGELOG](https://github.com/rgriebl/brickstore/blob/main/CHANGELOG.md)
- Website feature list: creates "XML files for BrickLink Mass-Upload and Mass-Update", prices items from "the latest price guide information", fixes "files containing obsolete item IDs using the BrickLink catalog change-log", and computes differences between two documents (e.g. whether a set can be built from current inventory) — [brickstore.dev](https://www.brickstore.dev/)
- Users report the route: import the LDraw model, then Export → "BrickLink Wanted List XML to Clipboard", and paste into BrickLink's wanted-list upload ("Upload BrickLink XML format" tab); the file export produces the inventory format while the clipboard export can produce the wanted-list format (forum reports via search summary) — [LDraw forum thread 6260](https://forums.ldraw.org/thread-6260.html)
- A user-reported limitation: LDraw-to-XML conversion fails for some parts such as flexed chains and 1x4 hinge plates (forum report via search summary) — [Eurobricks: LDraw to BrickLink wanted list](https://www.eurobricks.com/forum/forums/topic/104957-ldraw-to-bricklink-wanted-list)
- The repository contains a `BrickStoreXML.rnc` file (a RELAX NG compact schema), indicating the native document format is XML-based — [rgriebl/brickstore](https://github.com/rgriebl/brickstore)
- The project keeps LDraw support in a companion repository `brickstore-ldraw` and the catalogue in `brickstore-database` — [rgriebl/brickstore](https://github.com/rgriebl/brickstore)
- Operational fragility in 2025-2026: login moved to a 30-day BrickLink access token (2025.9.1), further adaptation in 2025.11.1, and 2026.3.1 "Added a quick way to update the token when BrickLink interactions fail" — [BrickStore CHANGELOG](https://github.com/rgriebl/brickstore/blob/main/CHANGELOG.md)

### Inferences
- BrickStore is useful as a validation oracle for the POC: importing the agent's `.ldr` into BrickStore shows which parts/colours fail to resolve against the real BrickLink catalogue, independently of the Rebrickable-based mapping.
- Writing `.bsx` directly is unnecessary; emitting standard BrickLink XML (`<INVENTORY><ITEM>` with `ITEMTYPE`, `ITEMID`, `COLOR`, `MINQTY`) is accepted by both BrickLink and BrickStore.

### Gaps
- The `.bsx` format itself was not read (the `.rnc` schema file was not opened); element names are unverified.
- Whether BrickStore has a command-line/headless mode usable by an agent was not established.
- The BrickLink Wanted List XML field list above is from my prior knowledge of BrickLink's help page 207, which I could not open; verify before implementing.

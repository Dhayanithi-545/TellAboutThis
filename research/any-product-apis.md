# Any-product data sources for TELL ABOUT THIS (research, 24 Dec 2026)

Goal: a user types OR photographs any product (TV, water tank, brick, borewell motor, Tesla, Dairy Milk...)
and always gets a price breakdown where every figure is labelled
**Verified data / Calculated estimate / Illustrative scenario / Unavailable** with a source.

How this was checked: the pages listed under "Sources opened" were fetched today. Where an official page
blocked this network (ai.google.dev returned 403/captcha, data.gov.in website 403), this says so and gives the
next-best source. Treat those rows as "re-check before launch".

---

## 0. Answer to "just pass the photo to Google Lens"

- **There is no official Google Lens API.** Google publishes no Lens endpoint for developers. Automating
  lens.google.com from our code is scraping, which Google's Terms of Service forbid. Don't do it from our code.
- **Legal-ish route used by many apps:** third-party SERP APIs (SerpApi, SearchApi.io, ScrapingDog) run the Lens
  query for you and return JSON. The scraping-terms risk then sits with that vendor, not with us, but it is
  still a grey area. These APIs also cost money after a small free allowance, and they can break when Google
  changes its pages (SerpApi's own release notes list a Lens "high response time and lower success rate" fix,
  Jul 2026).
- **Better primary route:** send the photo to a vision LLM (Gemini free tier, with Cloudflare Workers AI or Groq as
  backups). Ask for the product type, brand, model, visible text, materials and a search query. Then use web
  search and grounding to find facts. Use Lens-via-SerpApi only as an optional "exact match" boost for branded items.

---

## 1. Image to product identification

| Option | Returns | Free tier | Key | Card / billing | Browser or proxy | Terms notes | India | Reliability |
|---|---|---|---|---|---|---|---|---|
| Google Lens (official) | none: no public API | - | - | - | - | Scraping lens.google.com is against Google's ToS | - | - |
| SerpApi Google Lens | visual_matches (title, link, source, thumbnail), related_content, organic_results, ai_overview. Takes an image URL or an `image_id` from SerpApi's upload API. Has a `country` parameter. | 250 searches/month (50/hour). Only successful searches count | Yes | Free plan: card not stated on pricing page | Proxy (key is secret) | Vendor takes on scraping; `zero_trace` only on paid plans | Yes (country=in) | Good; seconds per call; occasional Lens outages |
| SearchApi.io Google Lens | Visual and exact matches, with shopping links | 100 free searches, no card | Yes | No | Proxy | Same grey area | Yes | Good |
| ScrapingDog Google Lens | Lens results | 100 credits free, no card; Lens = 10 credits, so 10 calls | Yes | No | Proxy | Same | Yes | OK |
| Google Cloud Vision (Web Detection, Labels) | web entities, best-guess label, matching pages, labels | 1,000 units/month per feature | Yes | **Billing account required** (setup docs say to enable billing) | Proxy | Standard GCP terms | Yes | Very reliable, under 1 s |
| **Gemini API (AI Studio key)** vision | Free-form or JSON description: category, brand, model, OCR text, materials | Free tier for Flash / Flash-Lite. Per-model RPM/RPD is shown only in AI Studio's rate-limit page (forum reports: about 10 RPM and 20 RPD on Flash-Lite in Oct 2026; older figures were higher) | Yes | **No card** for the free tier | Proxy | **Free-tier prompts may be used to improve Google products, and humans may review them.** Paid tier: not used. Don't send personal data. | Yes | Good; 1-4 s |
| Gemini + Grounding with Google Search | Answer plus source URLs | Google staff (15 Oct 2026, forum): grounding **is available on the free tier for 2.5 Flash-Lite**, using the normal model quota. For **Gemini 3.x**, grounding is reportedly **not** in the free tier: 5,000 free search queries/month on paid, then $14 per 1,000 | Yes | Free for 2.5 Flash-Lite. Gemini 3 grounding needs billing | Proxy | Must show Google's "Search suggestions" widget when using grounding (grounding terms) | Yes | Good. **Risk: one blog says Gemini 2.5 models were shut down on 16 Oct 2026. Check in AI Studio.** |
| Groq | Vision chat (`qwen/qwen3.8-27b`, GA, up to 3 images, base64 OK) | Developer-plan base limits are around 10 RPM / 100 RPD per model. The docs page shows no separate free numbers, so check the console | Yes | No card for free | Proxy | Standard | Yes | Very fast (under 1 s) |
| OpenRouter `:free` models | Vision on some free models | 20 RPM. 50 requests/day, or 1,000/day after a one-time purchase of 10 credits | Yes | No (card only to buy credits) | Proxy | Free providers may log prompts | Yes | Variable; free models come and go |
| Hugging Face Inference Providers | CLIP / zero-shot etc. | **Free users get no monthly credits** (PRO $2/month). hf-inference is now mostly CPU | Yes | Credits purchase needed | Proxy | - | Yes | Not useful free |
| **Cloudflare Workers AI** | Vision LLMs: llama-3.2-11b-vision, llama-4-scout, mistral-small-3.1, qwen3.8-27b, moondream (image-to-text) | **10,000 neurons/day free**. llama-3.2-11b-vision costs about 4.4k neurons per million input tokens and 61k per million output tokens, so a few hundred image calls/day | Account binding in the Worker (no key exposed) | No card on Workers Free | Runs inside a Worker | Standard CF terms | Yes (global edge) | Good; 1-3 s |
| Azure AI Vision (Image Analysis F0) | tags, caption, OCR, objects | 5,000 transactions/month, 20/min. "N/A in some regions" | Yes | Azure subscription; signup normally asks for a card | Proxy | - | Check region (Central India) | Very reliable |
| On-device: Transformers.js CLIP | Zero-shot label from a list we supply (e.g. 300 product categories) | Free, unlimited, runs in the browser (WASM, or WebGPU if available) | No | No | Browser | Model licence (CLIP: MIT) | Yes | About 90 MB download once. Coarse category only, no brand or model |
| Barcode: Open Food Facts / Open Products Facts / Open Beauty Facts | Name, brand, quantity, ingredients/materials, packaging, origin, Eco-Score (food) | 15 product reads/min/IP | No (send a custom User-Agent) | No | **Browser OK (CORS `*` confirmed)** | ODbL: attribute, share-alike on the database. Images CC BY-SA | Indian food coverage is partial | OK; can return 503 when busy |
| UPCitemdb | title, brand, images, offers | 100 requests/day (max 40 searches), 6/min, per IP | No on free trial | No | Either (per-IP, so call from the browser to spread the quota) | Check terms | Weak for Indian EANs (890...) | OK |
| Barcode Lookup / Go-UPC / EAN-Search | product data | Barcode Lookup: free test account (SMS verify), then $99/mo. Go-UPC: trial on request, then $74.95/mo. EAN-Search: €1 trial, then €9/mo | Yes | Paid | Proxy | Paid | Mixed | Good |

**Verdict:** photo goes to Gemini Flash-Lite (free). Fallbacks, in order: Workers AI llama-3.2-11b-vision, then Groq qwen3.8-27b,
then in-browser CLIP (category only). Barcodes found in the photo or typed go first to Open Food/Products Facts, then UPCitemdb.
SerpApi/SearchApi Lens is an optional paid booster.

---

## 2. Text to product facts (specs, materials, weight, maker, origin, typical price)

| Option | Returns | Free tier | Key | Card | Browser? | Terms | Notes |
|---|---|---|---|---|---|---|---|
| Wikidata SPARQL | Structured facts (manufacturer, mass, material, country) for well-known items (Tesla Model 3, Dairy Milk) | Free; 60 s query timeout; service "much less responsive" in 2026 | No | No | **Browser OK (CORS `*` confirmed)**; send a User-Agent | CC0 data | Good for famous products, empty for generic items like "iron pipe" |
| Gemini + Google Search grounding | Answer plus grounding source URLs | See area 1 (free only on some models) | Yes | No / maybe | Proxy | Show search suggestions | Best single call |
| Tavily | Search results plus extracted page text (built for LLMs) | **1,000 credits/month, no card** | Yes | No | Proxy | - | Recommended search layer |
| Serper.dev | Google SERP JSON: web, images, **shopping**, news | **2,500 free queries once, no card** | Yes | No | Proxy | Grey-area SERP scraping | Good backup, includes Shopping |
| Brave Search API | Independent web index | $5 credit/month (about 1,000 searches) | Yes | **Card required** | Proxy | **Storing results needs a custom plan**, which clashes with our cache | Skip |
| Exa | Neural search | Pricing page refused connection; not verified | Yes | ? | Proxy | - | Optional |
| Perplexity Sonar API | Grounded answers with citations | No free tier found; pay per use | Yes | Yes | Proxy | - | Skip for now |
| Groq / Workers AI LLM + Tavily | DIY grounding: search, then extract JSON | Free tiers above | Yes | No | Proxy | - | Fallback when Gemini quota is gone |

**Keeping facts honest (must do):**
1. The LLM must return strict JSON: `{field, value, unit, source_url, quote}` for every fact. Reject facts without a URL.
2. The server **re-fetches source_url** (or uses the page text Tavily already extracted), normalises numbers
   (handles "1,299", "₹1.3 lakh", "12 kg"), and checks that the value and quote appear on the page.
3. Label: found on the page = **Verified data** (cite the URL and fetch date). Derived by arithmetic from verified inputs
   = **Calculated estimate**. From the LLM or a category average without a page match = **Illustrative scenario**. Nothing found =
   **Unavailable** (shown, never hidden).
4. Prefer the manufacturer, BIS/BEE star-label, government and retailer pages. Store the domain with each fact.

---

## 3. Live prices in India

| Option | What | Free | Key | Card | Status / terms |
|---|---|---|---|---|---|
| SerpApi Google Shopping (gl=in) | Product offers with ₹ prices and merchants | Shares the 250/month SerpApi quota | Yes | Not stated | Grey area. Cache 24 h |
| Serper `/shopping` (gl=in) | Same idea | Shares the 2,500 one-time free queries | Yes | No | Grey area |
| SearchApi Google Shopping | Same | 100 free | Yes | No | Grey area |
| Amazon PA-API 5 to **Creators API** | Amazon.in prices | Needs an Associates account. Amazon's FAQ wording reported: **10 qualifying sales in 30 days** | Yes | No | PA-API 5 is deprecated (Amazon page). Hard to qualify for a new site |
| Flipkart Affiliate API | Product feeds and search | Versioned v1.1.0 API is still documented. Feed URLs expire in 10 h; 20 calls/s | Yes | No | A 3rd-party blog says **new direct affiliate signups are closed**. Treat as unavailable |
| BuyHatke / pricehistory.app | Price history | **No public API found.** Scraping would breach their terms | - | - | Skip |
| data.gov.in OGD API | e.g. "Current Daily Price of Various Commodities from Various Markets (Mandi)" (Agmarknet, updated today) | Free | Free key (sign up). The public sample key gives only 10 records | No | **Tested: works.** GODL-India licence (attribute). Good for food inputs (onion, milk, cotton...) |
| DoCA Price Monitoring (fcainfoweb.nic.in) | Daily retail (₹/kg) and wholesale prices for 22 essentials, 555 centres | Free website | - | - | No API on the page. Some series appear on data.gov.in |
| **MOSPI API: WPI** (`api.mospi.gov.in/api/wpi/getWpiRecords`) | **Item-level WPI** (major group / group / sub-group / item), monthly | Free. **Tested without a token: returned data (146,861 records)**. Register for a token for full paging | Optional token | No | Official. Covers items like bricks, pipes, motors and TVs as index numbers (not ₹). Note the returned rows were base 2011-12; OEA now publishes the 2022-23 series on eaindustry.nic.in (Nov 2026 release) |

**Verdict:** "typical price today" = Shopping results (Serper, then SerpApi, then SearchApi) as a **range** (low/median/high, with merchant links),
labelled Verified with the URL and date. Price trend = WPI item index (Verified index, used to compute an estimate). Food inputs = data.gov.in mandi prices.

---

## 4. Cost structure and environment baselines (any product group)

| Source | What | Licence / access | India | Use |
|---|---|---|---|---|
| **EXIOBASE 3** (Zenodo v3.8.2, newer version exists) | Multi-regional input-output: 163 industries x 200 products, plus emissions, energy and materials; years 1995-2022 | **CC BY-SA 4.0**, free; about 49 GB in total, one year's archive about 0.5-0.8 GB | India is one of the 44 countries (standard EXIOBASE region list; re-check in the readme) | **Main baseline:** precompute per-product-group cost shares (materials, energy, transport, trade margin, taxes) and kg CO2e per ₹ for India. Store about 200 rows in Supabase |
| OECD ICIO | Inter-country IO by industry (about 45 industries) | Free (page blocked from this network) | Yes | Cross-check. Coarser than EXIOBASE |
| MOSPI Supply-Use Tables | India's official SUT (product x industry, trade and transport margins, taxes) | Free download from mospi.gov.in (page didn't render for the fetcher) | Yes | Best source for **India trade/transport margins and taxes** by product |
| US EPA USEEIO | 389 US sectors, environmental factors | US gov (public) | US only | Fallback emission factors, labelled "US proxy" |
| Agribalyse | Food life-cycle assessment, 2,516 finished foods; CSV on data.ademe.fr | Free CSV. Full inventories need an ecoinvent licence | France | Food footprint proxy (Dairy Milk), labelled "French LCA proxy" |
| Climatiq | Emission factor API | **Free Starter = non-commercial only; API use needs a paid licence** (licensing page) | - | Skip |
| CarbonCloud / CO2 AI | Food and enterprise footprints | No public free API found (ClimateHub URL 404) | - | Skip |

How the breakdown is built: EXIOBASE/SUT share for the product group (Calculated estimate) x the live price range (Verified)
= ₹ per stage. Adjust the raw-material share with commodity index moves since the base year (area 5). GST rate per HSN is
from the CBIC schedule (Verified). Anything we can't trace back to data = Illustrative scenario.

---

## 5. Commodity and input prices (drivers)

| Source | Covers | Free | Key | Card | Notes |
|---|---|---|---|---|---|
| World Bank Pink Sheet | About 70 commodities monthly (energy, metals, ag, fertiliser); XLSX | Free, CC BY | No | No | Updated monthly (Dec 2026 edition out 2 Dec; next 5 Jan 2027). Download the XLSX on a schedule and store it. **Backbone** |
| Alpha Vantage | WTI, Brent, natural gas, copper, aluminium, wheat, corn, cotton, sugar, coffee, global index; FX daily | **25 requests/day** | Free key | No | Cache daily. Fine for 1 refresh/day |
| FRED | Thousands of series (PPI, commodity, INR/USD) | Free | Free key (account) | No | Some series are copyrighted by third parties; check each series |
| EIA | Crude spot, diesel, gasoline prices | Free | Free key (register) | No | Fuel driver |
| Metals-API / Commodities-API | Live metals | Metals-API: 50 calls one-time only | Yes | - | Not worth it |
| MCX India | Indian futures | No free official API | - | - | Skip; use Pink Sheet + FX |
| data.gov.in / MOSPI WPI | Indian wholesale indices (steel, cement, bricks, plastics) | Free | Optional | No | India-specific drivers |
| FX (INR) | Alpha Vantage FX_DAILY or FRED DEXINUS | Free | Yes | No | |

Strategy: one scheduled job per day (Supabase cron or a GitHub Action) refreshes about 30 series into a `drivers` table.
User requests never call these APIs directly.

---

## 6. Where to keep the keys (static GitHub Pages site)

| Platform | Free limits | Secrets | Card | Fit |
|---|---|---|---|---|
| **Supabase Edge Functions** (already owned) | 500k invocations/month; 2 s CPU (async I/O not counted), 150 s wall clock, 256 MB; 100 functions; DB 500 MB; 5 GB egress; **project pauses after 1 week of inactivity** | Up to 100 secrets/project (`supabase secrets set`) | No | **Recommended**: same place as the cache tables and cron |
| Cloudflare Workers | 100k requests/day; **10 ms CPU/request** (waiting on fetch doesn't count); KV 100k reads / 1k writes per day | `wrangler secret put` | No | Best for **Workers AI vision** (native binding) and Turnstile. Use as a second function |
| Vercel Hobby | 1M function invocations/month | Env vars | Not stated | Hobby is for personal / non-commercial use. Skip |
| Netlify Free | 300 credits | Env vars | Not stated | Skip |

**Recommendation:** Supabase Edge Function `lookup` as the single API for the site, plus the Supabase Postgres cache. Add a tiny
Cloudflare Worker only for Workers AI vision fallback (or call the Workers AI REST API from Supabase with a CF token, so it's one platform).
Keep the project alive with a daily cron job, which the commodity refresh already provides.

**Abuse protection:**
- **Cloudflare Turnstile**: free, unlimited challenges, 20 widgets. The browser gets a token and the Edge Function verifies it with
  `siteverify` using `TURNSTILE_SECRET_KEY` before any paid or quota call.
- Per-user rate limits: hash(IP + day) counter in a Postgres table. For example, 20 lookups/day anonymous, more if signed in with Supabase Auth.
  Global daily budget per provider (`provider_usage` table) so a spike can't burn the month's SerpApi quota.
- Cache first (below); restrict CORS to the GitHub Pages origin; max image 1 MB (resize client-side to 1024 px JPEG).

---

## 7. RECOMMENDED PIPELINE: any product, by text or photo

1. **Input (browser)**
   - Photo: resize to about 1024 px. Try the browser's `BarcodeDetector` (or zxing-js) for an EAN. Run Transformers.js CLIP on a list of about 300
     categories as an instant, free first guess (shown as "Identifying...").
   - Text: normalise, e.g. "dairy milk 50g" becomes `dairy milk|50 g`.
   - Get a Turnstile token, then POST to the Supabase `lookup` function.
2. **Cache check:** `products` table keyed by normalised name, EAN and image perceptual-hash. On a hit that is fresher than its TTL, return it immediately.
3. **Identify**
   - EAN: Open Food Facts / Open Products Facts / Open Beauty Facts (can be called from the browser), then UPCitemdb.
   - Photo: Gemini Flash-Lite vision returns JSON `{category, brand, model, visible_text, materials, search_query, confidence}`.
     Fallbacks: Workers AI vision, then Groq, then the CLIP category only.
   - Optional: if confidence is low and the item looks branded, call SerpApi/SearchApi Google Lens for an exact match.
4. **Resolve entity:** map to an internal product group (to the EXIOBASE/SUT product + HSN code + WPI item) using an LLM classifier
   with a fixed list of about 200 groups. Look up the Wikidata Q-item if one exists.
5. **Fetch facts with sources:** Gemini grounded search, or Tavily (then Serper), plus Wikidata. The LLM extracts the JSON facts
   (weight, materials, power, origin, maker) and a price, with a source_url and quote for each.
6. **Live price:** Serper / SerpApi Google Shopping `gl=in`, giving a min / median / max ₹ range with merchant links.
7. **Verify:** re-fetch each source and check that the number appears on the page. Label Verified or downgrade.
8. **Compute the breakdown:** product-group baseline shares (EXIOBASE India + MOSPI SUT margins + GST rate) x verified price.
   Adjust raw-material and transport shares using `drivers` (Pink Sheet, Alpha Vantage, EIA, WPI, INR FX). Environment = EXIOBASE
   kg CO2e per ₹ x price (Calculated estimate), or Agribalyse / Open Food Facts Eco-Score for food.
9. **Label every figure** and attach its source and date. Missing pieces = "Unavailable", with a reason and the category-level
   Illustrative scenario shown beside it, **so the result is never empty**.
10. **Cache:** `products` (30 days for facts), `prices` (24 h), `drivers` (daily), `baselines` (static), `vision_cache` (by image hash).
    Repeat lookups cost nothing and return in under 300 ms.

### How it degrades when quotas run out
| Missing | Fallback | User sees |
|---|---|---|
| Gemini quota | Workers AI vision / Groq + Tavily | Same result, slightly slower |
| All vision LLMs | In-browser CLIP category + "type the brand/model" prompt | Category-level breakdown (Illustrative) |
| Search APIs (Tavily, Serper) | Wikidata + Gemini grounding, or cache | Fewer Verified facts |
| Shopping price APIs | Last cached price + WPI movement since then, or the category typical price | "Estimated price (₹ range), last verified on <date>" |
| Commodity APIs | Last stored drivers (Pink Sheet is monthly anyway) | Driver dated "as of" |
| Everything | Static baselines for about 200 product groups bundled as JSON in the site | Full breakdown labelled Illustrative scenario; never blank |

---

## 8. KEYS TO COLLECT (store as Supabase secrets; never in the repo or browser)

| Env var | Sign up | Steps | Card? | Free quota |
|---|---|---|---|---|
| `GEMINI_API_KEY` | https://aistudio.google.com/apikey | Google login, then Create API key (free tier, no billing) | No | Free Flash / Flash-Lite. Check exact RPD in AI Studio > Rate limit. Free-tier data may be used for training |
| `CF_ACCOUNT_ID` + `CF_AI_TOKEN` | https://dash.cloudflare.com/sign-up | Create account, then My Profile > API Tokens > "Workers AI" template | No | 10,000 neurons/day |
| `TURNSTILE_SITE_KEY` (public) / `TURNSTILE_SECRET_KEY` | https://dash.cloudflare.com/?to=/:account/turnstile | Add widget, with the GitHub Pages domain | No | Unlimited |
| `GROQ_API_KEY` | https://console.groq.com/keys | Login, then Create key | No | About 100 requests/day per model (see console) |
| `OPENROUTER_API_KEY` (optional) | https://openrouter.ai/keys | Login, then Create key | No | 50 requests/day on free models |
| `TAVILY_API_KEY` | https://app.tavily.com | Sign up, key shown on the dashboard | No | 1,000 credits/month |
| `SERPER_API_KEY` | https://serper.dev | Sign up, key shown on the dashboard | No | 2,500 queries (one-time) |
| `SERPAPI_KEY` | https://serpapi.com/users/sign_up | Sign up, verify email/phone | Not stated (verify at signup) | 250 searches/month (Lens + Shopping) |
| `SEARCHAPI_KEY` (optional) | https://www.searchapi.io | Sign up | No | 100 searches |
| `DATA_GOV_IN_KEY` | https://www.data.gov.in (Sign up, then My Account > API key) | Register with email/mobile | No | Free (the sample key is capped at 10 records) |
| `MOSPI_TOKEN` (optional) | https://api.mospi.gov.in | Register via the signup API, then call login to get a token | No | Free |
| `ALPHAVANTAGE_KEY` | https://www.alphavantage.co/support/#api-key | Fill the form | No | 25 requests/day |
| `FRED_API_KEY` | https://fredaccount.stlouisfed.org/apikeys | Create account, then Request key | No | Free |
| `EIA_API_KEY` | https://www.eia.gov/opendata/register.php | Email registration | No | Free |
| `OFF_USER_AGENT` (not secret) | (none) | Set to `TellAboutThis/1.0 (contact email)` | No | 15 reads/min/IP |
| Already have: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | existing project | Auto-injected in Edge Functions | No | 500k invocations/month |

Not needed: Google Cloud Vision (billing), Azure (subscription), Brave (card), Climatiq (non-commercial), HF (no free credits), Amazon/Flipkart (eligibility).

---

## 9. Risks and terms issues

- **Google Lens scraping:** forbidden by Google ToS if we do it ourselves. Vendor SERP APIs move the risk to the vendor but don't remove it;
  results can break. Never make Lens a hard dependency.
- **Gemini free tier:** prompts and images may be used for training and seen by human reviewers. Add a notice ("photos are sent to Google
  for recognition") and strip EXIF/location. Grounding rules: show Google's search-suggestion chip, and don't cache
  grounded answers beyond what the terms allow. Store our own verified facts with their source URLs instead. Model names change often
  (2.5 deprecations reported Oct 2026), so keep the model ID in config.
- **Quota changes:** free tiers moved several times in 2026 (Gemini, Climatiq, Amazon). Keep a `provider_usage` table plus daily
  budgets, and make every call optional.
- **Caching terms:** Brave forbids storing results without a custom plan, so we skip Brave. SERP vendors allow caching their JSON. Shopping prices
  must show the date and a link to the merchant.
- **Licences to attribute:** Open Food Facts (ODbL, share-alike on derived databases), EXIOBASE (CC BY-SA 4.0: our
  derived baseline table must be shared alike and attributed), World Bank (CC BY), data.gov.in (GODL), Wikidata (CC0, no attribution required).
- **Honesty:** never show LLM numbers as Verified. Run automated re-fetch checks. Show "as of" dates. Treat EXIOBASE shares as national
  averages for a product group (Calculated estimate), not company-specific.
- **Supabase free project pauses** after 7 days of inactivity. The daily cron prevents this. 500 MB DB: store compact JSON, not page HTML.
- **Unverified here (re-check before launch):** exact Gemini free RPD per model and whether 2.5 Flash-Lite is still served (ai.google.dev was blocked);
  SerpApi card policy; Exa pricing; OECD ICIO and MOSPI SUT pages (didn't render); EXIOBASE India region (standard, but confirm in the readme).

### Sources opened (24 Dec 2026)
serpapi.com/pricing; serpapi.com/google-lens-api; searchapi.io/pricing; scrapingdog.com/pricing;
cloud.google.com/vision/pricing; docs.cloud.google.com/vision/docs/setup;
discuss.ai.google.dev threads 188412 (staff reply on free grounding) and 167664 (Gemini 3 grounding billing);
neuraplus-ai.github.io/blog/gemini-api-free-tier.html (secondary); console.groq.com/docs/rate-limits; console.groq.com/docs/vision;
openrouter.ai/docs/api-reference/limits; huggingface.co/docs/inference-providers/pricing; huggingface.co/docs/transformers.js;
developers.cloudflare.com/workers-ai/platform/pricing, /workers-ai/models, /workers/platform/pricing, /workers/configuration/secrets, /turnstile/plans;
azure.microsoft.com computer-vision pricing; openfoodfacts.github.io/openfoodfacts-server/api; upcitemdb.com API rate limits;
ean-search.org API; go-upc.com/plans/api; barcodelookup.com/api; wikidata.org SPARQL query_limits (plus a live CORS test);
tavily.com/pricing; brave.com/search/api; serper.dev; docs.perplexity.ai pricing; affiliate-program.amazon.com creatorsapi paapiv5-deprecation;
affiliate.flipkart.com api-docs (via search); api.data.gov.in (live call); api.mospi.gov.in WPI endpoint (live call); eaindustry.nic.in;
fcainfoweb.nic.in; zenodo.org/records/5589597 (EXIOBASE); epa.gov USEEIO; doc.agribalyse.fr data access; climatiq.io/pricing and /licensing;
alphavantage.co/documentation and /support; fred.stlouisfed.org API docs and api_key page; eia.gov/opendata; worldbank.org commodity-markets;
supabase.com/pricing; supabase.com/docs/guides/functions/limits; vercel.com/pricing; netlify.com/pricing.

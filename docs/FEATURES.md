# Yearbook feature guide

This document describes the behavior, inputs, storage, and verification steps for the user facing features and platform functions.

## Product flow

1. A visitor chooses a CSV file or **Try sample data**.
2. CSV is parsed in the browser. The app validates the header row and records, then computes all numeric metrics in `src/stats.ts`.
3. The browser sends only the aggregate statistics and a deterministic fallback story to `POST /api/generate-story`. Raw transaction rows are not sent to the function.
4. The function stores the report, reserves a slot in the daily generation quota, optionally calls Netlify AI Gateway, then stores the completed narrative. When the visitor has opted in, the function also inserts a minimal anonymous highlight.
5. The report page uses its opaque UUID as a share URL. Opening that URL reads saved data from Netlify Database. It does not generate a new story.
6. The owner can save any story card as an image and delete the report using the deletion token retained in that browser session.

## CSV support

### Accepted file limits

• CSV files only.
• Maximum file size: 5 MB.
• Maximum data rows: 50,000.
• The first row must contain column headings.
• Blank rows are ignored. Rows without a usable date or nonnegative numeric amount are skipped.

### Recognized date headings

`date`, `created at`, `timestamp`, `time`, `order date`, `sale date`, and `paid at`.

### Recognized amount headings

`net sales`, `gross sales`, `sales amount`, `payment amount`, `sale amount`, `total amount`, `order total`, `line total`, `sales total`, `amount`, `total`, `revenue`, `net`, `gross`, `price`, and `unit price`.

When a CSV contains both `Net Sales` and `Gross Sales`, the parser prefers `Net Sales`. Header matching is case insensitive and treats spaces, underscores, and hyphens as equivalent.

### Optional product and currency headings

Product headings include `product`, `item`, `product name`, `title`, `name`, and `description`. Currency headings include `currency` and `currency code`. When currency is missing, the current display fallback is USD.

### Current CSV limitations

The parser expects one row per sale or order. It does not multiply unit price by quantity, apply discounts, combine multiple item rows into an order, convert currencies, or reconcile refunds. Prefer a supplied net sales or total amount column when available. For unsupported formats, show a clear validation error rather than inventing totals.

## Computed story metrics

All arithmetic happens in code before a narrative request is made.

• **Total revenue:** sum of usable row amounts.
• **Best month:** highest summed monthly amount.
• **Top product:** product with the highest summed amount.
• **Busiest weekday:** weekday with the greatest number of usable rows.
• **Growth moment:** percentage difference between the first and last recorded months. It is a comparison of those two months, not a full statistical growth analysis.
• **Pattern:** a concise rule based on monthly concentration and weekday distribution.
• **Business personality:** a deterministic classification used as a narrative seed.
• **Average order value:** total revenue divided by the number of usable rows. Since input is assumed to be one row per order, this is only accurate when that assumption holds.
• **Active months:** number of months containing at least one usable row.

The nine story cards appear in this order: total revenue, best month, top product, busiest weekday, growth moment, surprising pattern, business personality, active months, and a motivational closing. The final card should use supplied facts to recognize the work and progress without creating unsupported claims.

## Narrative generation and fallback

The Netlify Function uses the OpenAI SDK with Netlify injected Gateway configuration. Its prompt accepts aggregate statistics only. It requests narrative titles and copy, plus a distinct personality label and closing line. The model is told not to do arithmetic or invent facts.

If the Gateway is missing, unavailable, over its configured daily quota, or returns invalid JSON, the report retains a deterministic fallback story. The UI intentionally does not label the story as AI written or template generated.

A database backed atomic quota currently allows three generation attempts per UTC date across the app. This is a global starter limit, not a per visitor limit. Check the Netlify usage dashboard and adjust cautiously after observing actual usage.

## Reports, links, and deletion

The `reports` table stores the computed stats JSON, story JSON, a generation provenance flag, public opt in state, a SHA 256 deletion token hash, and creation time. Raw CSV data is not persisted. Report UUIDs are difficult to guess and serve as public read links.

A random deletion token is returned only to the creator and retained in that browser session. The database stores only a SHA 256 hash of the token. Deleting a report removes its linked highlight by foreign key cascade. A different browser that only has the public report URL cannot delete the report.

### API routes

| Route                         | Purpose                                                                                                                            | Access                             |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| `POST /api/generate-story`    | Validate aggregates, create a report, enforce the daily generation cap, generate or fall back, and optionally publish a highlight. | Public                             |
| `GET /api/get-report?id=UUID` | Read the saved report for a share link.                                                                                            | Public read by opaque ID           |
| `POST /api/delete-report`     | Delete a report when its UUID and deletion token are valid.                                                                        | Public endpoint with creator token |
| `GET /api/wall`               | Return recent anonymous highlights.                                                                                                | Public                             |

## Public wall and consent

Wall sharing is unchecked by default. Only when a visitor opts in does the generation function write a separate highlight row. It contains a broad revenue band, broad order count band, and personality label. It does not contain the creator name, product label, exact revenue, row data, or report story. A report deletion cascades to its highlight.

## Card image export

The export control prepares the currently selected card at 1080 by 1350 pixels and produces a PNG. It uses local illustration files and canvas text, with a dark contrast overlay, so the exported file does not depend on remote imagery. The visitor can save the PNG or preview it in the page. To export all nine cards, select and save each card individually.

## Theme and accessibility

The sun and moon control switches light and dark theme and remembers the preference in local storage. Story creation moves focus to the story section. Reduced motion settings are respected for focus scrolling and animation. Buttons include accessible labels, visible focus states, and disabled states. The story can be moved through using the previous and next controls or the card dots.

## Netlify Database schema

Migrations live in `netlify/database/migrations`.

• `reports`: report UUID, stats JSON, narrative JSON, AI generation flag, wall opt in, deletion token hash, timestamp.
• `public_highlights`: report reference, broad revenue and order bands, personality label, timestamp.
• `ai_generation_limits`: date and count, used for an atomic global daily generation cap.

Netlify applies migrations as part of deploys. Use `netlify dev` and `netlify database migrations apply` for local integration testing. Never commit database connection strings or credentials.

## Verification checklist

### Browser interface

1. Upload `public/sample-sales.csv` and confirm it creates nine cards.
2. Upload a CSV with `Order_Date` and `Net_Sales` and confirm it is accepted.
3. Try a file with no date heading, no sales amount heading, too many rows, or an invalid extension and confirm the error is understandable.
4. Use keyboard navigation, change the theme, and check the final motivational card on a narrow screen.
5. Save and preview each card PNG. Check long product labels and body copy.

### Netlify integration

1. Link the project to a Netlify site and deploy so Netlify provisions the database and applies the migration.
2. Use `netlify dev` or the public deployment to create a sample report.
3. Open the share link in a separate private browser session and confirm it reads the stored report.
4. Opt in to the wall, confirm only a coarse highlight appears, then delete the report and confirm the highlight disappears.
5. Confirm a reload of a saved link does not call the story generation endpoint again.
6. Check Function logs and Netlify AI inference and Database usage after testing.

## Local development modes

`npm run dev` runs Vite for visual development only. It does not provide Netlify Functions or Netlify Database. `npm run dev:netlify` runs the Netlify local development environment once the Netlify CLI is installed and the project is linked. See the root README for setup commands.

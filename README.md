# Yearbook

A mobile first year in review app for small businesses and independent creators. Upload a sales activity CSV and get a story made from the year’s numbers, with nine illustrated cards and a share link. The final card is a personal celebration of how far the creator has come.

Why it's different: Most "AI report" tools make the model do the math, and it gets numbers wrong. In Yearbook, all statistics are computed in code, and the AI only tells the story. Every figure you see is accurate, and the writing still feels human.

Detailed feature behavior, data handling, CSV mapping, APIs, and test checklists are documented in [`docs/FEATURES.md`](docs/FEATURES.md).

## Features

• Reads common date, amount, product, and currency column names from CSV exports.
• Calculates revenue, best month, leading product, busiest weekday, change between first and last recorded months, a notable pattern, and a business personality in code.
• Uses Netlify AI Gateway to write titles, narrative copy, and a personality label from those computed aggregates. The model is not asked to do arithmetic.
• Stores report summaries and story copy in Netlify Database. Shared report links read the saved result, so opening a link does not ask the model to regenerate it.
• Shows a public wall of coarse, anonymous highlights only when the creator opts in.
• Allows report deletion with a creator only deletion token.
• Exports the selected story card as a 1080 by 1350 PNG with its illustration and text.
• Includes sample data for a quick walkthrough and a deterministic story fallback if AI is not available.

## Privacy and usage

CSV files are parsed in the browser. Raw transaction rows are not sent to a Function or stored in the database. The computed summary and story are saved to support the report link. The public wall stores only broad revenue and order count bands and a personality label, and only after the user checks the sharing box. A creator can delete their saved report. Its linked public highlight is removed with it.

The generation Function has a shared limit of three AI generations per UTC day. This is a conservative starter limit, not a complete abuse prevention system. Netlify AI inference and Database compute or bandwidth may consume plan credits. Review your Netlify usage page before running a public demo.

## Tech stack

• React, TypeScript, and Vite for the user interface.
• Netlify Functions for AI generation and report APIs.
• Netlify AI Gateway through the OpenAI JavaScript SDK.
• Netlify Database with SQL migrations and the `@netlify/database` client.
• Papa Parse for CSV reading.

## Requirements

• Node.js supported by the current Netlify CLI and project dependencies.
• A Netlify account on a credit based plan with AI features enabled.
• A linked Netlify site. AI Gateway requests require a site with a production deployment.

## Local setup

Install dependencies:

```sh
npm install
```

The regular Vite preview is useful for the interface only. It does not run Netlify Functions or connect to Netlify Database:

```sh
npm run dev
```

For a full local test, install and authenticate the Netlify CLI, link this folder to your Netlify site, then start the Netlify development environment:

```sh
npm install --global netlify-cli
netlify login
netlify link
netlify database init
npm run dev:netlify
```

The Netlify development environment runs local Functions and a local development database. The repository already includes the Yearbook migration. If `database init` creates an example migration, review it and remove any duplicate example tables before applying migrations.

Apply and inspect local migrations with:

```sh
netlify database migrations apply
netlify database status
```

Do not commit database credentials or connection strings.

## Deploy

Connect the repository to Netlify and deploy it. The project includes `netlify.toml`, which sets `dist` as the publish directory and `netlify/functions` as the Functions directory. Netlify provisions the database and applies migrations during its deploy workflow when `@netlify/database` and the migration are present.

After deployment, test one complete flow on the public site:

1. Choose **Try sample data**.
2. Confirm the story is saved and the share link appears. Story copy does not display an AI label.
3. Copy the share link and open it in a private browser window.
4. Opt in to a public highlight and confirm it appears on the wall.
5. Delete the report and confirm its link and public highlight are removed.
6. Prepare and save a PNG for each card.
7. Check Netlify AI inference and Database usage after the test.

## API routes

• `POST /api/generate-story` validates computed stats, creates the report, applies the daily AI limit, tries AI generation, saves the story, and writes an anonymous wall highlight only when the user opted in.
• `GET /api/get-report?id=UUID` returns a saved report for its share link.
• `POST /api/delete-report` deletes a report when given its ID and deletion token.
• `GET /api/wall` returns recent anonymous highlights.

## Project layout

```text
yearbook/
├── public/
│   ├── sample-sales.csv
│   └── story artwork and Yearbook logo
├── src/
│   ├── App.tsx
│   ├── exportCard.ts
│   ├── stats.ts
│   └── styles.css
├── netlify/
│   ├── database/migrations/
│   └── functions/
├── docs/FEATURES.md
├── netlify.toml
└── README.md
```

## Validation

Run the production build:

```sh
npm run build
```

The UI build does not execute live AI or Database requests. Use the Netlify development environment or a deployed site to test those platform features.

# CSV Excel Studio

A straightforward CSV and Excel data processing workspace built with Next.js (App Router), TypeScript, Tailwind CSS, Firebase Authentication, and MongoDB.

## Core Capabilities

- Upload multiple CSV, TSV, or TXT files (with automatic UTF-8 / UTF-16 & delimiter detection)
- Reuse previously saved datasets from Old Projects
- Align mismatched headers (smart normalization or exact match) and select columns
- Clean whitespace, drop empty rows, strip Meta lead prefixes (`p:`, `l:`, `ag:`, `as:`, `c:`, `f:`), and deduplicate rows
- Optional deterministic seeded shuffle
- Split combined datasets across 1–200 Excel (`.xlsx`) or CSV (`.csv`) files
- Preview results and download individual files or the complete batch

## Tech Stack

- Next.js 16 (App Router) & React 19
- TypeScript & Tailwind CSS v4
- Firebase Authentication (Email/Password & Google) + Firebase Admin SDK
- MongoDB & Mongoose
- Papa Parse & SheetJS (`xlsx`)

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

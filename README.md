# Daily Dish

AI-powered meal planning that turns dietary preferences, cooking constraints, and weekly routines into practical recipes, meal plans, and grocery lists.

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![OpenAI](https://img.shields.io/badge/OpenAI_API-GPT--5_Mini-412991?logo=openai&logoColor=white)
![Neon](https://img.shields.io/badge/Neon-PostgreSQL-00E599?logo=neon&logoColor=black)
![Vercel](https://img.shields.io/badge/Vercel-Deployed-black?logo=vercel)

## Overview

Daily Dish is a fully functional AI meal planning app for people who want personalized, repeatable meal prep without rebuilding a plan from scratch every week. It captures dietary needs, cooking preferences, available equipment, and feedback over time, then generates weekly recipes, saves plans, and turns selected meals into a structured shopping list.

The product is built as a deployed application, not a static prototype: it includes persistence, AI generation, preference learning, recipe validation, meal plan editing, and grocery-list state.

## Key Features

- Generates personalized weekly meal plans based on dietary preferences, restrictions, goals, cooking equipment, and batch size.
- Helps users choose meals faster by presenting preview options before generating full recipes.
- Learns from recipe selections, skips, and replacements so future recommendations better match the user's taste.
- Creates complete recipe details with ingredients, instructions, nutrition estimates, and structured cooking tags.
- Builds a grocery list from the active meal plan and tracks checked items across shopping sessions.
- Supports plan adjustments by replacing recipes, hiding library items, and regenerating meals when a slot needs a better fit.

## How It Works

Users start with onboarding, where they set serving size, batch size, calorie and protein targets, allergies, dislikes, favorite cuisines, pantry staples, and kitchen equipment. Those preferences become the baseline for recipe generation and are editable later in settings.

When generating a plan, Daily Dish first creates fast recipe previews with names, nutrition estimates, cuisine, protein, and taste tags. After the user picks meals for each weekly slot, the app requests full recipe details only for the selected AI-generated dishes, which keeps the interaction responsive while avoiding unnecessary token usage.

The OpenAI API is used through server-side Next.js API routes only. Prompts combine explicit user preferences, learned preference summaries, novelty mode, and variety constraints, while structured outputs keep generated recipe data predictable. Generated recipes are validated for allergens, dislikes, equipment fit, required meal components, and plausible macro ranges before they are saved.

## Technical Highlights

- Server-side AI boundary: all OpenAI calls run through `app/api` routes so API keys stay off the client and generated data can be validated before use.
- Two-phase generation: preview-first recipe generation improves perceived speed and reduces wasted full-recipe generation for meals the user does not select.
- Structured recipe schema: OpenAI structured outputs map generated content into predictable TypeScript shapes for safer UI rendering and database writes.
- Preference learning loop: feedback signals are scored across taste, cuisine, protein, format, method, texture, and effort dimensions with recency weighting.
- Database mapping layer: `lib/db-helpers.ts` centralizes database access and converts snake_case PostgreSQL rows into camelCase application types.

## Tech Stack

| Category | Technology |
| --- | --- |
| Frontend | Next.js App Router, React, TypeScript |
| Styling | Tailwind CSS, shadcn/ui patterns, lucide-react |
| Database | Neon.tech PostgreSQL, `@neondatabase/serverless` |
| AI | OpenAI API with GPT-5 Mini and structured outputs |
| Deployment | Vercel |
| Tooling | ESLint, Prettier, npm |

## Getting Started

### Prerequisites

- Node.js 20+
- npm
- A Neon.tech PostgreSQL database
- An OpenAI API key

### Installation

```bash
git clone https://github.com/tjacklich/your-daily-dish.git
cd your-daily-dish
npm install
```

### Environment Setup

Create a local environment file from the example:

```bash
cp .env.example .env.local
```

Then set the required server-side values:

- `DATABASE_URL`: Neon PostgreSQL connection string
- `OPENAI_API_KEY`: OpenAI API key used by the server-side generation routes

### Running Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to use the app locally.

For a production verification build:

```bash
npm run build
```

## Project Structure

- `app/` - Next.js App Router pages, layouts, and user-facing routes.
- `app/api/` - Server-side API routes for database access, meal planning, feedback, shopping checks, and AI generation.
- `components/` - Reusable UI components shared across pages.
- `lib/` - Shared utilities, database helpers, schema, type definitions, and shopping/week helpers.
- `lib/ai/` - Prompt building, OpenAI generation, structured schemas, preference scoring, and recipe validation.
- `public/` - Static assets used by the Next.js app.

## License

MIT License. Copyright (c) 2025 Tim Jacklich.

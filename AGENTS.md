# Your Daily Dish — AI Meal Planning App

## Tech Stack
- Next.js 14+ (App Router), TypeScript, Tailwind CSS, shadcn/ui
- Neon PostgreSQL via @neondatabase/serverless
- GPT-5 Mini via openai SDK (server-side only)
- Deployed to Vercel

## Key Architecture Rules
- All AI calls go through /app/api/ routes (never expose API keys client-side)
- All TypeScript interfaces live in lib/types.ts — always import from there
- All database access goes through lib/db-helpers.ts — never call sql() directly from components
- Environment variables DATABASE_URL and OPENAI_API_KEY are server-only (no NEXT_PUBLIC_ prefix)
- Recipe generation uses two phases: preview (fast, name+stats+tags) then full (ingredients+instructions)
- All OpenAI calls use structured outputs (response_format: json_schema) for guaranteed valid JSON — never ask the model to "return only JSON" in the prompt
- Every recipe includes structured taste tags (cookingMethod, texture, flavorProfile, mealFormat, effortLevel, reheatQuality)
- The preference engine in lib/ai/preference-engine.ts scores feedback across 7 dimensions with recency decay
- Post-generation validator in lib/ai/recipe-validator.ts checks allergens, dislikes, equipment, macro plausibility
- Database uses snake_case columns; TypeScript uses camelCase. db-helpers.ts converts between them.
- Novelty mode (reliable/balanced/adventurous) adjusts library scoring thresholds and prompt tone

## Project Structure
- app/ — Next.js App Router pages and API routes
- app/api/ — all server-side API routes (database access, OpenAI calls)
- lib/ — shared utilities (db.ts, db-helpers.ts, types.ts, batch-utils.ts)
- lib/ai/ — AI prompt builder, generation, preference engine
- components/ — reusable React components

## Database
- Neon PostgreSQL, schema in lib/schema.sql
- Tables: user_preferences, recipes, meal_plans, meal_plan_slots, feedback_signals, preference_profile, shopping_checks

## Testing
- Run `npm run build` to verify no TypeScript errors before committing
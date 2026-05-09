CREATE TABLE IF NOT EXISTS user_preferences (
  id SERIAL PRIMARY KEY,
  allergies TEXT[] DEFAULT '{}',
  dislikes TEXT[] DEFAULT '{}',
  preferred_cuisines TEXT[] DEFAULT '{}',
  kitchen_equipment TEXT[] DEFAULT '{}',
  pantry_staples TEXT[] DEFAULT '{}',
  chef_instructions TEXT DEFAULT '',
  calorie_target INTEGER DEFAULT 600,
  protein_target INTEGER DEFAULT 40,
  carbs_target INTEGER DEFAULT 75,
  fat_target INTEGER DEFAULT 20,
  batch_size INTEGER DEFAULT 3 CHECK (batch_size IN (2, 3)),
  servings INTEGER DEFAULT 2,
  novelty_mode TEXT DEFAULT 'balanced' CHECK (novelty_mode IN ('reliable', 'balanced', 'adventurous')),
  onboarding_complete BOOLEAN DEFAULT FALSE,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS recipes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  cuisine TEXT,
  protein_type TEXT,
  prep_time INTEGER,
  cook_time INTEGER,
  servings INTEGER DEFAULT 4,
  calories INTEGER,
  protein INTEGER,
  carbs INTEGER,
  fat INTEGER,
  ingredients JSONB,
  instructions TEXT[],
  cooking_method TEXT,
  texture TEXT,
  flavor_profile TEXT,
  meal_format TEXT,
  effort_level TEXT,
  reheat_quality TEXT,
  is_favorite BOOLEAN DEFAULT FALSE,
  feedback TEXT CHECK (feedback IN ('thumbs_up', 'thumbs_down')),
  is_hidden BOOLEAN DEFAULT FALSE,
  dislike_reasons TEXT[] DEFAULT '{}',
  is_user_uploaded BOOLEAN DEFAULT FALSE,
  source TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS meal_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  week_start DATE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(week_start)
);

CREATE TABLE IF NOT EXISTS meal_plan_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  meal_plan_id UUID REFERENCES meal_plans(id) ON DELETE CASCADE,
  recipe_id UUID REFERENCES recipes(id),
  start_day INTEGER NOT NULL,
  end_day INTEGER NOT NULL,
  slot_order INTEGER NOT NULL,
  UNIQUE(meal_plan_id, slot_order)
);

CREATE TABLE IF NOT EXISTS feedback_signals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipe_id UUID REFERENCES recipes(id),
  recipe_name TEXT NOT NULL,
  cuisine TEXT,
  protein_type TEXT,
  signal TEXT NOT NULL CHECK (signal IN (
    'selected', 'swapped_away', 'favorited', 'unfavorited',
    'thumbs_up', 'thumbs_down'
  )),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS preference_profile (
  id SERIAL PRIMARY KEY,
  summary TEXT NOT NULL,
  signal_count INTEGER NOT NULL,
  built_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS shopping_checks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  meal_plan_id UUID REFERENCES meal_plans(id) ON DELETE CASCADE,
  ingredient_key TEXT NOT NULL,
  is_checked BOOLEAN DEFAULT FALSE,
  UNIQUE(meal_plan_id, ingredient_key)
);

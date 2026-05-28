/*
  # Add ready status to players

  1. Changes
    - Add `is_ready` column to players table (boolean, default false)
    - This tracks whether each player has filled their card and is ready to start playing

  2. Notes
    - Host cannot call numbers until all players are ready
    - Players can toggle their ready status
*/

-- Add is_ready column to players table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'players' AND column_name = 'is_ready'
  ) THEN
    ALTER TABLE players ADD COLUMN is_ready boolean DEFAULT false;
  END IF;
END $$;
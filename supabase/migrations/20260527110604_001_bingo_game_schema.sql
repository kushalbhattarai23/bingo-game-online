/*
  # Bingo Game Database Schema

  1. New Tables
    - `rooms`: Stores bingo game rooms created by players
      - `id` (uuid, primary key)
      - `code` (text, unique) - 6-character code for joining
      - `creator_name` (text) - Name of the room creator
      - `number_range` (integer) - Either 25 or 50
      - `status` (text) - 'waiting', 'playing', 'finished'
      - `winner_name` (text, nullable) - Name of the winner
      - `created_at` (timestamp)
    
    - `players`: Stores players in each room
      - `id` (uuid, primary key)
      - `room_id` (uuid, foreign key to rooms)
      - `name` (text) - Player name
      - `is_host` (boolean) - Whether this player is the room host
      - `card_numbers` (jsonb) - Array of numbers on player's bingo card
      - `marked_numbers` (jsonb) - Array of marked numbers
      - `has_bingo` (boolean) - Whether player has won
      - `joined_at` (timestamp)
    
    - `called_numbers`: Stores numbers called in each room
      - `id` (uuid, primary key)
      - `room_id` (uuid, foreign key to rooms)
      - `number` (integer) - The called number
      - `called_at` (timestamp)

  2. Security
    - Enable RLS on all tables
    - Policies allow read/write for all users (public game - no auth required)
    - This is a casual multiplayer game without user accounts
*/

-- Create rooms table
CREATE TABLE IF NOT EXISTS rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  creator_name text NOT NULL,
  number_range integer NOT NULL CHECK (number_range IN (25, 50)),
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'playing', 'finished')),
  winner_name text,
  created_at timestamptz DEFAULT now()
);

-- Create players table
CREATE TABLE IF NOT EXISTS players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  name text NOT NULL,
  is_host boolean DEFAULT false,
  card_numbers jsonb NOT NULL DEFAULT '[]',
  marked_numbers jsonb NOT NULL DEFAULT '[]',
  has_bingo boolean DEFAULT false,
  joined_at timestamptz DEFAULT now()
);

-- Create called_numbers table
CREATE TABLE IF NOT EXISTS called_numbers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  number integer NOT NULL,
  called_at timestamptz DEFAULT now()
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_players_room_id ON players(room_id);
CREATE INDEX IF NOT EXISTS idx_called_numbers_room_id ON called_numbers(room_id);
CREATE INDEX IF NOT EXISTS idx_rooms_code ON rooms(code);

-- Enable RLS
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE players ENABLE ROW LEVEL SECURITY;
ALTER TABLE called_numbers ENABLE ROW LEVEL SECURITY;

-- RLS Policies for rooms
CREATE POLICY "Anyone can read rooms"
  ON rooms FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Anyone can insert rooms"
  ON rooms FOR INSERT
  TO public
  WITH CHECK (true);

CREATE POLICY "Anyone can update rooms"
  ON rooms FOR UPDATE
  TO public
  USING (true)
  WITH CHECK (true);

-- RLS Policies for players
CREATE POLICY "Anyone can read players"
  ON players FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Anyone can insert players"
  ON players FOR INSERT
  TO public
  WITH CHECK (true);

CREATE POLICY "Anyone can update players"
  ON players FOR UPDATE
  TO public
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Anyone can delete players"
  ON players FOR DELETE
  TO public
  USING (true);

-- RLS Policies for called_numbers
CREATE POLICY "Anyone can read called_numbers"
  ON called_numbers FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Anyone can insert called_numbers"
  ON called_numbers FOR INSERT
  TO public
  WITH CHECK (true);

-- Function to generate a unique room code
CREATE OR REPLACE FUNCTION generate_unique_code()
RETURNS text AS $$
DECLARE
  chars text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  result text := '';
  i integer;
  exists boolean;
BEGIN
  LOOP
    result := '';
    FOR i IN 1..6 LOOP
      result := result || substr(chars, floor(random() * length(chars) + 1)::integer, 1);
    END LOOP;
    
    SELECT EXISTS(SELECT 1 FROM rooms WHERE code = result) INTO exists;
    EXIT WHEN NOT exists;
  END LOOP;
  
  RETURN result;
END;
$$ LANGUAGE plpgsql;
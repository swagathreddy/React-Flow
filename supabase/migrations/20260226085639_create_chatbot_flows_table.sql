/*
  # Create chatbot flows table

  1. New Tables
    - `chatbot_flows`
      - `id` (uuid, primary key) - Unique identifier for each flow
      - `name` (text) - Name of the chatbot flow
      - `flow_data` (jsonb) - Stores the complete flow data including nodes and edges
      - `created_at` (timestamptz) - Timestamp when the flow was created
      - `updated_at` (timestamptz) - Timestamp when the flow was last updated

  2. Security
    - Enable RLS on `chatbot_flows` table
    - Add policy for anyone to read flows (public access)
    - Add policy for anyone to create/update flows (for this demo)

  3. Notes
    - The flow_data column will store the complete React Flow state as JSON
    - This allows for easy serialization and deserialization of the flow
*/

CREATE TABLE IF NOT EXISTS chatbot_flows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL DEFAULT 'Untitled Flow',
  flow_data jsonb NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE chatbot_flows ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view flows"
  ON chatbot_flows
  FOR SELECT
  USING (true);

CREATE POLICY "Anyone can create flows"
  ON chatbot_flows
  FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Anyone can update flows"
  ON chatbot_flows
  FOR UPDATE
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Anyone can delete flows"
  ON chatbot_flows
  FOR DELETE
  USING (true);

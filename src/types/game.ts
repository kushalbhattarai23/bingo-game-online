export interface Room {
  id: string;
  code: string;
  creator_name: string;
  number_range: number;
  status: 'waiting' | 'playing' | 'finished';
  winner_name: string | null;
  created_at: string;
}

export interface Player {
  id: string;
  room_id: string;
  name: string;
  is_host: boolean;
  is_ready: boolean;
  card_numbers: number[];
  marked_numbers: number[];
  has_bingo: boolean;
  joined_at: string;
}

export interface CalledNumber {
  id: string;
  room_id: string;
  number: number;
  called_at: string;
}

export interface GameState {
  room: Room | null;
  players: Player[];
  calledNumbers: CalledNumber[];
  currentPlayer: Player | null;
}

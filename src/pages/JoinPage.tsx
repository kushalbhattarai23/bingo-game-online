import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Link2, ArrowLeft } from 'lucide-react';
import type { Room } from '../types/game';

export function JoinPage() {
  const navigate = useNavigate();
  const { code: urlCode } = useParams();
  const [roomCode, setRoomCode] = useState(urlCode || '');
  const [playerName, setPlayerName] = useState('');
  const [loading, setLoading] = useState(false);
  const [room, setRoom] = useState<Room | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (urlCode) {
      checkRoom(urlCode);
    }
  }, [urlCode]);

  const checkRoom = async (code: string) => {
    setError('');
    const { data, error } = await supabase
      .from('rooms')
      .select('*')
      .eq('code', code.toUpperCase())
      .single();

    if (error || !data) {
      setError('Room not found');
      setRoom(null);
      return;
    }

    if (data.status === 'finished') {
      setError('This game has already ended');
      setRoom(null);
      return;
    }

    setRoom(data);
  };

  const handleJoinRoom = async () => {
    if (!playerName.trim() || !room) return;

    setLoading(true);
    try {
      // Check if player name already exists in room
      const { data: existingPlayers } = await supabase
        .from('players')
        .select('*')
        .eq('room_id', room.id)
        .eq('name', playerName);

      if (existingPlayers && existingPlayers.length > 0) {
        setError('A player with this name already exists in the room');
        setLoading(false);
        return;
      }

      // Create player with empty card
      const { data: playerData, error: playerError } = await supabase
        .from('players')
        .insert({
          room_id: room.id,
          name: playerName,
          is_host: false,
          card_numbers: Array(25).fill(0),
          marked_numbers: [],
        })
        .select()
        .single();

      if (playerError || !playerData) {
        throw new Error('Failed to join room');
      }

      // Store player ID in localStorage
      localStorage.setItem('bingo_player_id', playerData.id);
      localStorage.setItem('bingo_player_name', playerName);

      // Navigate based on room status
      if (room.status === 'waiting') {
        navigate(`/lobby/${room.id}`);
      } else {
        navigate(`/game/${room.id}`);
      }
    } catch (error) {
      console.error('Error joining room:', error);
      setError('Failed to join room. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCodeChange = (value: string) => {
    setRoomCode(value.toUpperCase());
    if (value.length === 6) {
      checkRoom(value);
    } else {
      setRoom(null);
      setError('');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-600 flex flex-col items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl p-10 max-w-md w-full">
        <button
          onClick={() => navigate('/')}
          className="flex items-center gap-2 text-gray-600 hover:text-gray-800 mb-6 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
          Back
        </button>

        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-br from-emerald-400 to-cyan-500 rounded-2xl mb-4 shadow-lg">
            <Link2 className="w-12 h-12 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-800 mb-2">Join a Game</h1>
          <p className="text-gray-500">Enter the room code to join</p>
        </div>

        <div className="space-y-6">
          <div>
            <label htmlFor="roomCode" className="block text-sm font-medium text-gray-700 mb-2">
              Room Code
            </label>
            <input
              id="roomCode"
              type="text"
              value={roomCode}
              onChange={(e) => handleCodeChange(e.target.value)}
              placeholder="Enter 6-digit code"
              className="w-full px-4 py-3 rounded-xl border border-gray-300 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all text-gray-800 text-center text-2xl tracking-widest uppercase"
              maxLength={6}
            />
            {error && <p className="mt-2 text-red-500 text-sm text-center">{error}</p>}
            {room && (
              <div className="mt-3 p-3 bg-emerald-50 rounded-xl">
                <p className="text-emerald-700 text-sm">
                  <span className="font-semibold">{room.creator_name}</span>'s game
                  {room.status === 'playing' && ' - In Progress'}
                </p>
              </div>
            )}
          </div>

          {room && (
            <>
              <div>
                <label htmlFor="playerName" className="block text-sm font-medium text-gray-700 mb-2">
                  Your Name
                </label>
                <input
                  id="playerName"
                  type="text"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full px-4 py-3 rounded-xl border border-gray-300 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all text-gray-800"
                  maxLength={20}
                />
              </div>

              <button
                onClick={handleJoinRoom}
                disabled={!playerName.trim() || loading}
                className="w-full py-4 bg-gradient-to-r from-emerald-500 to-cyan-500 text-white font-bold rounded-xl shadow-lg hover:shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {loading ? (
                  <div className="w-6 h-6 border-3 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  'Join Game'
                )}
              </button>
            </>
          )}
        </div>
      </div>

      <div className="mt-8 text-white/80 text-center">
        <p>Ask the game host for the 6-character room code</p>
      </div>
    </div>
  );
}

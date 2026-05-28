import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Dice5, Users, Link } from 'lucide-react';

export function HomePage() {
  const navigate = useNavigate();
  const [playerName, setPlayerName] = useState('');
  const [numberRange, setNumberRange] = useState<25 | 50>(25);
  const [loading, setLoading] = useState(false);

  const handleCreateRoom = async () => {
    if (!playerName.trim()) return;

    setLoading(true);
    try {
      // Create room with unique code
      const { data: roomData, error: roomError } = await supabase
        .rpc('generate_unique_code')
        .then(async (codeResult) => {
          if (typeof codeResult.data !== 'string') {
            throw new Error('Failed to generate room code');
          }

          const { data, error } = await supabase
            .from('rooms')
            .insert({
              code: codeResult.data,
              creator_name: playerName,
              number_range: numberRange,
              status: 'waiting',
            })
            .select()
            .single();

          return { data, error };
        });

      if (roomError || !roomData) {
        throw new Error('Failed to create room');
      }

      // Create player (host) with empty card
      const { data: playerData, error: playerError } = await supabase
        .from('players')
        .insert({
          room_id: roomData.id,
          name: playerName,
          is_host: true,
          card_numbers: Array(25).fill(0),
          marked_numbers: [],
        })
        .select()
        .single();

      if (playerError || !playerData) {
        throw new Error('Failed to create player');
      }

      // Store player ID in localStorage
      localStorage.setItem('bingo_player_id', playerData.id);
      localStorage.setItem('bingo_player_name', playerName);

      navigate(`/lobby/${roomData.id}`);
    } catch (error) {
      console.error('Error creating room:', error);
      alert('Failed to create room. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-600 flex flex-col items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl p-10 max-w-md w-full">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-br from-emerald-400 to-cyan-500 rounded-2xl mb-4 shadow-lg">
            <Dice5 className="w-12 h-12 text-white" />
          </div>
          <h1 className="text-4xl font-bold text-gray-800 mb-2">Bingo!</h1>
          <p className="text-gray-500">Create or join a game with friends</p>
        </div>

        <div className="space-y-6">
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

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Number Range
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => setNumberRange(25)}
                className={`py-3 px-4 rounded-xl font-semibold transition-all ${
                  numberRange === 25
                    ? 'bg-emerald-500 text-white shadow-lg'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                1 - 25
              </button>
              <button
                onClick={() => setNumberRange(50)}
                className={`py-3 px-4 rounded-xl font-semibold transition-all ${
                  numberRange === 50
                    ? 'bg-emerald-500 text-white shadow-lg'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                1 - 50
              </button>
            </div>
          </div>

          <button
            onClick={handleCreateRoom}
            disabled={!playerName.trim() || loading}
            className="w-full py-4 bg-gradient-to-r from-emerald-500 to-cyan-500 text-white font-bold rounded-xl shadow-lg hover:shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading ? (
              <div className="w-6 h-6 border-3 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <Users className="w-5 h-5" />
                Create Game Room
              </>
            )}
          </button>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-200" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-4 bg-white text-gray-500">or</span>
            </div>
          </div>

          <button
            onClick={() => navigate('/join')}
            className="w-full py-4 bg-gray-100 text-gray-700 font-bold rounded-xl hover:bg-gray-200 transition-all flex items-center justify-center gap-2"
          >
            <Link className="w-5 h-5" />
            Join with Code
          </button>
        </div>
      </div>

      <p className="mt-8 text-white/80 text-sm">
        Share invite links with friends to start playing!
      </p>
    </div>
  );
}

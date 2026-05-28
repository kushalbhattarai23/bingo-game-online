import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Users, Copy, Check, Play, LogOut } from 'lucide-react';
import type { Room, Player } from '../types/game';

export function LobbyPage() {
  const navigate = useNavigate();
  const { roomId } = useParams();
  const [room, setRoom] = useState<Room | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [starting, setStarting] = useState(false);

  const playerId = localStorage.getItem('bingo_player_id');
  const playerName = localStorage.getItem('bingo_player_name');

  // Fetch players
  const fetchPlayers = useCallback(async () => {
    if (!roomId) return;

    const { data } = await supabase
      .from('players')
      .select('*')
      .eq('room_id', roomId)
      .order('joined_at', { ascending: true });

    if (data) setPlayers(data);
  }, [roomId]);

  // Fetch room
  const fetchRoom = useCallback(async () => {
    if (!roomId) return;

    const { data } = await supabase
      .from('rooms')
      .select('*')
      .eq('id', roomId)
      .single();

    if (data) {
      setRoom(data);
      if (data.status === 'playing') {
        navigate(`/game/${roomId}`);
      }
    }
  }, [roomId, navigate]);

  // Fetch initial data
  const fetchInitialData = useCallback(async () => {
    setLoading(true);
    await Promise.all([fetchRoom(), fetchPlayers()]);
    setLoading(false);
  }, [fetchRoom, fetchPlayers]);

  useEffect(() => {
    if (!roomId || !playerId) {
      navigate('/');
      return;
    }

    fetchInitialData();

    // Poll for updates every 500ms
    const interval = setInterval(() => {
      fetchRoom();
      fetchPlayers();
    }, 500);

    return () => {
      clearInterval(interval);
    };
  }, [roomId, playerId, navigate, fetchInitialData, fetchRoom, fetchPlayers]);

  const handleCopyCode = async () => {
    if (!room) return;

    const inviteUrl = `${window.location.origin}/join/${room.code}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for browsers that don't support clipboard API
      const textArea = document.createElement('textarea');
      textArea.value = inviteUrl;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleStartGame = async () => {
    if (!room || players.length < 2) {
      alert('Need at least 2 players to start');
      return;
    }

    setStarting(true);
    const { error } = await supabase
      .from('rooms')
      .update({ status: 'playing' })
      .eq('id', roomId);

    if (error) {
      alert('Failed to start game');
      setStarting(false);
    } else {
      navigate(`/game/${roomId}`);
    }
  };

  const handleLeave = () => {
    localStorage.removeItem('bingo_player_id');
    localStorage.removeItem('bingo_player_name');
    navigate('/');
  };

  const currentPlayer = players.find(p => p.id === playerId);
  const isHost = currentPlayer?.is_host || false;

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-600 flex items-center justify-center">
        <div className="w-16 h-16 border-4 border-white border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!room) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-600 flex items-center justify-center">
        <div className="bg-white rounded-xl p-8 text-center">
          <p className="text-gray-800">Room not found</p>
          <button
            onClick={() => navigate('/')}
            className="mt-4 px-6 py-2 bg-emerald-500 text-white rounded-lg"
          >
            Go Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-600 flex flex-col items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl p-8 max-w-lg w-full">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">Game Lobby</h1>
          <p className="text-gray-500">Waiting for players to join...</p>
        </div>

        {/* Room Code */}
        <div className="bg-gray-50 rounded-2xl p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm font-medium text-gray-600">Room Code</span>
            <button
              onClick={handleCopyCode}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-500 text-white rounded-lg hover:bg-emerald-600 transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  Copy Invite Link
                </>
              )}
            </button>
          </div>
          <div className="text-4xl font-bold text-gray-800 tracking-widest text-center font-mono">
            {room.code}
          </div>
          <p className="text-center text-sm text-gray-500 mt-2">
            Share this code or link with friends to invite them
          </p>
        </div>

        {/* Game Settings */}
        <div className="bg-gray-50 rounded-xl p-4 mb-6">
          <p className="text-sm text-gray-600">
            <span className="font-medium">Number Range:</span> 1-{room.number_range}
          </p>
          <p className="text-sm text-gray-600 mt-1">
            <span className="font-medium">Host:</span> {room.creator_name}
          </p>
        </div>

        {/* Players List */}
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-3">
            <Users className="w-5 h-5 text-gray-600" />
            <span className="font-medium text-gray-700">
              Players ({players.length})
            </span>
          </div>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {players.map((player) => (
              <div
                key={player.id}
                className={`flex items-center justify-between p-3 rounded-xl ${
                  player.id === playerId
                    ? 'bg-emerald-100 border-2 border-emerald-500'
                    : 'bg-gray-50'
                }`}
              >
                <span className="font-medium text-gray-800">
                  {player.name}
                  {player.id === playerId && ' (You)'}
                </span>
                {player.is_host && (
                  <span className="px-2 py-1 text-xs font-semibold bg-amber-100 text-amber-700 rounded-full">
                    Host
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-3">
          {isHost ? (
            <button
              onClick={handleStartGame}
              disabled={players.length < 2 || starting}
              className="w-full py-4 bg-gradient-to-r from-emerald-500 to-cyan-500 text-white font-bold rounded-xl shadow-lg hover:shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {starting ? (
                <div className="w-6 h-6 border-3 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <Play className="w-5 h-5" />
                  Start Game
                </>
              )}
            </button>
          ) : (
            <div className="text-center py-4 bg-gray-50 rounded-xl text-gray-600">
              Waiting for host to start the game...
            </div>
          )}

          <button
            onClick={handleLeave}
            className="w-full py-3 bg-gray-100 text-gray-700 font-semibold rounded-xl hover:bg-gray-200 transition-colors flex items-center justify-center gap-2"
          >
            <LogOut className="w-5 h-5" />
            Leave Room
          </button>
        </div>
      </div>
    </div>
  );
}

import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { checkBingo, generateBingoCard } from '../utils/bingo';
import { Trophy, LogOut, RotateCcw, Users, Plus, X, Wand2, Megaphone, CheckCircle2, AlertCircle } from 'lucide-react';
import type { Room, Player, CalledNumber } from '../types/game';

export function GamePage() {
  const navigate = useNavigate();
  const { roomId } = useParams();
  const [room, setRoom] = useState<Room | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [calledNumbers, setCalledNumbers] = useState<CalledNumber[]>([]);
  const [loading, setLoading] = useState(true);
  const [showWinner, setShowWinner] = useState(false);
  const [selectedCell, setSelectedCell] = useState<number | null>(null);
  const [inputNumber, setInputNumber] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [autoMark, setAutoMark] = useState(false);
  const [showBingoCard, setShowBingoCard] = useState(false);
  const [verifyingBingo, setVerifyingBingo] = useState(false);

  const playerId = localStorage.getItem('bingo_player_id');
  const playerName = localStorage.getItem('bingo_player_name');

  // Get current player
  const currentPlayer = players.find(p => p.id === playerId);
  const isHost = currentPlayer?.is_host || false;

  // Ensure card_numbers is an array
  const cardNumbers = currentPlayer?.card_numbers
    ? (Array.isArray(currentPlayer.card_numbers)
        ? currentPlayer.card_numbers
        : Object.values(currentPlayer.card_numbers) as number[])
    : Array(25).fill(0);

  const markedNumbers = currentPlayer?.marked_numbers
    ? (Array.isArray(currentPlayer.marked_numbers)
        ? currentPlayer.marked_numbers
        : Object.values(currentPlayer.marked_numbers) as number[])
    : [];

  // Get called numbers array
  const calledNumbersArray = calledNumbers.map(cn => cn.number);

  // Check if current player has bingo
  const hasBingo = currentPlayer
    ? checkBingo(cardNumbers, markedNumbers)
    : false;

  // Get last called number
  const lastCalledNumber = calledNumbers.length > 0
    ? calledNumbers[calledNumbers.length - 1].number
    : null;

  // Check if card is complete (all 25 numbers filled)
  const isCardComplete = cardNumbers.filter(n => n !== 0).length === 25;

  // Check if all players are ready
  const allPlayersReady = players.length > 0 && players.every(p => p.is_ready);
  const readyCount = players.filter(p => p.is_ready).length;
  const totalPlayers = players.length;

  // Fetch players data
  const fetchPlayers = useCallback(async () => {
    if (!roomId) return;

    const { data } = await supabase
      .from('players')
      .select('*')
      .eq('room_id', roomId)
      .order('joined_at', { ascending: true });

    if (data) setPlayers(data);
  }, [roomId]);

  // Fetch called numbers
  const fetchCalledNumbers = useCallback(async () => {
    if (!roomId) return;

    const { data } = await supabase
      .from('called_numbers')
      .select('*')
      .eq('room_id', roomId)
      .order('called_at', { ascending: true });

    if (data) setCalledNumbers(data);
  }, [roomId]);

  // Fetch room data
  const fetchRoom = useCallback(async () => {
    if (!roomId) return;

    const { data } = await supabase
      .from('rooms')
      .select('*')
      .eq('id', roomId)
      .single();

    if (data) {
      setRoom(data);
      if (data.status === 'finished' && data.winner_name) {
        setShowWinner(true);
      }
    } else {
      localStorage.removeItem('bingo_player_id');
      localStorage.removeItem('bingo_player_name');
      navigate('/');
    }
  }, [roomId, navigate]);

  // Fetch initial data
  const fetchInitialData = useCallback(async () => {
    setLoading(true);
    await Promise.all([fetchRoom(), fetchPlayers(), fetchCalledNumbers()]);
    setLoading(false);
  }, [fetchRoom, fetchPlayers, fetchCalledNumbers]);

  // Fetch initial data and setup polling
  useEffect(() => {
    if (!roomId || !playerId) {
      navigate('/');
      return;
    }

    fetchInitialData();

    const interval = setInterval(() => {
      fetchPlayers();
      fetchCalledNumbers();
      fetchRoom();
    }, 500);

    return () => {
      clearInterval(interval);
    };
  }, [roomId, playerId, navigate, fetchInitialData, fetchPlayers, fetchCalledNumbers, fetchRoom]);

  // Auto-mark when a number is called and auto-mark is enabled
  useEffect(() => {
    if (autoMark && lastCalledNumber && cardNumbers.includes(lastCalledNumber) && !markedNumbers.includes(lastCalledNumber)) {
      handleToggleMark(lastCalledNumber);
    }
  }, [lastCalledNumber, autoMark]);

  const handleCellClick = (index: number) => {
    if (!currentPlayer || room?.status !== 'playing' || isUpdating) return;

    const numberInCell = cardNumbers[index];

    if (numberInCell !== 0) {
      handleToggleMark(numberInCell);
    } else {
      setSelectedCell(index);
      setInputNumber('');
    }
  };

  const handleToggleMark = async (number: number) => {
    if (!currentPlayer || room?.status !== 'playing' || number === 0 || isUpdating) return;

    setIsUpdating(true);
    const newMarkedNumbers = markedNumbers.includes(number)
      ? markedNumbers.filter(n => n !== number)
      : [...markedNumbers, number];

    setPlayers(prev => prev.map(p =>
      p.id === playerId
        ? { ...p, marked_numbers: newMarkedNumbers }
        : p
    ));

    const { error } = await supabase
      .from('players')
      .update({ marked_numbers: newMarkedNumbers })
      .eq('id', playerId);

    if (error) {
      console.error('Error marking number:', error);
      fetchPlayers();
    }
    setIsUpdating(false);
  };

  const handleAddNumber = async () => {
    if (!currentPlayer || selectedCell === null || isUpdating) return;

    const num = parseInt(inputNumber, 10);
    if (isNaN(num) || num < 1 || num > (room?.number_range || 25)) {
      alert(`Please enter a number between 1 and ${room?.number_range}`);
      return;
    }

    if (cardNumbers.includes(num)) {
      alert('This number is already on your card!');
      return;
    }

    setIsUpdating(true);
    const newCardNumbers = [...cardNumbers];
    newCardNumbers[selectedCell] = num;

    setPlayers(prev => prev.map(p =>
      p.id === playerId
        ? { ...p, card_numbers: newCardNumbers }
        : p
    ));

    const { error } = await supabase
      .from('players')
      .update({ card_numbers: newCardNumbers })
      .eq('id', playerId);

    if (error) {
      console.error('Error adding number:', error);
      alert('Failed to add number. Please try again.');
      fetchPlayers();
    } else {
      setSelectedCell(null);
      setInputNumber('');
    }
    setIsUpdating(false);
  };

  const handleRemoveNumber = async (index: number) => {
    if (!currentPlayer || room?.status !== 'playing' || isUpdating) return;

    setIsUpdating(true);
    const newCardNumbers = [...cardNumbers];
    const numberToRemove = newCardNumbers[index];
    newCardNumbers[index] = 0;
    const newMarkedNumbers = markedNumbers.filter(n => n !== numberToRemove);

    setPlayers(prev => prev.map(p =>
      p.id === playerId
        ? { ...p, card_numbers: newCardNumbers, marked_numbers: newMarkedNumbers }
        : p
    ));

    const { error } = await supabase
      .from('players')
      .update({
        card_numbers: newCardNumbers,
        marked_numbers: newMarkedNumbers
      })
      .eq('id', playerId);

    if (error) {
      console.error('Error removing number:', error);
      fetchPlayers();
    }
    setIsUpdating(false);
  };

  const handleAutoFill = async () => {
    if (!currentPlayer || !room || room.status !== 'playing' || isUpdating) return;

    setIsUpdating(true);
    const newCardNumbers = generateBingoCard(room.number_range);
    const newMarkedNumbers: number[] = [];

    setPlayers(prev => prev.map(p =>
      p.id === playerId
        ? { ...p, card_numbers: newCardNumbers, marked_numbers: newMarkedNumbers }
        : p
    ));

    const { error } = await supabase
      .from('players')
      .update({
        card_numbers: newCardNumbers,
        marked_numbers: newMarkedNumbers
      })
      .eq('id', playerId);

    if (error) {
      console.error('Error auto-filling card:', error);
      fetchPlayers();
    }
    setIsUpdating(false);
  };

  const handleClearCard = async () => {
    if (!currentPlayer || room?.status !== 'playing' || isUpdating) return;

    setIsUpdating(true);

    // If player was ready, mark as not ready
    const updates: Record<string, unknown> = {
      card_numbers: Array(25).fill(0),
      marked_numbers: []
    };

    if (currentPlayer.is_ready) {
      updates.is_ready = false;
    }

    setPlayers(prev => prev.map(p =>
      p.id === playerId
        ? { ...p, card_numbers: Array(25).fill(0), marked_numbers: [], is_ready: false }
        : p
    ));

    const { error } = await supabase
      .from('players')
      .update(updates)
      .eq('id', playerId);

    if (error) {
      console.error('Error clearing card:', error);
      fetchPlayers();
    }
    setIsUpdating(false);
  };

  // Toggle ready status
  const handleToggleReady = async () => {
    if (!currentPlayer || isUpdating) return;

    // Check if card is complete before allowing ready
    if (!isCardComplete) {
      alert('Please fill all 25 numbers on your card before marking as ready!');
      return;
    }

    setIsUpdating(true);
    const newReadyState = !currentPlayer.is_ready;

    setPlayers(prev => prev.map(p =>
      p.id === playerId
        ? { ...p, is_ready: newReadyState }
        : p
    ));

    const { error } = await supabase
      .from('players')
      .update({ is_ready: newReadyState })
      .eq('id', playerId);

    if (error) {
      console.error('Error updating ready status:', error);
      fetchPlayers();
    }
    setIsUpdating(false);
  };

  // Get next random number that hasn't been called
  const getNextNumber = (): number | null => {
    const available = [];
    for (let i = 1; i <= (room?.number_range || 25); i++) {
      if (!calledNumbersArray.includes(i)) {
        available.push(i);
      }
    }
    if (available.length === 0) return null;
    return available[Math.floor(Math.random() * available.length)];
  };

  const handleCallNumber = async () => {
    if (!room || isUpdating || room.status !== 'playing') return;

    // Check if all players are ready
    if (!allPlayersReady) {
      alert('All players must be ready before calling numbers!');
      return;
    }

    setIsUpdating(true);
    const nextNumber = getNextNumber();

    if (nextNumber === null) {
      alert('All numbers have been called!');
      setIsUpdating(false);
      return;
    }

    const { error } = await supabase
      .from('called_numbers')
      .insert({
        room_id: roomId,
        number: nextNumber,
      });

    if (error) {
      console.error('Error calling number:', error);
      fetchCalledNumbers();
    }
    setIsUpdating(false);
  };

  // Verify if bingo is valid
  const verifyBingo = (): boolean => {
    for (const num of markedNumbers) {
      if (!calledNumbersArray.includes(num)) {
        return false;
      }
    }
    return true;
  };

  const handleClaimBingo = async () => {
    if (!currentPlayer || !hasBingo || room?.status !== 'playing' || isUpdating) return;

    setVerifyingBingo(true);
    const isValid = verifyBingo();

    if (!isValid) {
      alert('Invalid Bingo! Some marked numbers were not called.');
      setVerifyingBingo(false);
      return;
    }

    try {
      setIsUpdating(true);
      await supabase
        .from('players')
        .update({ has_bingo: true })
        .eq('id', playerId);

      const { error } = await supabase
        .from('rooms')
        .update({
          status: 'finished',
          winner_name: playerName
        })
        .eq('id', roomId);

      if (error) {
        console.error('Error claiming bingo:', error);
      }
      setIsUpdating(false);
    } catch (error) {
      console.error('Error claiming bingo:', error);
      setIsUpdating(false);
    }
    setVerifyingBingo(false);
  };

  const handleLeave = () => {
    localStorage.removeItem('bingo_player_id');
    localStorage.removeItem('bingo_player_name');
    navigate('/');
  };

  const handlePlayAgain = async () => {
    if (!room || !isHost) return;

    setIsUpdating(true);

    try {
      // Delete all called numbers
      await supabase
        .from('called_numbers')
        .delete()
        .eq('room_id', roomId);

      // Update all players with empty cards and not ready
      for (const player of players) {
        await supabase
          .from('players')
          .update({
            card_numbers: Array(25).fill(0),
            marked_numbers: [],
            has_bingo: false,
            is_ready: false
          })
          .eq('id', player.id);
      }

      // Reset room status
      await supabase
        .from('rooms')
        .update({
          status: 'waiting',
          winner_name: null
        })
        .eq('id', roomId);

      setIsUpdating(false);
      setShowWinner(false);
      window.location.href = `/lobby/${roomId}`;
    } catch (error) {
      console.error('Error resetting game:', error);
      setIsUpdating(false);
      alert('Failed to reset game. Please try again.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-600 flex items-center justify-center">
        <div className="w-16 h-16 border-4 border-white border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!room || !currentPlayer) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-600 flex items-center justify-center p-4">
        <div className="bg-white rounded-xl p-8 text-center">
          <p className="text-gray-800 mb-4">Game not found or you have been removed.</p>
          <button
            onClick={handleLeave}
            className="px-6 py-2 bg-emerald-500 text-white rounded-lg"
          >
            Go Home
          </button>
        </div>
      </div>
    );
  }

  // Winner modal
  if (showWinner) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-600 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl shadow-2xl p-10 max-w-lg w-full text-center">
          <div className="inline-flex items-center justify-center w-24 h-24 bg-gradient-to-br from-amber-400 to-orange-500 rounded-full mb-6 shadow-xl">
            <Trophy className="w-12 h-12 text-white" />
          </div>
          <h1 className="text-4xl font-bold text-gray-800 mb-2">BINGO!</h1>
          <p className="text-2xl text-emerald-600 font-semibold mb-4">
            {room.winner_name} wins!
          </p>

          {players.filter(p => p.has_bingo).length > 0 && (
            <div className="mb-6">
              <button
                onClick={() => setShowBingoCard(!showBingoCard)}
                className="text-emerald-600 underline text-sm mb-4"
              >
                {showBingoCard ? 'Hide' : 'Show'} Winner's Card
              </button>

              {showBingoCard && players.filter(p => p.has_bingo).map(winner => {
                const wCard = winner.card_numbers
                  ? (Array.isArray(winner.card_numbers)
                      ? winner.card_numbers
                      : Object.values(winner.card_numbers) as number[])
                  : Array(25).fill(0);
                const wMarked = winner.marked_numbers
                  ? (Array.isArray(winner.marked_numbers)
                      ? winner.marked_numbers
                      : Object.values(winner.marked_numbers) as number[])
                  : [];

                return (
                  <div key={winner.id} className="mb-4">
                    <p className="text-sm text-gray-600 mb-2">{winner.name}'s winning card:</p>
                    <div className="grid grid-cols-5 gap-1 p-2 bg-gray-100 rounded-lg mx-auto max-w-xs">
                      {wCard.map((num, idx) => (
                        <div
                          key={idx}
                          className={`aspect-square flex items-center justify-center text-xs font-semibold rounded ${
                            wMarked.includes(num) ? 'bg-emerald-500 text-white' : 'bg-white text-gray-800'
                          }`}
                        >
                          {num !== 0 ? num : '-'}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {isHost ? (
            <button
              onClick={handlePlayAgain}
              disabled={isUpdating}
              className="w-full py-4 bg-gradient-to-r from-emerald-500 to-cyan-500 text-white font-bold rounded-xl shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <RotateCcw className="w-5 h-5" />
              Play Again
            </button>
          ) : (
            <div className="text-gray-500 mb-4">
              Waiting for host to start a new game...
            </div>
          )}
          <button
            onClick={handleLeave}
            className="w-full py-3 mt-3 bg-gray-100 text-gray-700 font-semibold rounded-xl hover:bg-gray-200 transition-colors"
          >
            Leave Game
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-600 p-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Users className="w-6 h-6 text-white" />
            <span className="text-white font-semibold">{players.length} players</span>
          </div>
          <div className="bg-white/20 backdrop-blur-sm px-4 py-2 rounded-xl">
            <span className="text-white font-medium">Room: {room.code}</span>
          </div>
          <button
            onClick={handleLeave}
            className="flex items-center gap-2 px-4 py-2 bg-white/20 backdrop-blur-sm text-white rounded-xl hover:bg-white/30 transition-colors"
          >
            <LogOut className="w-5 h-5" />
            Leave
          </button>
        </div>

        {/* Main game area */}
        <div className="grid lg:grid-cols-3 gap-4">
          {/* Left: Number calling area */}
          <div className="space-y-4">
            {/* Last called number display */}
            <div className="bg-white rounded-2xl shadow-lg p-6 text-center">
              <h3 className="text-sm font-semibold text-gray-500 mb-2">Last Called</h3>
              <div className={`text-6xl font-bold mb-2 ${
                lastCalledNumber ? 'text-emerald-600' : 'text-gray-300'
              }`}>
                {lastCalledNumber || '-'}
              </div>
              <p className="text-sm text-gray-500">
                {calledNumbers.length} / {room.number_range} called
              </p>
            </div>

            {/* Ready Status Banner */}
            <div className={`rounded-2xl shadow-lg p-4 ${
              allPlayersReady
                ? 'bg-emerald-100 border-2 border-emerald-500'
                : 'bg-amber-100 border-2 border-amber-500'
            }`}>
              <div className="flex items-center gap-2 mb-2">
                {allPlayersReady ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-amber-600" />
                )}
                <span className={`font-semibold ${
                  allPlayersReady ? 'text-emerald-700' : 'text-amber-700'
                }`}>
                  {allPlayersReady ? 'All Players Ready!' : 'Waiting for Players'}
                </span>
              </div>
              <div className="flex gap-1">
                {players.map(p => (
                  <div
                    key={p.id}
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold ${
                      p.is_ready
                        ? 'bg-emerald-500 text-white'
                        : 'bg-gray-300 text-gray-600'
                    }`}
                    title={`${p.name}: ${p.is_ready ? 'Ready' : 'Not Ready'}`}
                  >
                    {p.name.charAt(0).toUpperCase()}
                  </div>
                ))}
              </div>
              <p className="text-sm text-gray-600 mt-2">
                {readyCount} / {totalPlayers} ready
              </p>
            </div>

            {/* Call number button (host only) */}
            {isHost && room.status === 'playing' && (
              <button
                onClick={handleCallNumber}
                disabled={isUpdating || !allPlayersReady}
                className={`w-full py-4 font-bold rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 ${
                  allPlayersReady
                    ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-white hover:shadow-xl'
                    : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                }`}
              >
                {isUpdating ? (
                  <div className="w-6 h-6 border-3 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <Megaphone className="w-5 h-5" />
                    Call Next Number
                  </>
                )}
              </button>
            )}

            {/* Called numbers history */}
            <div className="bg-white rounded-2xl shadow-lg p-4">
              <h3 className="text-sm font-semibold text-gray-700 mb-3">Called Numbers</h3>
              <div className="grid grid-cols-5 gap-2 max-h-48 overflow-y-auto">
                {calledNumbersArray.map((num) => (
                  <div
                    key={num}
                    className={`text-center py-2 rounded-lg text-sm font-semibold ${
                      cardNumbers.includes(num) && markedNumbers.includes(num)
                        ? 'bg-emerald-500 text-white'
                        : cardNumbers.includes(num)
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {num}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Center: Player's bingo card */}
          <div className="lg:col-span-2">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-white">Your Card</h2>
                <p className="text-white/80 text-sm">{playerName}</p>
              </div>

              <div className="flex items-center gap-2">
                {/* Auto-mark toggle */}
                <label className="flex items-center gap-2 bg-white/20 backdrop-blur-sm px-3 py-2 rounded-xl cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoMark}
                    onChange={(e) => setAutoMark(e.target.checked)}
                    className="w-4 h-4 rounded"
                  />
                  <span className="text-white text-sm font-medium">Auto</span>
                </label>
              </div>
            </div>

            {/* Ready Button */}
            <div className="mb-3">
              <button
                onClick={handleToggleReady}
                disabled={isUpdating || !isCardComplete}
                className={`w-full py-3 font-bold rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 ${
                  currentPlayer.is_ready
                    ? 'bg-emerald-500 text-white'
                    : isCardComplete
                      ? 'bg-white text-gray-800 hover:bg-gray-100'
                      : 'bg-gray-200 text-gray-500 cursor-not-allowed'
                }`}
              >
                {currentPlayer.is_ready ? (
                  <>
                    <CheckCircle2 className="w-5 h-5" />
                    Ready! (Click to unready)
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-5 h-5" />
                    {isCardComplete ? 'Click When Ready' : `Fill Card First (${cardNumbers.filter(n => n !== 0).length}/25)`}
                  </>
                )}
              </button>
            </div>

            {/* Action buttons */}
            <div className="flex gap-2 mb-3">
              <button
                onClick={handleAutoFill}
                disabled={room.status !== 'playing' || isUpdating}
                className="flex-1 py-2 bg-gradient-to-r from-amber-400 to-orange-500 text-white font-semibold rounded-xl shadow-lg hover:shadow-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2 text-sm"
              >
                <Wand2 className="w-4 h-4" />
                Auto-Fill
              </button>
              <button
                onClick={handleClearCard}
                disabled={room.status !== 'playing' || isUpdating}
                className="px-4 py-2 bg-red-500 text-white font-semibold rounded-xl shadow-lg hover:bg-red-600 transition-colors disabled:opacity-50 text-sm"
              >
                Clear
              </button>
            </div>

            {/* Bingo Card Grid */}
            <div className="bg-white rounded-2xl shadow-lg overflow-hidden">
              <div className="grid grid-cols-5 bg-gradient-to-r from-emerald-500 to-cyan-500">
                {['B', 'I', 'N', 'G', 'O'].map((letter) => (
                  <div
                    key={letter}
                    className="text-center py-2 text-white font-bold text-xl"
                  >
                    {letter}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-5 gap-1 p-2 bg-gray-100">
                {cardNumbers.map((num, index) => {
                  const isMarked = markedNumbers.includes(num);
                  const isEmpty = num === 0;
                  const isSelected = selectedCell === index;
                  const wasCalled = num !== 0 && calledNumbersArray.includes(num);

                  return (
                    <div key={index} className="relative group">
                      <button
                        onClick={() => handleCellClick(index)}
                        disabled={room.status !== 'playing' || isUpdating}
                        className={`
                          aspect-square w-full flex items-center justify-center text-base font-semibold rounded-lg
                          transition-all duration-200
                          ${isMarked
                            ? 'bg-emerald-500 text-white scale-95 shadow-lg'
                            : isEmpty
                              ? 'bg-gray-200 text-gray-400 hover:bg-emerald-50'
                              : wasCalled
                                ? 'bg-amber-100 text-amber-700 hover:bg-amber-200 hover:scale-105 shadow'
                                : 'bg-white hover:bg-gray-50 text-gray-800 hover:scale-105 shadow'
                          }
                          ${isSelected ? 'ring-4 ring-amber-400' : ''}
                          ${(room.status !== 'playing' || isUpdating) ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'}
                        `}
                      >
                        {num !== 0 && <span>{num}</span>}
                        {isEmpty && !isSelected && <Plus className="w-5 h-5 text-gray-400" />}
                      </button>

                      {num !== 0 && !isMarked && room.status === 'playing' && !isUpdating && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveNumber(index);
                          }}
                          className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Number input */}
            {selectedCell !== null && (
              <div className="mt-3 p-3 bg-white rounded-xl shadow-lg">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Enter number (1-{room.number_range})
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={1}
                    max={room.number_range}
                    value={inputNumber}
                    onChange={(e) => setInputNumber(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddNumber()}
                    placeholder={`1-${room.number_range}`}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                    autoFocus
                  />
                  <button
                    onClick={handleAddNumber}
                    disabled={isUpdating}
                    className="px-4 py-2 bg-emerald-500 text-white font-semibold rounded-lg hover:bg-emerald-600 transition-colors disabled:opacity-50"
                  >
                    Add
                  </button>
                  <button
                    onClick={() => {
                      setSelectedCell(null);
                      setInputNumber('');
                    }}
                    className="px-4 py-2 bg-gray-200 text-gray-700 font-semibold rounded-lg hover:bg-gray-300 transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* Card stats */}
            <div className="mt-3 p-3 bg-white/10 backdrop-blur-sm rounded-xl text-white text-sm flex justify-between">
              <span>Numbers: {cardNumbers.filter(n => n !== 0).length}/25</span>
              <span>Marked: {markedNumbers.length}</span>
              <span className={`font-semibold ${currentPlayer.is_ready ? 'text-emerald-300' : 'text-amber-300'}`}>
                {currentPlayer.is_ready ? 'READY' : 'NOT READY'}
              </span>
            </div>

            {/* Bingo button */}
            {hasBingo && !currentPlayer.has_bingo && (
              <button
                onClick={handleClaimBingo}
                disabled={isUpdating || verifyingBingo}
                className="w-full mt-3 py-4 bg-gradient-to-r from-amber-400 to-orange-500 text-white font-bold text-lg rounded-xl shadow-lg hover:shadow-xl transition-all animate-pulse disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {verifyingBingo ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Verifying...
                  </>
                ) : (
                  <>
                    <Trophy className="w-5 h-5" />
                    BINGO! Claim Win
                  </>
                )}
              </button>
            )}

            {currentPlayer.has_bingo && (
              <div className="mt-3 py-3 bg-gradient-to-r from-emerald-400 to-cyan-500 text-white font-bold text-lg text-center rounded-xl shadow-lg">
                <Trophy className="inline w-5 h-5 mr-2" />
                You have BINGO!
              </div>
            )}
          </div>
        </div>

        {/* Players list */}
        <div className="mt-6 bg-white rounded-2xl shadow-lg p-4">
          <h3 className="font-semibold text-gray-700 mb-3">Players</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {players.map(player => {
              const pCard = player.card_numbers
                ? (Array.isArray(player.card_numbers)
                    ? player.card_numbers
                    : Object.values(player.card_numbers) as number[])
                : Array(25).fill(0);
              const pMarked = player.marked_numbers
                ? (Array.isArray(player.marked_numbers)
                    ? player.marked_numbers
                    : Object.values(player.marked_numbers) as number[])
                : [];

              return (
                <div
                  key={player.id}
                  className={`p-3 rounded-xl ${
                    player.id === playerId
                      ? 'bg-emerald-100 border-2 border-emerald-500'
                      : 'bg-gray-50'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className={`font-medium text-sm ${player.id === playerId ? 'text-emerald-700' : 'text-gray-700'}`}>
                      {player.name}
                      {player.id === playerId && ' (You)'}
                    </span>
                    <div className="flex items-center gap-1">
                      {player.is_ready && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      )}
                      {player.is_host && (
                        <span className="px-1.5 py-0.5 text-xs font-semibold bg-amber-100 text-amber-700 rounded">Host</span>
                      )}
                      {player.has_bingo && (
                        <Trophy className="w-4 h-4 text-amber-500" />
                      )}
                    </div>
                  </div>
                  <div className="text-xs text-gray-500 flex gap-3">
                    <span>Num: {pCard.filter((n: number) => n !== 0).length}/25</span>
                    <span>Marked: {pMarked.length}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

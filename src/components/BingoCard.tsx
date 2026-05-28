import { Plus, X } from 'lucide-react';

interface BingoCardProps {
  numbers: number[];
  markedNumbers: number[];
  onCellClick: (index: number) => void;
  onRemoveNumber: (index: number) => void;
  disabled?: boolean;
  selectedCell?: number | null;
  numberRange: number;
}

export function BingoCard({
  numbers,
  markedNumbers,
  onCellClick,
  onRemoveNumber,
  disabled,
  selectedCell,
  numberRange
}: BingoCardProps) {
  return (
    <div className="bg-white rounded-2xl shadow-lg overflow-hidden">
      {/* BINGO header */}
      <div className="grid grid-cols-5 bg-gradient-to-r from-emerald-500 to-cyan-500">
        {['B', 'I', 'N', 'G', 'O'].map((letter) => (
          <div
            key={letter}
            className="text-center py-3 text-white font-bold text-2xl"
          >
            {letter}
          </div>
        ))}
      </div>

      {/* Numbers grid */}
      <div className="grid grid-cols-5 gap-1 p-2 bg-gray-100">
        {numbers.map((num, index) => {
          const isMarked = markedNumbers.includes(num);
          const isEmpty = num === 0;
          const isSelected = selectedCell === index;

          return (
            <div key={index} className="relative group">
              <button
                onClick={() => !disabled && onCellClick(index)}
                disabled={disabled}
                className={`
                  aspect-square w-full flex items-center justify-center text-lg font-semibold rounded-lg
                  transition-all duration-200 transform
                  ${isMarked
                    ? 'bg-emerald-500 text-white scale-95 shadow-lg'
                    : isEmpty
                      ? 'bg-gray-200 text-gray-400 hover:bg-emerald-50'
                      : 'bg-white hover:bg-gray-50 text-gray-800 hover:scale-105 shadow'
                  }
                  ${isSelected ? 'ring-4 ring-amber-400' : ''}
                  ${disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}
                `}
              >
                {num !== 0 && (
                  <span className={isMarked ? 'animate-pulse' : ''}>
                    {num}
                  </span>
                )}
                {isEmpty && !isSelected && (
                  <Plus className="w-6 h-6 text-gray-400" />
                )}
              </button>

              {/* Remove button for filled cells */}
              {num !== 0 && !isMarked && !disabled && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveNumber(index);
                  }}
                  className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-xs"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface PlayerCardStatsProps {
  numbersOnCard: number;
  totalMarked: number;
}

export function PlayerCardStats({ numbersOnCard, totalMarked }: PlayerCardStatsProps) {
  return (
    <div className="mt-4 p-4 bg-white/10 backdrop-blur-sm rounded-xl text-white">
      <p className="text-sm">
        Numbers on card: {numbersOnCard}/25
      </p>
      <p className="text-sm">
        Marked: {totalMarked}
      </p>
    </div>
  );
}

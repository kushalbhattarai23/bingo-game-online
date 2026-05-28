// Generate a random bingo card with unique numbers
export function generateBingoCard(numberRange: number): number[] {
  const numbers: number[] = [];
  const maxNumber = numberRange === 25 ? 25 : 50;

  // Create array of possible numbers
  const availableNumbers = Array.from({ length: maxNumber }, (_, i) => i + 1);

  // Shuffle and pick 25 numbers for a 5x5 card
  for (let i = availableNumbers.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [availableNumbers[i], availableNumbers[j]] = [availableNumbers[j], availableNumbers[i]];
  }

  // Take first 25 numbers
  return availableNumbers.slice(0, 25);
}

// Check if a player has bingo
export function checkBingo(cardNumbers: number[], markedNumbers: number[]): boolean {
  // Convert card to 5x5 grid - only consider cells that have numbers
  const grid: boolean[][] = [];
  for (let row = 0; row < 5; row++) {
    grid[row] = [];
    for (let col = 0; col < 5; col++) {
      const num = cardNumbers[row * 5 + col];
      // Cell is marked if it has a number (not 0) and that number is in markedNumbers
      grid[row][col] = num !== 0 && markedNumbers.includes(num);
    }
  }

  // Check rows
  for (let row = 0; row < 5; row++) {
    if (grid[row].every(cell => cell)) return true;
  }

  // Check columns
  for (let col = 0; col < 5; col++) {
    if (grid.every(row => row[col])) return true;
  }

  // Check diagonals
  if (grid[0][0] && grid[1][1] && grid[2][2] && grid[3][3] && grid[4][4]) return true;
  if (grid[0][4] && grid[1][3] && grid[2][2] && grid[3][1] && grid[4][0]) return true;

  return false;
}

// Get the next random number to call
export function getNextNumber(
  numberRange: number,
  calledNumbers: number[]
): number | null {
  const maxNumber = numberRange === 25 ? 25 : 50;
  const availableNumbers = Array.from(
    { length: maxNumber },
    (_, i) => i + 1
  ).filter(n => !calledNumbers.includes(n));

  if (availableNumbers.length === 0) return null;

  const randomIndex = Math.floor(Math.random() * availableNumbers.length);
  return availableNumbers[randomIndex];
}

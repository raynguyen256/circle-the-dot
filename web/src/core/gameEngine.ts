export type Difficulty = 'easy' | 'hard'
export type CellState = 'empty' | 'blocked' | 'dot'
export type GameStatus = 'playing' | 'won' | 'lost'

export type Position = {
  row: number
  col: number
}

export type SpawnZone = {
  rowStart: number
  rowEnd: number
  colStart: number
  colEnd: number
}

export type BoardSize = 9 | 11

export type BoardConfig = {
  difficulty: Difficulty
  size: BoardSize
  initialBlockedMin: number
  initialBlockedMax: number
  spawnZone: SpawnZone
}

export type BoardCell = Position & {
  id: string
  isEdge: boolean
  state: CellState
}

export type GameSession = {
  blockedCount: number
  board: BoardCell[][]
  config: BoardConfig
  difficulty: Difficulty
  dotPosition: Position
  status: GameStatus
  stepCount: number
}

const EVEN_ROW_DIRS = [
  [-1, -1],
  [-1, 0],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
] as const

const ODD_ROW_DIRS = [
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, 0],
  [1, 1],
] as const

export function createBoardConfig(difficulty: Difficulty): BoardConfig {
  const size = difficulty === 'easy' ? 11 : 9
  const center = Math.floor(size / 2)

  return {
    difficulty,
    size,
    initialBlockedMin: 7,
    initialBlockedMax: 8,
    spawnZone: {
      rowStart: center - 1,
      rowEnd: center + 1,
      colStart: center - 1,
      colEnd: center + 1,
    },
  }
}

export function createSeededRandom(seed: number) {
  let value = seed >>> 0

  return () => {
    value += 0x6d2b79f5
    let t = value
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function createInitialGame(
  difficulty: Difficulty,
  random: () => number = Math.random,
): GameSession {
  const config = createBoardConfig(difficulty)

  for (let attempt = 0; attempt < 32; attempt += 1) {
    const board = createEmptyBoard(config)
    const dotPosition = pickRandomSpawn(config, random)
    setCellState(board, dotPosition, 'dot')

    const blockedCount = randomInt(config.initialBlockedMin, config.initialBlockedMax, random)
    seedBlockedCells(board, config, blockedCount, dotPosition, random)

    if (collectWalkableNeighbors(board, dotPosition).length === 0) {
      continue
    }

    if (!findShortestPathToEdge(board, dotPosition)) {
      continue
    }

    return {
      blockedCount,
      board,
      config,
      difficulty,
      dotPosition,
      status: 'playing',
      stepCount: 0,
    }
  }

  const fallbackBoard = createEmptyBoard(config)
  const fallbackDot = pickRandomSpawn(config, random)
  setCellState(fallbackBoard, fallbackDot, 'dot')

  return {
    blockedCount: config.initialBlockedMin,
    board: fallbackBoard,
    config,
    difficulty,
    dotPosition: fallbackDot,
    status: 'playing',
    stepCount: 0,
  }
}

export function playTurn(session: GameSession, target: Position): GameSession {
  if (session.status !== 'playing') {
    return session
  }

  const targetCell = session.board[target.row]?.[target.col]
  if (!targetCell || targetCell.state !== 'empty') {
    return session
  }

  const board = cloneBoard(session.board)
  setCellState(board, target, 'blocked')
  const nextStepCount = session.stepCount + 1

  if (collectWalkableNeighbors(board, session.dotPosition).length === 0) {
    return {
      ...session,
      board,
      status: 'won',
      stepCount: nextStepCount,
    }
  }

  const nextDotPosition = chooseDotMove(board, session.dotPosition)
  if (!nextDotPosition) {
    return {
      ...session,
      board,
      status: 'won',
      stepCount: nextStepCount,
    }
  }

  setCellState(board, session.dotPosition, 'empty')
  setCellState(board, nextDotPosition, 'dot')

  return {
    ...session,
    board,
    dotPosition: nextDotPosition,
    status: isEdgePosition(nextDotPosition, session.config.size) ? 'lost' : 'playing',
    stepCount: nextStepCount,
  }
}

export function collectWalkableNeighbors(board: BoardCell[][], position: Position): Position[] {
  return getNeighbors(position, board.length).filter(({ row, col }) => board[row][col].state === 'empty')
}

export function createPreviewGame(difficulty: Difficulty, seed: number): GameSession {
  return createInitialGame(difficulty, createSeededRandom(seed))
}

function createEmptyBoard(config: BoardConfig): BoardCell[][] {
  return Array.from({ length: config.size }, (_, row) =>
    Array.from({ length: config.size }, (_, col) => ({
      col,
      id: `${row}-${col}`,
      isEdge: isEdgePosition({ row, col }, config.size),
      row,
      state: 'empty' as const,
    })),
  )
}

function cloneBoard(board: BoardCell[][]): BoardCell[][] {
  return board.map((row) => row.map((cell) => ({ ...cell })))
}

function chooseDotMove(board: BoardCell[][], dotPosition: Position): Position | null {
  const candidates = collectWalkableNeighbors(board, dotPosition)
  if (candidates.length === 0) {
    return null
  }

  let bestCandidate: Position | null = null
  let bestPathLength = Number.POSITIVE_INFINITY
  let bestOpenSpace = -1

  for (const candidate of candidates) {
    const path = findShortestPathToEdge(board, candidate)
    const pathLength = path ? path.length : Number.POSITIVE_INFINITY
    const openSpace = measureOpenSpace(board, candidate)

    if (pathLength < bestPathLength) {
      bestCandidate = candidate
      bestPathLength = pathLength
      bestOpenSpace = openSpace
      continue
    }

    if (pathLength === bestPathLength && openSpace > bestOpenSpace) {
      bestCandidate = candidate
      bestOpenSpace = openSpace
    }
  }

  if (bestCandidate && bestPathLength !== Number.POSITIVE_INFINITY) {
    return bestCandidate
  }

  let fallbackCandidate: Position | null = null
  let fallbackSpace = -1

  for (const candidate of candidates) {
    const openSpace = measureOpenSpace(board, candidate)
    if (openSpace > fallbackSpace) {
      fallbackCandidate = candidate
      fallbackSpace = openSpace
    }
  }

  return fallbackCandidate
}

function findShortestPathToEdge(board: BoardCell[][], start: Position): Position[] | null {
  const startKey = positionKey(start)
  const queue: Position[] = [start]
  const visited = new Set<string>([startKey])
  const parent = new Map<string, Position | null>([[startKey, null]])

  while (queue.length > 0) {
    const current = queue.shift()!

    if (isEdgePosition(current, board.length)) {
      return rebuildPath(parent, current)
    }

    for (const neighbor of collectWalkableNeighbors(board, current)) {
      const key = positionKey(neighbor)
      if (visited.has(key)) {
        continue
      }

      visited.add(key)
      parent.set(key, current)
      queue.push(neighbor)
    }
  }

  return null
}

function rebuildPath(parent: Map<string, Position | null>, end: Position) {
  const path: Position[] = []
  let cursor: Position | null = end

  while (cursor) {
    path.push(cursor)
    cursor = parent.get(positionKey(cursor)) ?? null
  }

  return path.reverse()
}

function measureOpenSpace(board: BoardCell[][], start: Position) {
  const queue: Position[] = [start]
  const visited = new Set<string>([positionKey(start)])
  let count = 0

  while (queue.length > 0) {
    const current = queue.shift()!
    count += 1

    for (const neighbor of collectWalkableNeighbors(board, current)) {
      const key = positionKey(neighbor)
      if (visited.has(key)) {
        continue
      }

      visited.add(key)
      queue.push(neighbor)
    }
  }

  return count
}

function seedBlockedCells(
  board: BoardCell[][],
  config: BoardConfig,
  blockedCount: number,
  dotPosition: Position,
  random: () => number,
) {
  const candidates: Position[] = []

  for (let row = 0; row < config.size; row += 1) {
    for (let col = 0; col < config.size; col += 1) {
      const position = { row, col }
      if (samePosition(position, dotPosition)) {
        continue
      }

      if (isInSpawnZone(position, config.spawnZone)) {
        continue
      }

      candidates.push(position)
    }
  }

  shuffle(candidates, random)

  for (const position of candidates.slice(0, blockedCount)) {
    setCellState(board, position, 'blocked')
  }
}

function shuffle<T>(items: T[], random: () => number) {
  for (let index = items.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1))
    const value = items[index]
    items[index] = items[swapIndex]
    items[swapIndex] = value
  }
}

function pickRandomSpawn(config: BoardConfig, random: () => number): Position {
  const candidates: Position[] = []

  for (let row = config.spawnZone.rowStart; row <= config.spawnZone.rowEnd; row += 1) {
    for (let col = config.spawnZone.colStart; col <= config.spawnZone.colEnd; col += 1) {
      candidates.push({ row, col })
    }
  }

  return candidates[Math.floor(random() * candidates.length)]
}

function setCellState(board: BoardCell[][], position: Position, state: CellState) {
  board[position.row][position.col].state = state
}

function getNeighbors(position: Position, size: number): Position[] {
  const dirs = position.row % 2 === 0 ? EVEN_ROW_DIRS : ODD_ROW_DIRS
  const neighbors: Position[] = []

  for (const [rowDiff, colDiff] of dirs) {
    const row = position.row + rowDiff
    const col = position.col + colDiff

    if (row < 0 || col < 0 || row >= size || col >= size) {
      continue
    }

    neighbors.push({ row, col })
  }

  return neighbors
}

function samePosition(left: Position, right: Position) {
  return left.row === right.row && left.col === right.col
}

function isInSpawnZone(position: Position, spawnZone: SpawnZone) {
  return (
    position.row >= spawnZone.rowStart &&
    position.row <= spawnZone.rowEnd &&
    position.col >= spawnZone.colStart &&
    position.col <= spawnZone.colEnd
  )
}

function isEdgePosition(position: Position, size: number) {
  return position.row === 0 || position.col === 0 || position.row === size - 1 || position.col === size - 1
}

function randomInt(min: number, max: number, random: () => number) {
  return Math.floor(random() * (max - min + 1)) + min
}

function positionKey(position: Position) {
  return `${position.row}:${position.col}`
}

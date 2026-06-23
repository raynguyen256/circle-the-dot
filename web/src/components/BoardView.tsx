import type { BoardCell } from '../core/gameEngine'

type BoardViewProps = {
  board: BoardCell[][]
  cellSize: number | string
  disabled?: boolean
  interactive?: boolean
  onCellPress?: (row: number, col: number) => void
}

export function BoardView({ board, cellSize, disabled, interactive, onCellPress }: BoardViewProps) {
  const resolvedCellSize = typeof cellSize === 'number' ? `${cellSize}px` : cellSize

  return (
    <div className="board" style={{ ['--cell-size' as string]: resolvedCellSize }}>
      {board.map((row, rowIndex) => (
        <div key={`row-${rowIndex}`} className={`board__row ${rowIndex % 2 === 1 ? 'board__row--offset' : ''}`}>
          {row.map((cell) => {
            const isInteractive = interactive && cell.state === 'empty' && !disabled && onCellPress

            return (
              <button
                key={cell.id}
                type="button"
                className={`board__cell board__cell--${cell.state}`}
                disabled={!isInteractive}
                aria-label={buildCellLabel(cell)}
                onClick={() => onCellPress?.(cell.row, cell.col)}
              />
            )
          })}
        </div>
      ))}
    </div>
  )
}

function buildCellLabel(cell: BoardCell) {
  if (cell.state === 'dot') {
    return `Dot at row ${cell.row + 1}, column ${cell.col + 1}`
  }

  if (cell.state === 'blocked') {
    return `Blocked cell row ${cell.row + 1}, column ${cell.col + 1}`
  }

  return `Empty cell row ${cell.row + 1}, column ${cell.col + 1}`
}

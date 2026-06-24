import { startTransition, useState } from 'react'
import { BoardView } from './components/BoardView'
import { PrimaryButton, SecondaryButton } from './components/Buttons'
import { ModalCard } from './components/ModalCard'
import {
  createInitialGame,
  createPreviewGame,
  playTurn,
  type Difficulty,
  type GameSession,
} from './core/gameEngine'
import './App.css'

type Screen = 'home' | 'difficulty' | 'game'

type BestScores = Partial<Record<Difficulty, number>>
type HistoryEntry = {
  bestScores: BestScores
  session: GameSession
}

const STORAGE_KEY = 'circle-the-dot.web.best-scores.v1'
const MAX_UNDOS = 2
const UNDO_PROMPTS = [
  {
    confirmLabel: 'Yes just incident',
    message: 'I know this is just incident',
  },
  {
    confirmLabel: 'I Am Stupid',
    message: 'Now i know you are stupid',
  },
] as const
const HOME_PREVIEW = createPreviewGame('hard', 7)
const EASY_PREVIEW = createPreviewGame('easy', 11)
const HARD_PREVIEW = createPreviewGame('hard', 19)
const HOME_PREVIEW_CELL_SIZE = 'clamp(20px, 2.1vw, 28px)'
const HOWTO_CELL_SIZE = 'clamp(16px, 1.5vw, 20px)'
const EASY_PREVIEW_CELL_SIZE = 'clamp(12px, 1vw, 16px)'
const HARD_PREVIEW_CELL_SIZE = 'clamp(14px, 1.2vw, 18px)'

function App() {
  const [screen, setScreen] = useState<Screen>('home')
  const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty>('easy')
  const [session, setSession] = useState<GameSession | null>(null)
  const [howToOpen, setHowToOpen] = useState(false)
  const [bestScores, setBestScores] = useState<BestScores>(() => loadBestScores())
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [undosUsed, setUndosUsed] = useState(0)
  const [undoConfirmOpen, setUndoConfirmOpen] = useState(false)

  const undoRemaining = MAX_UNDOS - undosUsed
  const canUndo = undoRemaining > 0 && history.length > 0
  const undoPrompt = UNDO_PROMPTS[undosUsed]

  const resetUndoState = () => {
    setHistory([])
    setUndosUsed(0)
    setUndoConfirmOpen(false)
  }

  const startGame = (difficulty: Difficulty) => {
    startTransition(() => {
      setSelectedDifficulty(difficulty)
      setSession(createInitialGame(difficulty))
      resetUndoState()
      setScreen('game')
      setHowToOpen(false)
    })
  }

  const restartGame = () => {
    startTransition(() => {
      setSession(createInitialGame(selectedDifficulty))
      resetUndoState()
    })
  }

  const moveToDifficulty = () => {
    startTransition(() => {
      resetUndoState()
      setScreen('difficulty')
      setHowToOpen(false)
    })
  }

  const moveHome = () => {
    startTransition(() => {
      resetUndoState()
      setScreen('home')
      setHowToOpen(false)
      setSession(null)
    })
  }

  const handleCellPress = (row: number, col: number) => {
    if (!session) {
      return
    }

    const nextSession = playGameTurn(session, row, col)
    if (nextSession === session) {
      return
    }

    setHistory((previousHistory) => [...previousHistory, { bestScores, session }])
    setSession(nextSession)

    if (nextSession.status === 'won') {
      const currentBest = bestScores[nextSession.difficulty]
      if (currentBest === undefined || nextSession.stepCount < currentBest) {
        const nextScores = {
          ...bestScores,
          [nextSession.difficulty]: nextSession.stepCount,
        }

        setBestScores(nextScores)
        saveBestScores(nextScores)
      }
    }
  }

  const requestUndo = () => {
    if (!canUndo || !undoPrompt) {
      return
    }

    setUndoConfirmOpen(true)
  }

  const cancelUndo = () => {
    setUndoConfirmOpen(false)
  }

  const confirmUndo = () => {
    const previousState = history.at(-1)
    if (!previousState || !undoPrompt) {
      setUndoConfirmOpen(false)
      return
    }

    startTransition(() => {
      setHistory((currentHistory) => currentHistory.slice(0, -1))
      setSession(previousState.session)
      setBestScores(previousState.bestScores)
      saveBestScores(previousState.bestScores)
      setUndosUsed((currentCount) => currentCount + 1)
      setUndoConfirmOpen(false)
    })
  }

  return (
    <main className="app-shell">
      <section className="hero-shell">
        <div className="hero-copy">
          <h1 className="headline">Circle The Dot</h1>
        </div>

        <div className="app-stage">
          {screen === 'home' ? (
            <HomeScreen
              bestScores={bestScores}
              board={HOME_PREVIEW.board}
              howToOpen={howToOpen}
              onCloseHowTo={() => setHowToOpen(false)}
              onOpenHowTo={() => setHowToOpen(true)}
              onPlay={() => startTransition(() => setScreen('difficulty'))}
            />
          ) : null}

          {screen === 'difficulty' ? (
            <DifficultyScreen
              selectedDifficulty={selectedDifficulty}
              onBack={moveHome}
              onChangeDifficulty={setSelectedDifficulty}
              onStart={startGame}
            />
          ) : null}

          {screen === 'game' && session ? (
            <GameScreen
              bestScore={bestScores[session.difficulty]}
              canUndo={canUndo}
              howToOpen={howToOpen}
              onBack={moveHome}
              onCellPress={handleCellPress}
              onChangeLevel={moveToDifficulty}
              onCloseHowTo={() => setHowToOpen(false)}
              onOpenHowTo={() => setHowToOpen(true)}
              onRestart={restartGame}
              onUndoCancel={cancelUndo}
              onUndoConfirm={confirmUndo}
              onUndoRequest={requestUndo}
              session={session}
              undoConfirmOpen={undoConfirmOpen}
              undoPrompt={undoPrompt}
              undoRemaining={undoRemaining}
            />
          ) : null}
        </div>
      </section>
    </main>
  )
}

function HomeScreen({
  bestScores,
  board,
  howToOpen,
  onCloseHowTo,
  onOpenHowTo,
  onPlay,
}: {
  bestScores: BestScores
  board: GameSession['board']
  howToOpen: boolean
  onCloseHowTo: () => void
  onOpenHowTo: () => void
  onPlay: () => void
}) {
  return (
    <div className="phone-frame">
      <div className="screen screen--home">
        <div className="home-layout">
          <div className="home-copy-block">
            <div className="screen-label">Start</div>
            <p className="screen-copy screen-copy--lead">
              Surround the blue dot before it escapes. Choose a difficulty and trap it in as few steps as possible.
            </p>

            <div className="home-meta-grid" aria-label="Game overview">
              <div className="info-card">
                <strong>Boards</strong>
                <span>11x11 easy and 9x9 hard</span>
              </div>
              <div className="info-card">
                <strong>Goal</strong>
                <span>Cut every route before the dot reaches the edge</span>
              </div>
            </div>

            <div className="best-score-strip" aria-label="Best scores">
              <div>
                <strong>Easy</strong>
                <span>{bestScores.easy ?? '—'}</span>
              </div>
              <div>
                <strong>Hard</strong>
                <span>{bestScores.hard ?? '—'}</span>
              </div>
            </div>

            <div className="stack-actions stack-actions--compact">
              <PrimaryButton fullWidth onClick={onPlay}>
                Play
              </PrimaryButton>
              <SecondaryButton fullWidth onClick={onOpenHowTo}>
                How To
              </SecondaryButton>
            </div>
          </div>

          <div className="home-preview-block">
            <div className="board-card board-card--hero">
              <BoardView board={board} cellSize={HOME_PREVIEW_CELL_SIZE} />
            </div>
            <p className="screen-copy">
              Classic trap puzzle, rebuilt for the web with a full-size board and responsive controls.
            </p>
          </div>
        </div>

        {howToOpen ? (
          <Overlay>
            <ModalCard
              eyebrow="How To"
              title="How To Play"
              actions={<PrimaryButton fullWidth onClick={onCloseHowTo}>Got It</PrimaryButton>}
            >
              <div className="howto-board">
                <BoardView board={HOME_PREVIEW.board} cellSize={HOWTO_CELL_SIZE} />
              </div>
              <ol className="rule-list">
                <li>Tap empty cells to place orange blockers.</li>
                <li>After each move, the blue dot moves one step.</li>
                <li>If the dot reaches the edge, you lose. If it gets trapped, you win.</li>
              </ol>
            </ModalCard>
          </Overlay>
        ) : null}
      </div>
    </div>
  )
}

function DifficultyScreen({
  selectedDifficulty,
  onBack,
  onChangeDifficulty,
  onStart,
}: {
  selectedDifficulty: Difficulty
  onBack: () => void
  onChangeDifficulty: (difficulty: Difficulty) => void
  onStart: (difficulty: Difficulty) => void
}) {
  return (
    <div className="phone-frame">
      <div className="screen screen--difficulty">
        <div className="screen-header">
          <button className="icon-chip" type="button" onClick={onBack} aria-label="Back to home">
            ←
          </button>
          <div className="screen-label screen-label--center">Choose A Level</div>
          <div className="icon-chip icon-chip--ghost" aria-hidden="true" />
        </div>

        <div className="difficulty-grid">
          <DifficultyCard
            board={EASY_PREVIEW.board}
            boardSize={11}
            description="11x11 board. More space to trap the dot."
            difficulty="easy"
            selected={selectedDifficulty === 'easy'}
            onClick={() => onChangeDifficulty('easy')}
          />
          <DifficultyCard
            board={HARD_PREVIEW.board}
            boardSize={9}
            description="9x9 board. Less room, faster decisions."
            difficulty="hard"
            selected={selectedDifficulty === 'hard'}
            onClick={() => onChangeDifficulty('hard')}
          />
        </div>

        <div className="difficulty-footer">
          <PrimaryButton fullWidth onClick={() => onStart(selectedDifficulty)}>
            Start {selectedDifficulty}
          </PrimaryButton>
        </div>
      </div>
    </div>
  )
}

function DifficultyCard({
  board,
  boardSize,
  description,
  difficulty,
  onClick,
  selected,
}: {
  board: GameSession['board']
  boardSize: 9 | 11
  description: string
  difficulty: Difficulty
  onClick: () => void
  selected: boolean
}) {
  const previewCellSize = boardSize === 11 ? EASY_PREVIEW_CELL_SIZE : HARD_PREVIEW_CELL_SIZE

  return (
    <button
      type="button"
      className={`difficulty-card ${selected ? 'difficulty-card--selected' : ''}`}
      onClick={onClick}
    >
      <div className="difficulty-card__top">
        <span className="difficulty-card__title">{difficulty}</span>
        <span className="difficulty-card__tag">{boardSize}x{boardSize}</span>
      </div>
      <div className="difficulty-card__preview">
        <BoardView board={board} cellSize={previewCellSize} />
      </div>
      <p className="difficulty-card__copy">{description}</p>
    </button>
  )
}

function GameScreen({
  bestScore,
  canUndo,
  howToOpen,
  onBack,
  onCellPress,
  onChangeLevel,
  onCloseHowTo,
  onOpenHowTo,
  onRestart,
  onUndoCancel,
  onUndoConfirm,
  onUndoRequest,
  session,
  undoConfirmOpen,
  undoPrompt,
  undoRemaining,
}: {
  bestScore?: number
  canUndo: boolean
  howToOpen: boolean
  onBack: () => void
  onCellPress: (row: number, col: number) => void
  onChangeLevel: () => void
  onCloseHowTo: () => void
  onOpenHowTo: () => void
  onRestart: () => void
  onUndoCancel: () => void
  onUndoConfirm: () => void
  onUndoRequest: () => void
  session: GameSession
  undoConfirmOpen: boolean
  undoPrompt?: (typeof UNDO_PROMPTS)[number]
  undoRemaining: number
}) {
  const boardSize = session.config.size
  const boardCellSize = boardSize === 11 ? 'clamp(24px, 2vw, 34px)' : 'clamp(30px, 2.5vw, 42px)'
  const undoLabel = `Undo (${undoRemaining} left)`

  return (
    <div className="phone-frame">
      <div className="screen screen--game">
        <div className="game-layout">
          <div className="game-main">
            <div className="hud">
              <button className="icon-chip" type="button" onClick={onBack} aria-label="Go to home">
                ←
              </button>
              <div className="difficulty-chip">
                {session.difficulty} · {boardSize}x{boardSize}
              </div>
              <div className="step-chip">
                <strong>Steps</strong>
                <span>{session.stepCount}</span>
              </div>
            </div>

            <div
              className={`board-card board-card--game ${boardSize === 11 ? 'board-card--easy' : 'board-card--hard'}`}
            >
              <BoardView
                board={session.board}
                cellSize={boardCellSize}
                disabled={session.status !== 'playing' || howToOpen}
                interactive
                onCellPress={onCellPress}
              />
            </div>
          </div>

          <aside className="game-sidebar">
            <div className="best-inline">
              <strong>Best</strong>
              <span>{bestScore ?? '—'}</span>
            </div>
            <div className="sidebar-card">
              <div className="sidebar-card__eyebrow">Objective</div>
              <p className="modal-body">
                Place orange blockers to trap the blue dot before it reaches any edge cell.
              </p>
            </div>
            <div className="hud-actions">
              <SecondaryButton fullWidth onClick={onRestart}>Restart</SecondaryButton>
              <SecondaryButton fullWidth disabled={!canUndo} onClick={onUndoRequest}>
                {undoLabel}
              </SecondaryButton>
              <SecondaryButton fullWidth onClick={onOpenHowTo}>How To</SecondaryButton>
            </div>
          </aside>
        </div>

        {howToOpen ? (
          <Overlay>
            <ModalCard
              eyebrow="How To"
              title="How To Play"
              actions={<PrimaryButton fullWidth onClick={onCloseHowTo}>Got It</PrimaryButton>}
            >
              <div className="howto-board">
                <BoardView board={HOME_PREVIEW.board} cellSize={HOWTO_CELL_SIZE} />
              </div>
              <ol className="rule-list">
                <li>Tap empty cells to place orange blockers.</li>
                <li>After each move, the blue dot moves one step.</li>
                <li>If the dot reaches the edge, you lose. If it gets trapped, you win.</li>
              </ol>
            </ModalCard>
          </Overlay>
        ) : null}

        {session.status !== 'playing' ? (
          <Overlay>
            <ModalCard
              eyebrow={session.status === 'won' ? 'Round Won' : 'Round Lost'}
              title={session.status === 'won' ? 'You Caught It' : 'The Dot Escaped'}
              actions={
                <>
                  <PrimaryButton fullWidth onClick={onRestart}>
                    {session.status === 'won' ? 'Play Again' : 'Try Again'}
                  </PrimaryButton>
                  <SecondaryButton fullWidth disabled={!canUndo} onClick={onUndoRequest}>
                    {undoLabel}
                  </SecondaryButton>
                  <SecondaryButton fullWidth onClick={onChangeLevel}>
                    Change Level
                  </SecondaryButton>
                </>
              }
            >
              <div className="result-metric">
                <strong>Steps</strong>
                <span>{session.stepCount}</span>
              </div>
              <p className="modal-body">
                {session.status === 'won'
                  ? 'Tight trap, clean finish. Try to beat your best step count next round.'
                  : 'The dot found the edge. Switch routes or try the larger board to learn the flow.'}
              </p>
            </ModalCard>
          </Overlay>
        ) : null}

        {undoConfirmOpen && undoPrompt ? (
          <Overlay>
            <ModalCard
              eyebrow={`Undo ${MAX_UNDOS - undoRemaining + 1}`}
              title="Undo Move"
              actions={
                <>
                  <PrimaryButton fullWidth onClick={onUndoConfirm}>
                    {undoPrompt.confirmLabel}
                  </PrimaryButton>
                  <SecondaryButton fullWidth onClick={onUndoCancel}>
                    Keep Playing
                  </SecondaryButton>
                </>
              }
            >
              <p className="modal-body">{undoPrompt.message}</p>
            </ModalCard>
          </Overlay>
        ) : null}
      </div>
    </div>
  )
}

function Overlay({ children }: { children: React.ReactNode }) {
  return <div className="overlay">{children}</div>
}

function playGameTurn(session: GameSession, row: number, col: number) {
  return playTurn(session, { row, col })
}

function loadBestScores(): BestScores {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return {}
    }

    return JSON.parse(raw) as BestScores
  } catch {
    return {}
  }
}

function saveBestScores(scores: BestScores) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(scores))
}

export default App

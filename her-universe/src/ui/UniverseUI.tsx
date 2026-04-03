import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { INITIAL_CAMERA, useUniverse } from '../UniverseContext'

const HEART_MESSAGES = [
  'If you feel sad… I am here.',
  'If you miss me… look at the stars.',
  'If you need strength… you already have it.',
]

const HEART_OPTIONS = ['If you feel sad', 'If you miss me', 'If you need motivation']

const SECRET_LINES = [
  'This universe was built for you.',
  'Every orbit, a quiet reminder that you matter.',
  'Happy birthday — with all my love.',
]

export function UniverseUI() {
  const {
    selectedId,
    setSelectedId,
    controlsRef,
    setIsCinematic,
    isCinematic,
    activeMemoryId,
    closeMemoryView,
    addMemory,
    memories,
  } = useUniverse()
  const [tasks, setTasks] = useState<{ id: string; text: string; done: boolean }[]>([
    { id: '1', text: 'Morning light, soft routine', done: false },
  ])
  const [taskInput, setTaskInput] = useState('')
  const [heartIndex, setHeartIndex] = useState(0)
  const [secretLine, setSecretLine] = useState(0)

  const close = useCallback(async () => {
    const c = controlsRef.current
    if (c) {
      await c.setLookAt(
        INITIAL_CAMERA.position[0],
        INITIAL_CAMERA.position[1],
        INITIAL_CAMERA.position[2],
        INITIAL_CAMERA.target[0],
        INITIAL_CAMERA.target[1],
        INITIAL_CAMERA.target[2],
        true,
      )
    }
    setSelectedId(null)
    setIsCinematic(false)
    closeMemoryView()
    setHeartIndex(0)
    setSecretLine(0)
  }, [controlsRef, setSelectedId, setIsCinematic, closeMemoryView])

  const dim = selectedId !== null
  const showPlanetUI = selectedId !== null && !isCinematic

  return (
    <>
      <motion.div
        className="universe-dim"
        initial={false}
        animate={{ opacity: dim ? 0.42 : 0 }}
        transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
        style={{ pointerEvents: dim ? 'auto' : 'none' }}
        onClick={() => close()}
      />

      <AnimatePresence>
        {showPlanetUI && selectedId === 'earth' && (
          <EarthPanel
            key="earth"
            onClose={close}
            tasks={tasks}
            setTasks={setTasks}
            taskInput={taskInput}
            setTaskInput={setTaskInput}
          />
        )}
        {selectedId === 'memory' && (showPlanetUI || activeMemoryId !== null) && (
          <MemoryPanel
            key="memory"
            onClose={close}
            showFull={activeMemoryId !== null}
            memories={memories}
            activeMemoryId={activeMemoryId}
            onCloseFull={closeMemoryView}
            onAddMemory={addMemory}
          />
        )}
        {showPlanetUI && selectedId === 'heart' && (
          <HeartPanel key="heart" onClose={close} index={heartIndex} setIndex={setHeartIndex} />
        )}
        {showPlanetUI && selectedId === 'entertainment' && <EntertainmentPanel key="ent" onClose={close} />}
        {showPlanetUI && selectedId === 'secret' && (
          <SecretPanel key="secret" onClose={close} lineIndex={secretLine} setLineIndex={setSecretLine} />
        )}
      </AnimatePresence>

      <ShootingStar />
    </>
  )
}

function PanelShell({
  children,
  title,
  onClose,
}: {
  children: ReactNode
  title: string
  onClose: () => void
}) {
  return (
    <motion.div
      className="glass-panel"
      role="dialog"
      aria-modal="true"
      initial={{ opacity: 0, y: 28, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 16, scale: 0.98 }}
      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
      onClick={(e) => e.stopPropagation()}
    >
      <header className="glass-panel__head">
        <h2>{title}</h2>
        <button type="button" className="glass-panel__close" onClick={onClose} aria-label="Close">
          ✕
        </button>
      </header>
      <div className="glass-panel__body">{children}</div>
    </motion.div>
  )
}

function EarthPanel({
  onClose,
  tasks,
  setTasks,
  taskInput,
  setTaskInput,
}: {
  onClose: () => void
  tasks: { id: string; text: string; done: boolean }[]
  setTasks: React.Dispatch<React.SetStateAction<{ id: string; text: string; done: boolean }[]>>
  taskInput: string
  setTaskInput: (s: string) => void
}) {
  const [focusMode, setFocusMode] = useState(false)
  const today = useMemo(() => {
    try {
      return new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })
    } catch {
      return 'Today'
    }
  }, [])

  const visibleTasks = focusMode ? tasks.filter((t) => !t.done).slice(0, 1) : tasks

  return (
    <div className="panel-anchor">
      <PanelShell title="Study & routine" onClose={onClose}>
        <p className="panel-lead">Soft daily rhythm — add what matters today.</p>
        <div className="earth-schedule">
          <span className="earth-schedule__label">{today}</span>
          <span className="earth-schedule__text">Morning light • One small intention • Quiet breath</span>
        </div>
        <div className="task-row">
          <input
            className="task-input"
            placeholder="New intention…"
            value={taskInput}
            onChange={(e) => setTaskInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && taskInput.trim()) {
                setTasks((t) => [
                  ...t,
                  { id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `t-${Date.now()}`, text: taskInput.trim(), done: false },
                ])
                setTaskInput('')
              }
            }}
          />
        </div>
        <button type="button" className="earth-focus" onClick={() => setFocusMode((v) => !v)}>
          {focusMode ? 'Exit focus mode' : 'Focus mode'}
        </button>
        <ul className="task-list">
          {visibleTasks.map((t) => (
            <motion.li
              key={t.id}
              className={t.done ? 'done' : ''}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
            >
              <button type="button" className="task-check" onClick={() => setTasks((list) => list.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))}>
                {t.done ? '◉' : '○'}
              </button>
              <span>{t.text}</span>
            </motion.li>
          ))}
        </ul>
      </PanelShell>
    </div>
  )
}

function MemoryPanel({
  onClose,
  showFull,
  memories,
  activeMemoryId,
  onCloseFull,
  onAddMemory,
}: {
  onClose: () => void
  showFull: boolean
  memories: { id: string; date: string; message: string; imageDataUrl?: string; isSpecial?: boolean }[]
  activeMemoryId: string | null
  onCloseFull: () => void
  onAddMemory: (memory: { date: string; message: string; imageDataUrl?: string; isSpecial?: boolean }) => void
}) {
  const active = useMemo(() => memories.find((m) => m.id === activeMemoryId) ?? null, [activeMemoryId, memories])

  const [addOpen, setAddOpen] = useState(false)
  const [newDate, setNewDate] = useState('')
  const [newMessage, setNewMessage] = useState('')
  const [newImageUrl, setNewImageUrl] = useState<string | undefined>(undefined)

  const resetForm = () => {
    setNewDate('')
    setNewMessage('')
    setNewImageUrl(undefined)
  }

  return (
    <>
      {showFull && active ? (
        <motion.div
          className="memory-full"
          role="dialog"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.99 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          onClick={(e) => e.stopPropagation()}
        >
          <button type="button" className="memory-full__close" onClick={onCloseFull} aria-label="Close memory view">
            ✕
          </button>
          <div className="memory-full__glow" />
          <div className="memory-full__card">
            <div className="memory-full__placeholder">
              {active.imageDataUrl ? <img className="memory-full__img" src={active.imageDataUrl} alt="Memory" /> : null}
            </div>
            <div className="memory-full__meta">
              {active.isSpecial ? <div className="memory-full__badge">Special star</div> : null}
              <p className="memory-full__date">{active.date}</p>
            </div>
            <p className="memory-full__msg">{active.message}</p>

            <button type="button" className="memory-full__add" onClick={() => setAddOpen(true)}>
              Add another memory
            </button>
          </div>
        </motion.div>
      ) : (
        <div className="panel-anchor">
          <motion.div
            className="glass-panel"
            role="dialog"
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.99 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <header className="glass-panel__head">
              <h2>Memory Galaxy</h2>
              <button type="button" className="glass-panel__close" onClick={onClose} aria-label="Close">
                ✕
              </button>
            </header>
            <div className="glass-panel__body">
              <p className="panel-lead">Each glowing star is a memory. Tap one to enter its world.</p>
              <div className="mem-actions">
                <button type="button" className="mem-primary" onClick={() => setAddOpen(true)}>
                  Add memory
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      <AnimatePresence>
        {addOpen ? (
          <motion.div
            className="memory-add"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            onClick={() => setAddOpen(false)}
          >
            <motion.div
              className="memory-add__card"
              initial={{ scale: 0.98, y: 8 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.99, y: 8 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="memory-add__head">
                <h3 className="memory-add__title">Add a memory</h3>
                <button
                  type="button"
                  className="memory-add__close"
                  onClick={() => {
                    setAddOpen(false)
                    resetForm()
                  }}
                  aria-label="Close"
                >
                  ✕
                </button>
              </div>

              <label className="memory-add__label">
                Date
                <input className="memory-add__input" value={newDate} onChange={(e) => setNewDate(e.target.value)} placeholder="e.g. 2026-04-03" />
              </label>

              <label className="memory-add__label">
                Message
                <textarea
                  className="memory-add__textarea"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="A short emotional note…"
                />
              </label>

              <label className="memory-add__label">
                Photo (optional)
                <input
                  className="memory-add__input"
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (!f) return
                    const reader = new FileReader()
                    reader.onload = () => setNewImageUrl(typeof reader.result === 'string' ? reader.result : undefined)
                    reader.readAsDataURL(f)
                  }}
                />
              </label>

              <div className="memory-add__actions">
                <button
                  type="button"
                  className="memory-add__submit"
                  onClick={() => {
                    if (!newDate.trim() || !newMessage.trim()) return
                    onAddMemory({ date: newDate.trim(), message: newMessage.trim(), imageDataUrl: newImageUrl })
                    setAddOpen(false)
                    resetForm()
                  }}
                >
                  Save
                </button>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  )
}

function HeartPanel({
  onClose,
  index,
  setIndex,
}: {
  onClose: () => void
  index: number
  setIndex: (n: number) => void
}) {
  return (
    <div className="panel-anchor">
      <PanelShell title="For you" onClose={onClose}>
        <AnimatePresence mode="wait">
          <motion.p
            key={index}
            className="heart-line"
            initial={{ opacity: 0, filter: 'blur(6px)' }}
            animate={{ opacity: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, filter: 'blur(4px)' }}
            transition={{ duration: 1.1 }}
          >
            {HEART_MESSAGES[index]}
          </motion.p>
        </AnimatePresence>
        <div className="heart-options">
          {HEART_OPTIONS.map((opt, i) => (
            <button key={opt} type="button" className="heart-option" onClick={() => setIndex(i)} aria-pressed={i === index}>
              {opt}
            </button>
          ))}
        </div>
      </PanelShell>
    </div>
  )
}

function EntertainmentPanel({ onClose }: { onClose: () => void }) {
  const links = [
    { label: 'Pinterest', href: 'https://pinterest.com' },
    { label: 'Netflix', href: 'https://netflix.com' },
    { label: 'YouTube', href: 'https://youtube.com' },
  ]
  return (
    <div className="panel-anchor panel-anchor--wide">
      <PanelShell title="Quiet corners" onClose={onClose}>
        <p className="panel-lead">Float to something cozy — no rush.</p>
        <div className="ent-grid">
          {links.map((l, i) => (
            <motion.a
              key={l.label}
              href={l.href}
              target="_blank"
              rel="noreferrer"
              className="ent-btn"
              style={{ animationDelay: `${i * 0.35}s` }}
              whileHover={{ scale: 1.03 }}
              transition={{ duration: 0.35 }}
            >
              {l.label}
            </motion.a>
          ))}
        </div>
      </PanelShell>
    </div>
  )
}

function SecretPanel({
  onClose,
  lineIndex,
  setLineIndex,
}: {
  onClose: () => void
  lineIndex: number
  setLineIndex: (n: number) => void
}) {
  return (
    <motion.div
      className="secret-layer"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 1.2 }}
      onClick={(e) => e.stopPropagation()}
    >
      <button type="button" className="memory-full__close" onClick={onClose} aria-label="Close">
        ✕
      </button>
      <div className="secret-lines">
        {SECRET_LINES.slice(0, lineIndex + 1).map((line, i) => (
          <motion.p
            key={i}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.9, duration: 1 }}
            className="secret-line"
          >
            {line}
          </motion.p>
        ))}
      </div>
      {lineIndex < SECRET_LINES.length - 1 && (
        <button type="button" className="heart-next secret-more" onClick={() => setLineIndex(lineIndex + 1)}>
          Continue
        </button>
      )}
    </motion.div>
  )
}

function ShootingStar() {
  return <div className="shooting-star" aria-hidden />
}

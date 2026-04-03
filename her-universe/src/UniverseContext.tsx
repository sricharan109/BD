/* eslint-disable react-refresh/only-export-components -- context + hooks module */
import CameraControls from 'camera-controls'
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'

export type PlanetId = 'earth' | 'heart' | 'memory' | 'entertainment' | 'secret'

export const INITIAL_CAMERA = {
  position: [1.35, 0.62, 8.2] as [number, number, number],
  target: [0, 0, 0] as [number, number, number],
}

export type MemoryItem = {
  id: string
  date: string // YYYY-MM-DD or any friendly date string
  message: string
  imageDataUrl?: string
  isSpecial?: boolean
}

type UniverseContextValue = {
  selectedId: PlanetId | null
  setSelectedId: (id: PlanetId | null) => void
  hoveredId: PlanetId | null
  setHoveredId: (id: PlanetId | null) => void
  controlsRef: RefObject<InstanceType<typeof CameraControls> | null>
  isCinematic: boolean
  setIsCinematic: (v: boolean) => void
  hasEnteredUniverse: boolean
  setHasEnteredUniverse: (v: boolean) => void
  isWormholeWarping: boolean
  setIsWormholeWarping: (v: boolean) => void

  memories: MemoryItem[]
  activeMemoryId: string | null
  openMemory: (memoryId: string) => void
  closeMemoryView: () => void
  addMemory: (memory: Omit<MemoryItem, 'id' | 'isSpecial'> & { isSpecial?: boolean }) => void

  isSecretUnlocked: boolean
}

const UniverseContext = createContext<UniverseContextValue | null>(null)

export function UniverseProvider({ children }: { children: ReactNode }) {
  const [selectedId, setSelectedId] = useState<PlanetId | null>(null)
  const [hoveredId, setHoveredId] = useState<PlanetId | null>(null)
  const [isCinematic, setIsCinematic] = useState(false)
  const [hasEnteredUniverse, setHasEnteredUniverse] = useState(false)
  const [isWormholeWarping, setIsWormholeWarping] = useState(false)
  const controlsRef = useRef<InstanceType<typeof CameraControls> | null>(null)

  const defaultMemories: MemoryItem[] = useMemo(
    () => [
      {
        id: 'mem-special',
        date: 'A special day',
        message: 'A deeper message lives here… the one you only feel when you look closely.',
        isSpecial: true,
      },
      { id: 'mem-1', date: 'Yesterday', message: 'A small moment, held gently. You matter.', isSpecial: true },
      { id: 'mem-2', date: 'Last week', message: 'We kept going. That is already magic.', isSpecial: true },
      { id: 'mem-3', date: 'A while ago', message: 'Even quiet days can shine.' },
    ],
    [],
  )

  const [memories, setMemories] = useState<MemoryItem[]>(defaultMemories)
  const [activeMemoryId, setActiveMemoryId] = useState<string | null>(null)

  const [isSecretUnlocked, setIsSecretUnlocked] = useState(false)

  // Load/save memories so the gift feels "yours" over time.
  useEffect(() => {
    try {
      const raw = localStorage.getItem('her-universe-memories')
      if (!raw) return
      const parsed = JSON.parse(raw) as MemoryItem[]
      if (Array.isArray(parsed) && parsed.length > 0) setMemories(parsed)
    } catch {
      // ignore storage errors (private mode, etc.)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem('her-universe-memories', JSON.stringify(memories))
    } catch {
      // ignore
    }
  }, [memories])

  useEffect(() => {
    if (!hasEnteredUniverse) return
    // Time-based unlock for the GF gift: gently appears later.
    const t = window.setTimeout(() => setIsSecretUnlocked(true), 18000)
    return () => window.clearTimeout(t)
  }, [hasEnteredUniverse])

  const value = useMemo(
    () => ({
      selectedId,
      setSelectedId,
      hoveredId,
      setHoveredId,
      controlsRef,
      isCinematic,
      setIsCinematic,
      hasEnteredUniverse,
      setHasEnteredUniverse,
      isWormholeWarping,
      setIsWormholeWarping,
      memories,
      activeMemoryId,
      openMemory: (memoryId: string) => {
        setSelectedId('memory')
        setActiveMemoryId(memoryId)
      },
      closeMemoryView: () => {
        setActiveMemoryId(null)
      },
      addMemory: (memory: Omit<MemoryItem, 'id' | 'isSpecial'> & { isSpecial?: boolean }) => {
        const id = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `mem-${Date.now()}`
        setMemories((prev) => [
          ...prev,
          {
            id,
            date: memory.date,
            message: memory.message,
            imageDataUrl: memory.imageDataUrl,
            isSpecial: memory.isSpecial,
          },
        ])
      },
      isSecretUnlocked,
    }),
    [selectedId, hoveredId, isCinematic, hasEnteredUniverse, isWormholeWarping, memories, activeMemoryId, isSecretUnlocked],
  )

  return <UniverseContext.Provider value={value}>{children}</UniverseContext.Provider>
}

export function useUniverse() {
  const ctx = useContext(UniverseContext)
  if (!ctx) throw new Error('useUniverse must be used within UniverseProvider')
  return ctx
}

export function useUniverseOptional() {
  return useContext(UniverseContext)
}

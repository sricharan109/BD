import { AnimatePresence, motion } from 'framer-motion'
import { Leva } from 'leva'
import { UniverseProvider, useUniverse } from './UniverseContext'
import { UniverseCanvas } from './scene/UniverseScene'

function EarthWebsiteOverlay() {
  const { selectedId, setSelectedId } = useUniverse()
  const show = selectedId === 'earth'

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            width: '100vw',
            height: '100vh',
            background: '#050018',
            zIndex: 2000,
            pointerEvents: 'auto',
          }}
        >
          <iframe
            title="Earth Planning Website"
            src="/earth-site/index.html"
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              border: 'none',
              background: '#050018',
            }}
          />
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            style={{
              position: 'absolute',
              top: 20,
              right: 20,
              border: '1px solid rgba(235,220,255,0.35)',
              color: '#f4eaff',
              background: 'rgba(25,10,45,0.55)',
              borderRadius: 10,
              padding: '8px 12px',
              cursor: 'pointer',
              backdropFilter: 'blur(6px)',
              fontSize: '14px',
              fontWeight: '500',
              zIndex: 10,
            }}
          >
            Return
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function EntryHint() {
  const { hasEnteredUniverse, isWormholeWarping } = useUniverse()
  const visible = !hasEnteredUniverse && !isWormholeWarping

  return (
    <AnimatePresence>
      {visible && (
        <motion.p
          className="entry-hint"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
        >
          Press SPACE to enter
        </motion.p>
      )}
    </AnimatePresence>
  )
}

function CinematicDimmer() {
  const { selectedId, isCinematic } = useUniverse()
  const show = selectedId !== null && isCinematic
  return <div className="universe-dim" style={{ opacity: show ? 1 : 0, pointerEvents: 'none' }} aria-hidden />
}

function ShootingStar() {
  return <div className="shooting-star" aria-hidden />
}

function CanvasShell() {
  const { isWormholeWarping } = useUniverse()
  return (
    <div className={isWormholeWarping ? 'canvas-wrap canvas-wrap--warp' : 'canvas-wrap'}>
      <UniverseCanvas />
    </div>
  )
}

export default function App() {
  return (
    <UniverseProvider>
      <main className="universe">
        {import.meta.env.DEV && (
          <Leva titleBar={{ drag: true, filter: false }} collapsed={false} />
        )}
        <EntryHint />
        <CinematicDimmer />
        <ShootingStar />
        <CanvasShell />
        <EarthWebsiteOverlay />
      </main>
    </UniverseProvider>
  )
}

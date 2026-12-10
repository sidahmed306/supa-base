import { useEffect, useRef, useState } from 'react'
import './Intro.css'

// Démonstration animée de VIDEO MIND (première visite, rejouable depuis l'en-tête).
// Tout ce qui s'affiche ici est SIMULÉ à des fins d'illustration : aucune réponse
// ne vient de Gemini et aucun timestamp ne provient d'une vraie analyse.

const SCENES = [
  { id: 'problem', d: 7000 },
  { id: 'ask', d: 7500 },
  { id: 'answer', d: 10500 },
  { id: 'film', d: 9500 },
]
const STARTS = SCENES.reduce((acc, s, i) => [...acc, i ? acc[i - 1] + SCENES[i - 1].d : 0], [])
const TOTAL = STARTS.at(-1) + SCENES.at(-1).d

// Données de démonstration (fictives)
const COURSE = { dur: 3500, jump: 755, hlEnd: 1010 } // 58:20, saut à 12:35
const FILM = { dur: 1120, jump: 272, hlEnd: 390 } // 18:40, saut à 4:32
const Q_COURSE = 'Peux-tu m’expliquer ce qu’est une base de données relationnelle ?'
const A_COURSE = 'Une base de données relationnelle organise l’information en tables reliées entre elles par des relations.'
const Q_FILM = 'À quel moment le personnage principal découvre-t-il le secret ?'
const A_FILM = 'Il découvre le secret en lisant la lettre cachée dans le grenier.'

const clamp = (x) => Math.max(0, Math.min(1, x))
const ramp = (lt, a, b) => clamp((lt - a) / (b - a))
const ease = (x) => 1 - Math.pow(1 - x, 3)

function clock(sec) {
  sec = Math.max(0, Math.floor(sec))
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = String(sec % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}

// Recherche manuelle : la tête de lecture saute d'un endroit à l'autre
const SCRUB = [
  [0, 0.05], [1100, 0.62], [2000, 0.31], [2900, 0.83], [3800, 0.14], [4800, 0.5], [5800, 0.38], [7000, 0.57],
]
function scrubAt(lt) {
  for (let i = 1; i < SCRUB.length; i++) {
    const [t1, v1] = SCRUB[i]
    const [t0, v0] = SCRUB[i - 1]
    if (lt <= t1) return v0 + (v1 - v0) * ease((lt - t0) / (t1 - t0))
  }
  return SCRUB.at(-1)[1]
}

// Quelques particules à positions fixes (pas d'aléatoire pour un rendu stable)
const PARTICLES = Array.from({ length: 22 }, (_, i) => ({
  left: (i * 37) % 100,
  top: (i * 53) % 100,
  size: 2 + (i % 3),
  delay: -((i * 1.7) % 12),
  dur: 10 + (i % 5) * 3,
}))

function useReducedMotion() {
  const [rm, setRm] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    const on = () => setRm(mq.matches)
    mq?.addEventListener('change', on)
    return () => mq?.removeEventListener('change', on)
  }, [])
  return rm
}

function Player({ theme, dur, cur, playing, hl, jumping, slide, scanning }) {
  const pct = (cur / dur) * 100
  const move = jumping ? 'left .7s cubic-bezier(.2,.8,.2,1), width .7s cubic-bezier(.2,.8,.2,1)' : 'none'
  return (
    <div className={`dm-player ${theme}`}>
      <div className="dm-screen">
        {theme === 'course' ? (
          slide === 'rel' ? (
            <div className="dm-slide" key="rel">
              <small>Cours · Bases de données</small>
              <strong>Bases de données relationnelles</strong>
              <div className="dm-tables">
                <div className="dm-table"><b>Étudiants</b><i /><i /><i /></div>
                <span className="dm-relation" />
                <div className="dm-table"><b>Cours</b><i /><i /><i /></div>
              </div>
            </div>
          ) : (
            <div className="dm-slide" key="intro">
              <small>Cours · Informatique</small>
              <strong>Introduction aux systèmes d’information</strong>
              <div className="dm-code"><i style={{ width: '72%' }} /><i style={{ width: '48%' }} /><i style={{ width: '86%' }} /><i style={{ width: '38%' }} /></div>
            </div>
          )
        ) : (
          <div className={`dm-film ${slide}`} key={slide}>
            <span className="dm-moon" />
            <span className="dm-hill" />
            <span className="dm-figure" />
            {slide === 'secret' && <span className="dm-letter">✉</span>}
          </div>
        )}
        {jumping && <span className="dm-flash" />}
        {playing ? <span className="dm-live">● Lecture</span> : <span className="dm-bigplay">▶</span>}
      </div>
      <div className="dm-controls">
        <span className="dm-pp">{playing ? '❚❚' : '▶'}</span>
        <div className="dm-track">
          {hl && (
            <span className="dm-hl" style={{ left: `${(hl[0] / dur) * 100}%`, width: `${((hl[1] - hl[0]) / dur) * 100}%` }}>
              <span className="dm-hl-label">{clock(hl[0])}</span>
            </span>
          )}
          <span className="dm-fill" style={{ width: `${pct}%`, transition: move }} />
          <span className="dm-knob" style={{ left: `${pct}%`, transition: move }} />
          {scanning && <span className="dm-scan" />}
        </div>
        <span className="dm-time">{clock(cur)} / {clock(dur)}</span>
      </div>
    </div>
  )
}

function Chat({ title, input, sent, question, thinking, answer, source }) {
  return (
    <div className="dm-chat">
      <div className="dm-chat-head">
        <span className="dm-dot" /> {title}
      </div>
      <div className="dm-chat-body">
        {sent && <div className="dm-bubble user">{question}</div>}
        {thinking && (
          <div className="dm-thinking">
            <span className="dm-typing"><i /><i /><i /></span>
            Analyse de la transcription…
          </div>
        )}
        {answer && (
          <div className="dm-answer">
            <span className="dm-ai">IA</span>
            <p>{answer}</p>
            {source?.visible && (
              <div className={`dm-source ${source.pressed ? 'pressed' : ''}`}>
                <span className="dm-badge">▶ {source.time}</span>
                <span className="dm-src-text">
                  <strong>{source.label}</strong>
                  <em>Passage qui justifie la réponse</em>
                </span>
                {source.cursor != null && (
                  <span
                    className="dm-cursor"
                    style={{ transform: `translate(${(1 - source.cursor) * 150}px, ${(1 - source.cursor) * 110}px)`, opacity: source.cursor > 0 ? 1 : 0 }}
                  >
                    <svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 2l16 9-7 2-3 7z" fill="white" stroke="#0b1020" strokeWidth="1.5" strokeLinejoin="round" /></svg>
                  </span>
                )}
                {source.clicked && <span className="dm-ripple" />}
              </div>
            )}
          </div>
        )}
      </div>
      <div className="dm-input">
        <span>{input || <span className="dm-ph">Posez votre question…</span>}</span>
        {input && <span className="dm-caret" />}
        <span className={`dm-send ${sent === 'now' ? 'press' : ''}`}>➤</span>
      </div>
    </div>
  )
}

export default function Intro({ onClose, onStart }) {
  const rm = useReducedMotion()
  const [t, setT] = useState(0)
  const [paused, setPaused] = useState(false)
  const pausedRef = useRef(false)
  useEffect(() => {
    pausedRef.current = paused
  }, [paused])

  // Horloge unique de la démo
  useEffect(() => {
    let raf
    let last = performance.now()
    const loop = (now) => {
      const dt = Math.min(now - last, 100)
      last = now
      if (!pausedRef.current) setT((x) => Math.min(x + dt, TOTAL))
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  const scene = STARTS.findLastIndex((s) => t >= s)
  const lt = t - STARTS[scene]

  function goTo(i) {
    setT(STARTS[Math.max(0, Math.min(i, SCENES.length - 1))] + 1)
  }
  function replay() {
    setT(0)
    setPaused(false)
  }

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === ' ') {
        e.preventDefault()
        setPaused((p) => !p)
      } else if (e.key === 'ArrowRight') goTo(scene + 1)
      else if (e.key === 'ArrowLeft') goTo(scene - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, scene])

  // Texte qui s'écrit progressivement (affiché d'un coup si l'utilisateur limite les animations)
  const typed = (text, a, b) => (lt < a ? '' : rm ? text : text.slice(0, Math.round(text.length * ramp(lt, a, b))))

  let stage
  let caption

  if (scene === 0) {
    const frac = scrubAt(lt)
    const searched = Math.round(ramp(lt, 0, 7000) * 200)
    stage = (
      <div className="dm-solo">
        <Player theme="course" dur={COURSE.dur} cur={frac * COURSE.dur} playing={false} slide="intro" />
        <div className="dm-search-time">
          <span>⏱</span> Temps passé à chercher : <b>{clock(searched)}</b>
        </div>
      </div>
    )
    caption = ['Une seule réponse, perdue dans une vidéo d’une heure ?', 'Chercher à la main prend du temps.']
  } else if (scene === 1) {
    const sentAt = 4000
    const sent = lt >= sentAt
    stage = (
      <div className="dm-split">
        <Player theme="course" dur={COURSE.dur} cur={130} playing={false} slide="intro" scanning={lt > 4400} />
        <Chat
          title="Demandez à la vidéo"
          question={Q_COURSE}
          input={sent ? '' : typed(Q_COURSE, 700, 3500)}
          sent={sent ? (lt < sentAt + 300 ? 'now' : true) : false}
          thinking={lt > 4400}
        />
      </div>
    )
    caption = ['Posez votre question.', 'En langage naturel, comme à un professeur.']
  } else if (scene === 2) {
    const clickAt = 5000
    const clicked = lt >= clickAt
    const showSource = lt >= 2700
    const cur = clicked ? COURSE.jump + (lt - clickAt) / 1000 : 130
    stage = (
      <div className="dm-split">
        <Player
          theme="course"
          dur={COURSE.dur}
          cur={cur}
          playing={clicked}
          jumping={clicked && lt < clickAt + 800}
          slide={clicked ? 'rel' : 'intro'}
          hl={showSource ? [COURSE.jump, COURSE.hlEnd] : null}
        />
        <Chat
          title="Demandez à la vidéo"
          question={Q_COURSE}
          sent
          answer={typed(A_COURSE, 300, 2500)}
          source={{
            visible: showSource,
            time: '12:35',
            label: 'Comprendre les bases relationnelles',
            cursor: lt >= 3600 ? ease(ramp(lt, 3600, 4800)) : 0,
            clicked,
            pressed: clicked && lt < clickAt + 250,
          }}
        />
      </div>
    )
    caption = clicked
      ? ['Un clic. Vous y êtes.', 'Le lecteur saute à 12:35 et lance la lecture.']
      : ['VIDEO MIND trouve le moment exact.', 'Chaque réponse est reliée au passage qui la justifie.']
  } else {
    const sentAt = 2200
    const sent = lt >= sentAt
    const clickAt = 5200
    const clicked = lt >= clickAt
    const showSource = lt >= 4200
    stage = (
      <div className="dm-split">
        <Player
          theme="film"
          dur={FILM.dur}
          cur={clicked ? FILM.jump + (lt - clickAt) / 1000 : 48}
          playing={clicked}
          jumping={clicked && lt < clickAt + 800}
          slide={clicked ? 'secret' : 'night'}
          hl={showSource ? [FILM.jump, FILM.hlEnd] : null}
        />
        <Chat
          title="Court-métrage · Le Grenier"
          question={Q_FILM}
          input={sent ? '' : typed(Q_FILM, 300, 2000)}
          sent={sent ? (lt < sentAt + 300 ? 'now' : true) : false}
          thinking={sent && lt < 2900}
          answer={lt >= 2900 ? typed(A_FILM, 2900, 4100) : ''}
          source={{
            visible: showSource,
            time: '4:32',
            label: 'La lettre du grenier',
            cursor: lt >= 4300 ? ease(ramp(lt, 4300, 5000)) : 0,
            clicked,
            pressed: clicked && lt < clickAt + 250,
          }}
        />
      </div>
    )
    caption = ['Pas seulement pour les cours.', 'Films, documentaires, conférences : la même magie.']
  }

  const showFinal = scene === 3 && lt >= 6800

  return (
    <div className={`dm ${rm ? 'rm' : ''}`} role="dialog" aria-modal="true" aria-label="Démonstration de VIDEO MIND">
      <div className="dm-bg" aria-hidden="true">
        <span className="dm-light a" />
        <span className="dm-light b" />
        {!rm &&
          PARTICLES.map((p, i) => (
            <span
              key={i}
              className="dm-particle"
              style={{ left: `${p.left}%`, top: `${p.top}%`, width: p.size, height: p.size, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s` }}
            />
          ))}
      </div>

      <div className="dm-top">
        <div className="dm-logo">
          VIDEO <span>MIND</span>
        </div>
        <div className="dm-progress" role="tablist" aria-label="Scènes">
          {SCENES.map((s, i) => (
            <button
              key={s.id}
              role="tab"
              aria-selected={i === scene}
              aria-label={`Scène ${i + 1}`}
              onClick={() => goTo(i)}
            >
              <span style={{ width: `${i < scene ? 100 : i === scene ? (lt / SCENES[i].d) * 100 : 0}%` }} />
            </button>
          ))}
        </div>
        <div className="dm-actions">
          <button className="dm-ghost" onClick={() => setPaused((p) => !p)} aria-label={paused ? 'Reprendre' : 'Pause'}>
            {paused ? '▶' : '❚❚'}
          </button>
          <button className="dm-ghost" onClick={replay} aria-label="Revoir la démo">
            ↻
          </button>
          <button className="dm-ghost dm-skip" onClick={onClose}>
            Passer<span className="dm-skip-long"> la démo</span>
          </button>
        </div>
      </div>

      <div className="dm-stage" aria-hidden="true">
        <div className="dm-scene" key={scene}>
          {stage}
        </div>
      </div>

      <div className="dm-caption" aria-live="polite" key={caption[0]}>
        <h2>{caption[0]}</h2>
        <p>{caption[1]}</p>
      </div>

      <p className="dm-note">Démonstration illustrative · questions, réponses et timestamps simulés</p>

      {showFinal && (
        <div className="dm-final">
          <div className="dm-final-box">
            <div className="dm-logo big">
              VIDEO <span>MIND</span>
            </div>
            <h2>
              N’importe quelle vidéo.
              <br />
              N’importe quelle question.
              <br />
              <span>La réponse est à un instant.</span>
            </h2>
            <button className="dm-cta" onClick={onStart ?? onClose} autoFocus>
              Commencer l’exploration →
            </button>
            <button className="dm-ghost" onClick={replay}>
              ↻ Revoir la démo
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

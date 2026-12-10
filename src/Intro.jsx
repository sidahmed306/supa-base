import { useEffect, useState } from 'react'

// Présentation animée affichée à la première visite (rejouable depuis l'en-tête)
const SCENES = [
  {
    title: 'Une vidéo de 2 heures.',
    text: 'Et vous cherchez une seule information.',
    visual: (
      <div className="iv-player">
        <div className="iv-screen">▶</div>
        <div className="iv-bar">
          <span className="iv-progress" />
        </div>
        <small>00:00 / 2:04:17</small>
      </div>
    ),
  },
  {
    title: 'Posez votre question.',
    text: 'En langage naturel, comme à un professeur.',
    visual: (
      <div className="iv-bubble user typing">Peux-tu m’expliquer ce qu’est une base de données relationnelle ?</div>
    ),
  },
  {
    title: 'L’IA répond, preuves à l’appui.',
    text: 'Gemini s’appuie uniquement sur la transcription réelle de la vidéo.',
    visual: (
      <div className="iv-bubble ai">
        Une base relationnelle range les données dans des tables liées entre elles…
        <span className="badge">▶ 12:35</span>
      </div>
    ),
  },
  {
    title: 'Un clic. Vous y êtes.',
    text: 'Le lecteur saute au passage exact qui justifie la réponse.',
    visual: (
      <div className="iv-player">
        <div className="iv-screen playing">❚❚</div>
        <div className="iv-bar">
          <span className="iv-progress jump" />
        </div>
        <small>12:35 / 2:04:17</small>
      </div>
    ),
  },
]

const SCENE_MS = 3500

export default function Intro({ onClose }) {
  const [i, setI] = useState(0)
  const last = i === SCENES.length - 1

  useEffect(() => {
    if (last) return
    const t = setTimeout(() => setI(i + 1), SCENE_MS)
    return () => clearTimeout(t)
  }, [i, last])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const scene = SCENES[i]

  return (
    <div className="intro" role="dialog" aria-label="Présentation de VIDEO MIND">
      <div className="intro-box">
        <div className="intro-steps">
          {SCENES.map((_, n) => (
            <button
              key={n}
              aria-label={`Scène ${n + 1}`}
              className={n < i ? 'done' : n === i ? 'current' : ''}
              onClick={() => setI(n)}
            >
              <span style={n === i && !last ? { animationDuration: `${SCENE_MS}ms` } : undefined} />
            </button>
          ))}
        </div>

        <p className="intro-brand">
          VIDEO <span>MIND</span>
        </p>

        <div className="intro-scene" key={i}>
          <div className="intro-visual">{scene.visual}</div>
          <h2>{scene.title}</h2>
          <p>{scene.text}</p>
        </div>

        <div className="intro-actions">
          <button className="ghost" onClick={onClose}>
            Passer
          </button>
          {last ? (
            <button onClick={onClose}>Commencer →</button>
          ) : (
            <button onClick={() => setI(i + 1)}>Suivant</button>
          )}
        </div>
      </div>
    </div>
  )
}

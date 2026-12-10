import { useEffect, useRef, useState } from 'react'
import { supabase, callVideoMind } from './supabase'
import Intro from './Intro'
import './App.css'

// "https://youtu.be/abc" ou "...watch?v=abc" -> "abc"
function getYoutubeId(url) {
  const match = url.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/)
  return match ? match[1] : null
}

// 754 -> "12:34"
function formatTime(sec) {
  const m = Math.floor(sec / 60)
  const s = String(Math.floor(sec) % 60).padStart(2, '0')
  return `${m}:${s}`
}

const SUGGESTIONS = [
  'Résume cette vidéo en 3 points',
  'Quelle est la notion la plus importante ?',
  'Peux-tu m’expliquer le passage le plus difficile ?',
]

// Historique des questions, conservé dans le navigateur par vidéo
const HISTORY_KEY = 'videomind_history'
function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY)) ?? {}
  } catch {
    return {}
  }
}

export default function App() {
  const [url, setUrl] = useState('')
  const [videos, setVideos] = useState([])
  const [video, setVideo] = useState(null)
  const [segments, setSegments] = useState([])
  const [question, setQuestion] = useState('')
  const [history, setHistory] = useState(loadHistory)
  const [loading, setLoading] = useState('') // texte affiché pendant un chargement
  const [error, setError] = useState('')
  const [currentTime, setCurrentTime] = useState(0)
  const [showIntro, setShowIntro] = useState(() => !localStorage.getItem('videomind_intro_seen'))
  const playerRef = useRef(null)
  const activeRef = useRef(null)
  const messagesEndRef = useRef(null)

  const messages = (video && history[video.id]) ?? []

  // Bibliothèque : vidéos déjà analysées
  async function loadVideos() {
    const { data, error } = await supabase.from('videos').select('*').order('created_at', { ascending: false })
    if (error) setError(`Connexion à la base impossible : ${error.message}`)
    setVideos(data ?? [])
  }

  useEffect(() => {
    loadVideos()
  }, [])

  useEffect(() => {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history))
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [history])

  // Le lecteur YouTube nous envoie sa position : on surligne le passage en cours
  useEffect(() => {
    function onMessage(e) {
      if (!String(e.origin).includes('youtube')) return
      try {
        const data = typeof e.data === 'string' ? JSON.parse(e.data) : e.data
        const t = data?.info?.currentTime
        if (typeof t === 'number') setCurrentTime(t)
      } catch {
        // message non JSON : ignoré
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  // Garde le passage en cours visible dans la transcription
  const activeId = segments.findLast((s) => s.start_sec <= currentTime)?.id
  useEffect(() => {
    const el = activeRef.current
    const box = el?.parentElement
    if (el && box) box.scrollTo({ top: el.offsetTop - box.offsetTop - 40, behavior: 'smooth' })
  }, [activeId])

  function listenToPlayer() {
    playerRef.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*')
  }

  async function openVideo(v) {
    setVideo(v)
    setCurrentTime(0)
    setError('')
    const { data, error } = await supabase.from('segments').select('*').eq('video_id', v.id).order('start_sec')
    if (error) setError(error.message)
    setSegments(data ?? [])
  }

  async function analyze(e) {
    e.preventDefault()
    const id = getYoutubeId(url)
    if (!id) return setError('Lien YouTube invalide')
    const already = videos.find((v) => getYoutubeId(v.youtube_url) === id)
    setUrl('')
    if (already) return openVideo(already)
    setError('')
    setLoading('Gemini regarde la vidéo et la transcrit… (environ 30 s à 1 min)')
    try {
      const { video: created } = await callVideoMind({
        action: 'transcribe',
        youtubeUrl: `https://www.youtube.com/watch?v=${id}`,
      })
      await loadVideos()
      await openVideo(created)
    } catch (err) {
      setError(err.message)
    }
    setLoading('')
  }

  function addMessage(videoId, msg) {
    setHistory((h) => ({ ...h, [videoId]: [...(h[videoId] ?? []), msg] }))
  }

  async function ask(q) {
    if (!q.trim() || loading) return
    const videoId = video.id
    setQuestion('')
    setError('')
    addMessage(videoId, { role: 'user', text: q })
    setLoading('Recherche dans la vidéo…')
    try {
      const { answer, sources } = await callVideoMind({ action: 'ask', videoId, question: q })
      addMessage(videoId, { role: 'ai', text: answer, sources })
    } catch (err) {
      setError(err.message)
    }
    setLoading('')
  }

  function clearHistory() {
    setHistory((h) => ({ ...h, [video.id]: [] }))
  }

  // Fait sauter le lecteur YouTube au moment voulu et lance la lecture
  function seek(sec) {
    const player = playerRef.current?.contentWindow
    player?.postMessage(JSON.stringify({ event: 'command', func: 'seekTo', args: [sec, true] }), '*')
    player?.postMessage(JSON.stringify({ event: 'command', func: 'playVideo', args: [] }), '*')
    setCurrentTime(sec)
    playerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  function closeIntro() {
    localStorage.setItem('videomind_intro_seen', '1')
    setShowIntro(false)
  }

  const youtubeId = video && getYoutubeId(video.youtube_url)

  return (
    <div className="app">
      {showIntro && <Intro onClose={closeIntro} />}
      <div className="bg" aria-hidden="true">
        <span className="light a" />
        <span className="light b" />
      </div>

      <header>
        <h1 onClick={() => setVideo(null)}>
          VIDEO <span>MIND</span>
        </h1>
        <button className="ghost" onClick={() => setShowIntro(true)}>
          ▶ Revoir la démo
        </button>
      </header>

      {!video && (
        <div className="hero">
          <span className="pill">✦ Propulsé par Gemini et Supabase</span>
          <h2>
            Posez une question à une vidéo.
            <br />
            <span>Retrouvez le moment exact.</span>
          </h2>
          <p>Cours, documentaires, films : VIDEO MIND répond à partir de ce qui est réellement dit, et vous emmène au bon passage en un clic.</p>
        </div>
      )}

      <form className="row search" onSubmit={analyze}>
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Collez un lien YouTube (cours, documentaire, film…)" />
        <button disabled={!!loading}>Analyser</button>
      </form>

      {loading && (
        <p className="status">
          <span className="dots" /> {loading}
        </p>
      )}
      {error && <p className="error">⚠ {error}</p>}

      {!video && (
        <section>
          <h2 className="section-title">Bibliothèque</h2>
          {videos.length === 0 && <p className="hint">Aucune vidéo pour l’instant : collez un lien YouTube ci-dessus.</p>}
          <div className="grid">
            {videos.map((v) => (
              <button key={v.id} className="card" onClick={() => openVideo(v)}>
                <img src={`https://img.youtube.com/vi/${getYoutubeId(v.youtube_url)}/mqdefault.jpg`} alt="" />
                <strong>{v.title ?? 'Sans titre'}</strong>
                <small>{v.summary}</small>
              </button>
            ))}
          </div>
        </section>
      )}

      {video && (
        <>
          <div className="library">
            <button className="chip" onClick={() => setVideo(null)}>
              ← Bibliothèque
            </button>
            {videos.map((v) => (
              <button key={v.id} className={video.id === v.id ? 'chip active' : 'chip'} onClick={() => openVideo(v)}>
                {v.title ?? 'Sans titre'}
              </button>
            ))}
          </div>

          <main>
            <section className="left">
              <iframe
                key={youtubeId}
                ref={playerRef}
                onLoad={listenToPlayer}
                src={`https://www.youtube.com/embed/${youtubeId}?enablejsapi=1&rel=0&origin=${window.location.origin}`}
                title={video.title}
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
              />
              <h2 className="video-title">{video.title}</h2>
              <p className="summary">{video.summary}</p>
              <h3 className="section-title">Transcription</h3>
              <div className="transcript">
                {segments.map((s) => (
                  <p
                    key={s.id}
                    ref={s.id === activeId ? activeRef : null}
                    className={s.id === activeId ? 'active' : ''}
                    onClick={() => seek(s.start_sec)}
                  >
                    <span className="time">{formatTime(s.start_sec)}</span> {s.text}
                  </p>
                ))}
              </div>
            </section>

            <section className="right">
              <div className="chat-head">
                <h3 className="section-title">Demandez à la vidéo</h3>
                {messages.length > 0 && (
                  <button className="ghost small" onClick={clearHistory}>
                    Effacer
                  </button>
                )}
              </div>
              <div className="messages">
                {messages.length === 0 && (
                  <div className="suggestions">
                    <p className="hint">Essayez :</p>
                    {SUGGESTIONS.map((s) => (
                      <button key={s} className="chip" onClick={() => ask(s)} disabled={!!loading}>
                        {s}
                      </button>
                    ))}
                  </div>
                )}
                {messages.map((m, i) => (
                  <div key={i} className={`msg ${m.role}`}>
                    <p>{m.text}</p>
                    {m.sources?.map((s) => (
                      <button key={s.id} className="source" onClick={() => seek(s.start_sec)}>
                        <span className="badge">▶ {formatTime(s.start_sec)}</span>
                        <span>
                          {s.why && <strong>{s.why}</strong>}
                          <em>« {s.text.length > 120 ? s.text.slice(0, 120) + '…' : s.text} »</em>
                        </span>
                      </button>
                    ))}
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>
              <form
                className="row"
                onSubmit={(e) => {
                  e.preventDefault()
                  ask(question)
                }}
              >
                <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Posez votre question sur la vidéo…" />
                <button disabled={!!loading}>Demander</button>
              </form>
            </section>
          </main>
        </>
      )}

      <footer>Supabase · Gemini · React</footer>
    </div>
  )
}

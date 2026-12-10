import { useEffect, useRef, useState } from 'react'
import { supabase, callVideoMind } from './supabase'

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

// Affiche progressivement une réponse qui vient d'arriver (le texte est la vraie réponse de Gemini)
function TypeText({ text, animate }) {
  const [n, setN] = useState(animate ? 0 : text.length)
  useEffect(() => {
    if (n >= text.length) return
    const step = Math.max(1, Math.ceil(text.length / 90))
    const t = setTimeout(() => setN((x) => Math.min(text.length, x + step)), 16)
    return () => clearTimeout(t)
  }, [n, text])
  return (
    <p>
      {text.slice(0, n)}
      {n < text.length && <span className="caret" />}
    </p>
  )
}

export default function Workspace({ onHome, onDemo }) {
  const [url, setUrl] = useState('')
  const [videos, setVideos] = useState([])
  const [video, setVideo] = useState(null)
  const [segments, setSegments] = useState([])
  const [question, setQuestion] = useState('')
  const [history, setHistory] = useState(loadHistory)
  const [analyzing, setAnalyzing] = useState(false)
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState('')
  const [currentTime, setCurrentTime] = useState(0)
  const [fresh, setFresh] = useState(null) // dernière réponse reçue, affichée avec l'effet d'écriture
  const playerRef = useRef(null)
  const activeRef = useRef(null)
  const messagesEndRef = useRef(null)

  const messages = (video && history[video.id]) ?? []
  const lastAi = [...messages].reverse().find((m) => m.role === 'ai')
  const citedIds = new Set(lastAi?.sources?.map((s) => s.id) ?? [])

  // Bibliothèque : vidéos déjà analysées
  async function loadVideos() {
    const { data, error } = await supabase.from('videos').select('*').order('created_at', { ascending: false })
    if (error) setError(`Connexion à la base impossible : ${error.message}`)
    setVideos(data ?? [])
    return data ?? []
  }

  useEffect(() => {
    loadVideos()
  }, [])

  useEffect(() => {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history))
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [history, asking])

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
    setAnalyzing(true)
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
    setAnalyzing(false)
  }

  function addMessage(videoId, msg) {
    setHistory((h) => ({ ...h, [videoId]: [...(h[videoId] ?? []), msg] }))
  }

  async function ask(q) {
    if (!q.trim() || asking || !video) return
    const videoId = video.id
    setQuestion('')
    setError('')
    addMessage(videoId, { role: 'user', text: q })
    setAsking(true)
    try {
      const { answer, sources } = await callVideoMind({ action: 'ask', videoId, question: q })
      const msg = { role: 'ai', text: answer, sources }
      setFresh(msg)
      addMessage(videoId, msg)
    } catch (err) {
      setError(err.message)
    }
    setAsking(false)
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
    if (window.innerWidth < 1100) playerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const youtubeId = video && getYoutubeId(video.youtube_url)
  const total = Math.max(1, segments.at(-1)?.end_sec ?? 1)

  return (
    <div className="ws">
      {/* Barre latérale : nouvelle vidéo + bibliothèque */}
      <aside className="sidebar">
        <button className="logo" onClick={onHome} aria-label="Retour à l’accueil">
          <span className="logo-mark">▶</span> VIDEO <span>MIND</span>
        </button>

        <form className="new-video" onSubmit={analyze}>
          <label htmlFor="yt">Nouvelle vidéo</label>
          <input id="yt" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Lien YouTube…" />
          <button disabled={analyzing}>{analyzing ? 'Analyse…' : '＋ Analyser'}</button>
        </form>
        {analyzing && (
          <div className="analyzing">
            <span className="spinner" />
            <div>
              <strong>Gemini transcrit la vidéo</strong>
              <small>Environ 30 s à 1 min</small>
            </div>
            <span className="bar" />
          </div>
        )}

        <div className="sb-title">
          Bibliothèque <span>{videos.length}</span>
        </div>
        <div className="sb-list">
          {videos.map((v) => (
            <button key={v.id} className={`sb-item ${video?.id === v.id ? 'active' : ''}`} onClick={() => openVideo(v)}>
              <img src={`https://img.youtube.com/vi/${getYoutubeId(v.youtube_url)}/mqdefault.jpg`} alt="" />
              <span>
                <strong>{v.title ?? 'Sans titre'}</strong>
                <small>{new Date(v.created_at).toLocaleDateString('fr-FR')}</small>
              </span>
            </button>
          ))}
          {videos.length === 0 && <p className="hint">Aucune vidéo pour l’instant.</p>}
        </div>

        <div className="sb-foot">
          <button className="ghost" onClick={onDemo}>▶ Revoir la démo</button>
          <button className="ghost" onClick={onHome}>← Accueil</button>
        </div>
      </aside>

      {/* Centre : lecteur, timeline, transcription */}
      <section className="center">
        {error && <p className="error">⚠ {error}</p>}

        {!video ? (
          <div className="empty">
            <span className="empty-icon">▶</span>
            <h2>Choisissez une vidéo</h2>
            <p>Sélectionnez une vidéo de la bibliothèque ou collez un lien YouTube pour la faire analyser.</p>
            <div className="empty-grid">
              {videos.slice(0, 4).map((v) => (
                <button key={v.id} className="card" onClick={() => openVideo(v)}>
                  <img src={`https://img.youtube.com/vi/${getYoutubeId(v.youtube_url)}/mqdefault.jpg`} alt="" />
                  <strong>{v.title ?? 'Sans titre'}</strong>
                  <small>{v.summary}</small>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="player-zone" key={video.id}>
            <iframe
              key={youtubeId}
              ref={playerRef}
              onLoad={listenToPlayer}
              src={`https://www.youtube.com/embed/${youtubeId}?enablejsapi=1&rel=0&origin=${window.location.origin}`}
              title={video.title}
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
            />

            {segments.length > 0 && (
              <div className="timeline" aria-label="Timeline des passages">
                <div className="tl-track">
                  {segments.map((s) => (
                    <button
                      key={s.id}
                      className={`tl-seg ${citedIds.has(s.id) ? 'cited' : ''} ${s.id === activeId ? 'current' : ''}`}
                      style={{ left: `${(s.start_sec / total) * 100}%`, width: `${((s.end_sec - s.start_sec) / total) * 100}%` }}
                      onClick={() => seek(s.start_sec)}
                      title={`${formatTime(s.start_sec)} — ${s.text.slice(0, 60)}…`}
                      aria-label={`Aller à ${formatTime(s.start_sec)}`}
                    />
                  ))}
                  <span className="tl-head" style={{ left: `${Math.min(100, (currentTime / total) * 100)}%` }} />
                </div>
                <div className="tl-legend">
                  <span>{formatTime(currentTime)}</span>
                  {citedIds.size > 0 && (
                    <span className="tl-cited">
                      <i /> Passages cités par l’IA
                    </span>
                  )}
                  <span>{formatTime(total)}</span>
                </div>
              </div>
            )}

            <h2 className="video-title">{video.title}</h2>
            <p className="summary">{video.summary}</p>

            <h3 className="section-title">Transcription</h3>
            <div className="transcript">
              {segments.map((s) => (
                <p
                  key={s.id}
                  ref={s.id === activeId ? activeRef : null}
                  className={`${s.id === activeId ? 'active' : ''} ${citedIds.has(s.id) ? 'cited' : ''}`}
                  onClick={() => seek(s.start_sec)}
                >
                  <span className="time">{formatTime(s.start_sec)}</span> {s.text}
                </p>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Droite : assistant IA */}
      <aside className="assistant">
        <div className="as-head">
          <div>
            <span className="live-dot" /> Assistant IA
          </div>
          {messages.length > 0 && (
            <button className="ghost small" onClick={clearHistory}>
              Effacer
            </button>
          )}
        </div>

        <div className="messages">
          {!video && <p className="hint center-hint">Ouvrez une vidéo pour lui poser vos questions.</p>}
          {video && messages.length === 0 && !asking && (
            <div className="suggestions">
              <p className="hint">Essayez :</p>
              {SUGGESTIONS.map((s) => (
                <button key={s} className="chip" onClick={() => ask(s)}>
                  {s}
                </button>
              ))}
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={`msg ${m.role}`}>
              {m.role === 'ai' ? (
                <>
                  <span className="ai-avatar">IA</span>
                  <TypeText text={m.text} animate={m === fresh} />
                </>
              ) : (
                <p>{m.text}</p>
              )}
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
          {asking && (
            <div className="msg ai thinking">
              <span className="ai-avatar">IA</span>
              <span className="typing"><i /><i /><i /></span>
              <span>Gemini analyse la transcription…</span>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <form
          className="ask"
          onSubmit={(e) => {
            e.preventDefault()
            ask(question)
          }}
        >
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={video ? 'Posez votre question sur la vidéo…' : 'Choisissez d’abord une vidéo'}
            disabled={!video}
          />
          <button disabled={asking || !video} aria-label="Envoyer">
            ➤
          </button>
        </form>
      </aside>
    </div>
  )
}

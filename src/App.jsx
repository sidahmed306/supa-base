import { useEffect, useRef, useState } from 'react'
import { supabase, callVideoMind } from './supabase'
import './App.css'

// "https://youtu.be/abc" ou "...watch?v=abc" -> "abc"
function getYoutubeId(url) {
  const match = url.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/)
  return match ? match[1] : null
}

// 754 -> "12:34"
function formatTime(sec) {
  const m = Math.floor(sec / 60)
  const s = String(sec % 60).padStart(2, '0')
  return `${m}:${s}`
}

export default function App() {
  const [url, setUrl] = useState('')
  const [videos, setVideos] = useState([])
  const [video, setVideo] = useState(null)
  const [segments, setSegments] = useState([])
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState('') // texte affiché pendant un chargement
  const [error, setError] = useState('')
  const playerRef = useRef(null)

  // Bibliothèque : vidéos déjà analysées
  async function loadVideos() {
    const { data } = await supabase.from('videos').select('*').order('created_at', { ascending: false })
    setVideos(data ?? [])
  }

  useEffect(() => {
    loadVideos()
  }, [])

  async function openVideo(v) {
    setVideo(v)
    setMessages([])
    const { data } = await supabase.from('segments').select('*').eq('video_id', v.id).order('start_sec')
    setSegments(data ?? [])
  }

  async function analyze(e) {
    e.preventDefault()
    const id = getYoutubeId(url)
    if (!id) return setError('Lien YouTube invalide')
    setError('')
    setLoading('Analyse de la vidéo par Gemini…')
    try {
      const { video: created } = await callVideoMind({
        action: 'transcribe',
        youtubeUrl: `https://www.youtube.com/watch?v=${id}`,
      })
      setUrl('')
      await loadVideos()
      await openVideo(created)
    } catch (err) {
      setError(err.message)
    }
    setLoading('')
  }

  async function ask(e) {
    e.preventDefault()
    if (!question.trim()) return
    const q = question
    setQuestion('')
    setError('')
    setMessages((m) => [...m, { role: 'user', text: q }])
    setLoading('Recherche dans la vidéo…')
    try {
      const { answer, sources } = await callVideoMind({ action: 'ask', videoId: video.id, question: q })
      setMessages((m) => [...m, { role: 'ai', text: answer, sources }])
    } catch (err) {
      setError(err.message)
    }
    setLoading('')
  }

  // Fait sauter le lecteur YouTube au moment voulu
  function seek(sec) {
    const player = playerRef.current?.contentWindow
    player?.postMessage(JSON.stringify({ event: 'command', func: 'seekTo', args: [sec, true] }), '*')
    player?.postMessage(JSON.stringify({ event: 'command', func: 'playVideo', args: [] }), '*')
  }

  const youtubeId = video && getYoutubeId(video.youtube_url)

  return (
    <div className="app">
      <header>
        <h1>VIDEO MIND</h1>
        <p>Le Ctrl+F de la vidéo : posez une question, sautez au bon passage.</p>
      </header>

      <form className="row" onSubmit={analyze}>
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="Collez un lien YouTube…"
        />
        <button disabled={!!loading}>Analyser</button>
      </form>

      {videos.length > 0 && (
        <div className="library">
          {videos.map((v) => (
            <button
              key={v.id}
              className={video?.id === v.id ? 'chip active' : 'chip'}
              onClick={() => openVideo(v)}
            >
              {v.title ?? 'Sans titre'}
            </button>
          ))}
        </div>
      )}

      {loading && <p className="status">{loading}</p>}
      {error && <p className="error">{error}</p>}

      {video && (
        <main>
          <section className="left">
            <iframe
              ref={playerRef}
              src={`https://www.youtube.com/embed/${youtubeId}?enablejsapi=1`}
              title={video.title}
              allow="autoplay; encrypted-media"
              allowFullScreen
            />
            <p className="summary">{video.summary}</p>
            <div className="transcript">
              {segments.map((s) => (
                <p key={s.id} onClick={() => seek(s.start_sec)}>
                  <span className="time">{formatTime(s.start_sec)}</span> {s.text}
                </p>
              ))}
            </div>
          </section>

          <section className="right">
            <div className="messages">
              {messages.length === 0 && (
                <p className="hint">Exemple : « À quel moment parle-t-on de … ? »</p>
              )}
              {messages.map((m, i) => (
                <div key={i} className={`msg ${m.role}`}>
                  <p>{m.text}</p>
                  {m.sources?.map((s) => (
                    <button key={s.id} className="source" onClick={() => seek(s.start_sec)}>
                      ▶ {formatTime(s.start_sec)} — « {s.text.slice(0, 80)}… »
                    </button>
                  ))}
                </div>
              ))}
            </div>
            <form className="row" onSubmit={ask}>
              <input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Posez votre question sur la vidéo…"
              />
              <button disabled={!!loading}>Demander</button>
            </form>
          </section>
        </main>
      )}
    </div>
  )
}

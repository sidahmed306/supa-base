import { useEffect, useState } from 'react'
import Intro from './Intro'
import Landing from './Landing'
import Workspace from './Workspace'
import './App.css'

// Deux pages : l'accueil (/) et l'application (/#/app). Le bouton retour du navigateur fonctionne.
const viewFromUrl = () => (window.location.hash === '#/app' ? 'app' : 'landing')

export default function App() {
  const [view, setView] = useState(viewFromUrl)
  const [showIntro, setShowIntro] = useState(() => !localStorage.getItem('videomind_intro_seen'))

  useEffect(() => {
    const onPop = () => setView(viewFromUrl())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  function go(next) {
    if (next === view) return
    window.history.pushState(null, '', next === 'app' ? '#/app' : window.location.pathname)
    setView(next)
    window.scrollTo(0, 0)
  }

  function closeIntro() {
    localStorage.setItem('videomind_intro_seen', '1')
    setShowIntro(false)
  }

  return (
    <>
      {showIntro && (
        <Intro
          onClose={closeIntro}
          onStart={() => {
            closeIntro()
            go('app')
          }}
        />
      )}
      <div className="bg" aria-hidden="true">
        <span className="light a" />
        <span className="light b" />
        <span className="grid-lines" />
      </div>
      <div className="page" key={view}>
        {view === 'landing' ? (
          <Landing onStart={() => go('app')} onDemo={() => setShowIntro(true)} />
        ) : (
          <Workspace onHome={() => go('landing')} onDemo={() => setShowIntro(true)} />
        )}
      </div>
    </>
  )
}

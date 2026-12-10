// Page d'accueil de VIDEO MIND. Les visuels sont des aperçus illustratifs de l'interface.

function Logo() {
  return (
    <span className="logo">
      <span className="logo-mark">▶</span> VIDEO <span>MIND</span>
    </span>
  )
}

// Aperçu animé du produit : lecteur, question, réponse et timestamp cliquable
function Mockup() {
  return (
    <div className="mockup" aria-hidden="true">
      <div className="mk-bar">
        <i /><i /><i />
        <span>videomind.app</span>
      </div>
      <div className="mk-body">
        <div className="mk-left">
          <div className="mk-screen">
            <div className="mk-slide a">
              <small>Cours · Informatique</small>
              <strong>Introduction aux bases de données</strong>
              <em /><em /><em />
            </div>
            <div className="mk-slide b">
              <small>12:35</small>
              <strong>Bases de données relationnelles</strong>
              <div className="mk-tables"><span /><b /><span /></div>
            </div>
          </div>
          <div className="mk-track">
            <span className="mk-hl" />
            <span className="mk-fill" />
          </div>
        </div>
        <div className="mk-right">
          <div className="mk-q">Qu’est-ce qu’une base de données relationnelle ?</div>
          <div className="mk-thinking"><i /><i /><i /></div>
          <div className="mk-a">
            <p>Elle organise l’information en tables reliées entre elles par des relations.</p>
            <div className="mk-chip">
              <span>▶ 12:35</span> Comprendre les bases relationnelles
              <svg className="mk-cursor" viewBox="0 0 24 24" width="22" height="22"><path d="M4 2l16 9-7 2-3 7z" fill="white" stroke="#0b1020" strokeWidth="1.5" strokeLinejoin="round" /></svg>
            </div>
          </div>
        </div>
      </div>
      <p className="mk-note">Aperçu illustratif de l’interface</p>
    </div>
  )
}

const FEATURES = [
  {
    icon: (
      <svg viewBox="0 0 24 24"><path d="M4 5h16v11H8l-4 4z" /></svg>
    ),
    title: 'Posez n’importe quelle question',
    text: 'En langage naturel, comme à un professeur. Pas de mots-clés, pas de recherche manuelle.',
  },
  {
    icon: (
      <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" /><path d="M9 12l2 2 4-4" /></svg>
    ),
    title: 'Comprenez le contenu',
    text: 'Gemini répond uniquement à partir de ce qui est réellement dit dans la vidéo. Rien n’est inventé.',
  },
  {
    icon: (
      <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" /><path d="M12 7v5l3 2" /></svg>
    ),
    title: 'Trouvez le moment exact',
    text: 'Chaque réponse cite les passages qui la justifient. Un clic, et le lecteur y saute.',
  },
]

export default function Landing({ onStart, onDemo }) {
  return (
    <div className="landing">
      <nav className="nav">
        <Logo />
        <div className="nav-links">
          <a href="#features">Fonctionnalités</a>
          <a href="#usecases">Cas d’usage</a>
          <button className="ghost" onClick={onDemo}>Voir la démo</button>
          <button onClick={onStart}>Ouvrir l’app</button>
        </div>
      </nav>

      <header className="l-hero">
        <span className="pill">✦ IA vidéo · Gemini × Supabase</span>
        <h1>
          Ne regardez plus seulement les vidéos.
          <br />
          <span>Comprenez-les.</span>
        </h1>
        <p>Posez n’importe quelle question. Trouvez le moment exact.</p>
        <div className="cta-row">
          <button className="big" onClick={onStart}>Commencer maintenant →</button>
          <button className="ghost big" onClick={onDemo}>▶ Voir la démo · 30 s</button>
        </div>
        <Mockup />
      </header>

      <section id="features" className="l-section">
        <p className="eyebrow">Fonctionnalités</p>
        <h2>Une vidéo devient une source qu’on peut interroger.</h2>
        <div className="features">
          {FEATURES.map((f) => (
            <article key={f.title} className="feature">
              <span className="f-icon">{f.icon}</span>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="usecases" className="l-section">
        <p className="eyebrow">Cas d’usage</p>
        <h2>Pour apprendre. Pour retrouver. Pour tout le reste.</h2>

        <div className="usecase">
          <div className="uc-text">
            <span className="uc-tag">🎓 Éducation</span>
            <h3>Les étudiants retrouvent la notion qu’ils n’ont pas comprise.</h3>
            <p>
              Un cours d’une heure, une notion floue. L’étudiant pose sa question, obtient une explication claire tirée du
              cours, et revoit le passage exact du professeur.
            </p>
          </div>
          <div className="uc-visual edu" aria-hidden="true">
            <div className="uc-q">Peux-tu m’expliquer la normalisation ?</div>
            <div className="uc-a">
              La normalisation évite la redondance en répartissant les données dans plusieurs tables…
              <span className="uc-chip">▶ 12:35</span>
            </div>
          </div>
        </div>

        <div className="usecase reverse">
          <div className="uc-text">
            <span className="uc-tag">🎬 Films et documentaires</span>
            <h3>Retrouvez une scène sans faire défiler toute la vidéo.</h3>
            <p>
              « À quel moment le personnage découvre-t-il le secret ? » VIDEO MIND vous répond et vous emmène directement à la
              scène.
            </p>
          </div>
          <div className="uc-visual film" aria-hidden="true">
            <div className="uc-q">À quel moment découvre-t-il le secret ?</div>
            <div className="uc-a">
              Il le découvre en lisant la lettre cachée dans le grenier.
              <span className="uc-chip">▶ 4:32</span>
            </div>
          </div>
        </div>
      </section>

      <section className="cta-band">
        <h2>
          N’importe quelle vidéo. N’importe quelle question.
          <br />
          <span>La réponse est à un instant.</span>
        </h2>
        <button className="big" onClick={onStart}>Commencer l’exploration →</button>
      </section>

      <footer className="l-footer">
        <Logo />
        <p>Construit pour le Supabase Builder Day · React, Supabase, Google Gemini</p>
      </footer>
    </div>
  )
}

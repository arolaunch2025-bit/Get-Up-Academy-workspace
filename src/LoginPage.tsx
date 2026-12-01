import { useState } from 'react'
import type { FormEvent } from 'react'
import { LockKeyhole, Mail } from 'lucide-react'
import { supabase } from './lib/supabase'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) {
      setError('La connexion à Supabase est indisponible. Vérifiez le fichier .env.local.')
      return
    }

    setError('')
    setLoading(true)
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    setLoading(false)

    if (signInError) {
      setError(
        signInError.message === 'Invalid login credentials'
          ? 'Adresse e-mail ou mot de passe incorrect.'
          : signInError.message,
      )
    }
  }

  if (!supabase) {
    return (
      <main className="auth">
        <section className="authbox">
          <div className="logo">GU</div>
          <small>GET-UP ACADEMY</small>
          <h1>Get-Up Workspace</h1>
          <p>La connexion à Supabase n'est pas configurée.</p>
          <p className="error">Ajoutez VITE_SUPABASE_URL et VITE_SUPABASE_PUBLISHABLE_KEY dans votre fichier .env.local, puis relancez le serveur.</p>
        </section>
      </main>
    )
  }

  return (
    <main className="auth">
      <form className="authbox" onSubmit={handleSubmit}>
        <div className="logo">GU</div>
        <small>GET-UP ACADEMY</small>
        <h1>Bienvenue dans Workspace</h1>
        <p>Connectez-vous pour retrouver votre espace de recherche, de création et de collaboration.</p>

        <label htmlFor="workspace-email">Adresse e-mail</label>
        <div className="login-input">
          <Mail aria-hidden="true" />
          <input
            id="workspace-email"
            type="email"
            autoComplete="username"
            placeholder="vous@exemple.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </div>

        <label htmlFor="workspace-password">Mot de passe</label>
        <div className="login-input">
          <LockKeyhole aria-hidden="true" />
          <input
            id="workspace-password"
            type="password"
            autoComplete="current-password"
            placeholder="Votre mot de passe"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </div>

        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary wide" type="submit" disabled={loading}>
          {loading ? 'Connexion…' : 'Se connecter'}
        </button>
        <small className="hint">Accès réservé aux membres invités par l'administrateur.</small>
      </form>
    </main>
  )
}

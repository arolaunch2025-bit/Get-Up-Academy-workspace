import { useState } from 'react'
import type { FormEvent } from 'react'
import { LockKeyhole, Mail, UserRound } from 'lucide-react'
import { supabase } from './lib/supabase'

export default function LoginPage() {
  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(false)

  function changeMode(next: 'login' | 'signup' | 'reset') {
    setMode(next)
    setError('')
    setNotice('')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) {
      setError('La connexion à Supabase est indisponible. Vérifiez le fichier .env.local.')
      return
    }

    setError('')
    setNotice('')
    setLoading(true)

    if (mode === 'signup') {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { display_name: name.trim() } },
      })
      setLoading(false)
      if (signUpError) {
        setError(signUpError.message.includes('Signups not allowed')
          ? 'Les inscriptions sont désactivées dans Supabase. Activez Enable Sign Ups dans Authentication → Settings.'
          : signUpError.message)
        return
      }
      if (data.session) {
        setNotice('Compte créé. Votre espace de travail est prêt.')
      } else {
        setNotice('Compte créé. Vérifiez votre boîte e-mail pour confirmer votre adresse, puis connectez-vous.')
        setMode('login')
      }
      return
    }

    if (mode === 'reset') {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim())
      setLoading(false)
      if (resetError) setError(resetError.message)
      else setNotice('Si cette adresse possède un compte, un lien de réinitialisation vient de lui être envoyé.')
      return
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    setLoading(false)
    if (signInError) {
      setError(signInError.message === 'Invalid login credentials'
        ? 'Adresse e-mail ou mot de passe incorrect. Si le compte a été créé depuis le tableau de bord Supabase, utilisez « Mot de passe oublié ? » pour définir son mot de passe.'
        : signInError.message)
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
        <h1>{mode === 'signup' ? 'Créer votre compte' : mode === 'reset' ? 'Réinitialiser le mot de passe' : 'Bienvenue dans Workspace'}</h1>
        <p>{mode === 'signup'
          ? 'Créez votre compte pour rejoindre l’espace de travail collaboratif.'
          : mode === 'reset'
            ? 'Recevez un lien pour choisir un nouveau mot de passe.'
            : 'Connectez-vous pour retrouver votre espace de recherche, de création et de collaboration.'}</p>

        {mode === 'signup' && <>
          <label htmlFor="workspace-name">Nom complet</label>
          <div className="login-input">
            <UserRound aria-hidden="true" />
            <input id="workspace-name" type="text" autoComplete="name" placeholder="Votre nom" value={name} onChange={(event) => setName(event.target.value)} required />
          </div>
        </>}

        <label htmlFor="workspace-email">Adresse e-mail</label>
        <div className="login-input">
          <Mail aria-hidden="true" />
          <input id="workspace-email" type="email" autoComplete="email" placeholder="vous@exemple.com" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </div>

        {mode !== 'reset' && <>
          <label htmlFor="workspace-password">Mot de passe</label>
          <div className="login-input">
            <LockKeyhole aria-hidden="true" />
            <input id="workspace-password" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} placeholder={mode === 'signup' ? 'Au moins 6 caractères' : 'Votre mot de passe'} minLength={mode === 'signup' ? 6 : undefined} value={password} onChange={(event) => setPassword(event.target.value)} required />
          </div>
        </>}

        {error && <p className="error" role="alert">{error}</p>}
        {notice && <p className="auth-notice" role="status">{notice}</p>}
        <button className="primary wide" type="submit" disabled={loading}>
          {loading ? 'Veuillez patienter…' : mode === 'signup' ? 'Créer mon compte' : mode === 'reset' ? 'Envoyer le lien' : 'Se connecter'}
        </button>

        <div className="auth-links">
          {mode === 'login' ? <>
            <button type="button" onClick={() => changeMode('signup')}>Créer un compte</button>
            <button type="button" onClick={() => changeMode('reset')}>Mot de passe oublié ?</button>
          </> : <button type="button" onClick={() => changeMode('login')}>Retour à la connexion</button>}
        </div>
        <small className="hint">Un compte suffit pour rejoindre le workspace. Aucun ajout manuel n'est nécessaire.</small>
      </form>
    </main>
  )
}

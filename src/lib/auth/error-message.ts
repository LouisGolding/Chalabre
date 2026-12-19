import type { AuthError } from '@supabase/supabase-js'

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'Email ou mot de passe incorrect.',
  email_not_confirmed: 'Adresse e-mail non confirmée — vérifie ta boîte mail (et les spams).',
  user_already_exists: 'Un compte existe déjà avec cet email. Connecte-toi.',
  email_exists: 'Un compte existe déjà avec cet email. Connecte-toi.',
  email_address_invalid: 'Cette adresse e-mail n’est pas valide.',
  validation_failed: 'Cette adresse e-mail n’est pas valide.',
  weak_password: 'Ce mot de passe est trop simple. Choisis-en un plus long.',
  same_password: 'Le nouveau mot de passe doit être différent de l’ancien.',
  over_email_send_rate_limit: 'Trop d’e-mails envoyés. Attends quelques minutes puis réessaie.',
  over_request_rate_limit: 'Trop de tentatives. Attends quelques minutes puis réessaie.',
}

export function authErrorMessage(error: AuthError): string {
  if (error.name === 'AuthRetryableFetchError') {
    return 'Le service ne répond pas. Vérifie ta connexion puis réessaie.'
  }
  return MESSAGES[error.code ?? ''] ?? error.message
}

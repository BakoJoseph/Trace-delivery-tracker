import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth'
import { auth, googleProvider } from '../firebase'

function requireFirebaseAuth() {
  if (!auth) throw new Error('Add your Firebase web app settings to .env.local to enable authentication.')
  return auth
}

export async function signInWithEmail(email, password) {
  return signInWithEmailAndPassword(requireFirebaseAuth(), email, password)
}

export async function createAccountWithEmail(name, email, password) {
  const credential = await createUserWithEmailAndPassword(requireFirebaseAuth(), email, password)
  if (name.trim()) await updateProfile(credential.user, { displayName: name.trim() })
  return credential
}

export async function signInWithGoogle() {
  return signInWithPopup(requireFirebaseAuth(), googleProvider)
}

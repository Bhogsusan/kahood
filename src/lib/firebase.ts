import { initializeApp, type FirebaseApp } from 'firebase/app'
import { connectAuthEmulator, getAuth, signInAnonymously, signOut, type Auth, type User } from 'firebase/auth'
import { connectDatabaseEmulator, getDatabase, onValue, ref, type Database } from 'firebase/database'

/** `npm run dev:local` sets this and runs Firebase's emulator — no account needed. */
const useEmulator = import.meta.env.VITE_USE_EMULATOR === 'true'
const EMULATOR_PROJECT = 'demo-kahood'

const config = useEmulator
  ? {
      apiKey: 'demo-key',
      projectId: EMULATOR_PROJECT,
      // The emulator loads database.rules.json into the project's default instance name.
      databaseURL: `http://${location.hostname}:9000?ns=${EMULATOR_PROJECT}-default-rtdb`,
      appId: 'demo-app',
    }
  : {
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
      databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
      appId: import.meta.env.VITE_FIREBASE_APP_ID,
    }

export const isFirebaseConfigured = Boolean(config.apiKey && config.databaseURL)

let cached: { app: FirebaseApp; auth: Auth; db: Database } | undefined

export function fb() {
  if (!isFirebaseConfigured) throw new Error('Firebase is not configured. See README → Firebase setup.')
  if (cached) return cached
  const app = initializeApp(config)
  const auth = getAuth(app)
  const db = getDatabase(app)
  if (useEmulator) {
    // Use the page's host so phones on the same Wi-Fi reach the emulator on this computer.
    connectAuthEmulator(auth, `http://${location.hostname}:9099`, { disableWarnings: true })
    connectDatabaseEmulator(db, location.hostname, 9000)
  }
  // Keep a running estimate of server time so every device agrees on the countdown.
  onValue(ref(db, '.info/serverTimeOffset'), (s) => (serverOffset = s.val() ?? 0))
  cached = { app, auth, db }
  return cached
}

let serverOffset = 0
/** Current time on Firebase's clock (ms). */
export const serverNow = () => Date.now() + serverOffset

/** Each device gets a stable anonymous id, so a refreshed phone rejoins as the same player. */
export async function ensureUser(): Promise<User> {
  const { auth } = fb()
  await auth.authStateReady()
  const user = auth.currentUser
  if (user) {
    try {
      // A saved sign-in can go stale (e.g. the anonymous account was cleaned up). Check it still works.
      await withTimeout(user.getIdToken(), 8000)
      return user
    } catch {
      await signOut(auth).catch(() => {})
    }
  }
  return (await signInAnonymously(auth)).user
}

const withTimeout = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<T>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))])

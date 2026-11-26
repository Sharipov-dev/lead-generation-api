#!/usr/bin/env node
// Dev helper: signs in to Firebase Auth with email/password and prints an ID token
// to paste into Swagger "Authorize" or use with curl.
//
//   npm run token -- <email> <password>            sign in
//   npm run token -- <email> <password> --signup   create the user first
//
// Google sign-in can't be done from a terminal — for Google accounts take the token
// from the frontend: `await auth.currentUser.getIdToken()`.
import 'dotenv/config';

const [email, password, flag] = process.argv.slice(2);
const apiKey = process.env.FIREBASE_WEB_API_KEY;

if (!email || !password) {
  console.error('Usage: npm run token -- <email> <password> [--signup]');
  process.exit(1);
}
if (!apiKey) {
  console.error('FIREBASE_WEB_API_KEY is not set in .env');
  process.exit(1);
}

const action = flag === '--signup' ? 'signUp' : 'signInWithPassword';
const res = await fetch(
  `https://identitytoolkit.googleapis.com/v1/accounts:${action}?key=${apiKey}`,
  {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  },
);
const body = await res.json();

if (!res.ok) {
  console.error(`Firebase error: ${body.error?.message ?? res.statusText}`);
  process.exit(1);
}

console.error(`uid: ${body.localId}  (expires in ${body.expiresIn}s)\n`);
console.log(body.idToken);

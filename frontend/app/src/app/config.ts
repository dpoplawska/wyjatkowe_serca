export const API = process.env.REACT_APP_API_URL ?? '';
// "Sign in with Google" for the parent panel (/rodzic). The backend checks
// tokens against the same client id (PARENT_GOOGLE_CLIENT_ID).
export const GOOGLE_CLIENT_ID =
  process.env.REACT_APP_GOOGLE_CLIENT_ID ??
  '38835307240-5reop4t95r6ago759sidhk9o6r7jvsgj.apps.googleusercontent.com';

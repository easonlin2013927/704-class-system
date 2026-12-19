// The official App/Auth packages corresponding to the existing Firebase 12.6.0
// distribution. Do not install unrelated database/Firestore client packages.
export {initializeApp} from '@firebase/app';
export {initializeAuth,inMemoryPersistence,browserPopupRedirectResolver,GoogleAuthProvider,GithubAuthProvider,OAuthProvider,signInWithPopup,signOut} from '@firebase/auth';

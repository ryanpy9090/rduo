import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  onAuthStateChanged,
  signOut
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js';
import { firebaseConfig, isFirebaseConfigured } from './firebase-config.js';

let auth = null;
let googleProvider = null;

if (isFirebaseConfigured()) {
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  googleProvider = new GoogleAuthProvider();

  getRedirectResult(auth)
    .then((result) => {
      if (result && result.user) {
        syncAuthUser(result.user);
        if (isAuthPage()) {
          window.location.href = 'index.html';
        }
      }
    })
    .catch((err) => {
      showAuthNotice(formatAuthError(err), true);
    });

  onAuthStateChanged(auth, (user) => {
    syncAuthUser(user);
    updateHeaderAuthUI(user);
  });
}

function isAuthPage() {
  const path = window.location.pathname.toLowerCase();
  return path.endsWith('/signin.html') || path.endsWith('/signup.html');
}

function syncAuthUser(user) {
  if (user) {
    const displayName = user.displayName || user.email || 'Rduo User';
    window.rduoAuthUser = {
      displayName: user.displayName || '',
      email: user.email || '',
      photoURL: user.photoURL || '',
      uid: user.uid
    };
    window.rduoUserName = displayName;
    localStorage.setItem('rduoUserName', displayName);
    localStorage.setItem('rduo_user_name', displayName);
  } else {
    window.rduoAuthUser = null;
    window.rduoUserName = null;
  }
}

function showAuthNotice(message, isError = false) {
  const inlineEl = document.getElementById('authNotice');
  if (inlineEl) {
    inlineEl.textContent = message;
    inlineEl.classList.toggle('error', isError);
    inlineEl.hidden = false;
  }
  if (typeof window.showToast === 'function') {
    window.showToast(message, 5000);
  }
}

function formatAuthError(err) {
  if (!err || !err.code) return 'Google sign-in failed. Please try again.';
  if (err.code === 'auth/popup-closed-by-user') return 'Sign-in popup was closed before completing.';
  if (err.code === 'auth/unauthorized-domain') return 'Add 127.0.0.1 to Firebase Console -> Authentication -> Authorized domains.';
  return err.message || 'Google sign-in failed. Please try again.';
}

function updateHeaderAuthUI(user) {
  const actions = document.querySelector('.header-actions');
  if (!actions) return;
  const signInLink = actions.querySelector('a[href="signin.html"]');
  const signUpLink = actions.querySelector('a[href="signup.html"]');
  const existingPill = actions.querySelector('.auth-user-pill');
  if (existingPill) existingPill.remove();

  if (user) {
    if (signInLink) signInLink.style.display = 'none';
    if (signUpLink) signUpLink.style.display = 'none';
    const pill = document.createElement('div');
    pill.className = 'auth-user-pill';
    const nameSpan = document.createElement('span');
    nameSpan.className = 'auth-user-name';
    nameSpan.textContent = user.displayName || user.email || 'Account';
    const signOutBtn = document.createElement('button');
    signOutBtn.type = 'button';
    signOutBtn.className = 'btn btn-text auth-signout-btn';
    signOutBtn.textContent = 'Sign Out';
    signOutBtn.addEventListener('click', () => signOutUser());
    pill.appendChild(nameSpan);
    pill.appendChild(signOutBtn);
    actions.appendChild(pill);
  } else {
    if (signInLink) signInLink.style.display = '';
    if (signUpLink) signUpLink.style.display = '';
  }
}

export async function signInWithGoogle() {
  if (!isFirebaseConfigured() || !auth || !googleProvider) {
    showAuthNotice(
      'Firebase is not configured yet. Add your Firebase web config in src/firebase-config.js and add 127.0.0.1 to Authorized domains in Firebase Console.',
      false
    );
    return;
  }

  try {
    const result = await signInWithPopup(auth, googleProvider);
    if (result && result.user) {
      syncAuthUser(result.user);
      window.location.href = 'index.html';
    }
  } catch (err) {
    if (err && err.code === 'auth/popup-blocked') {
      await signInWithRedirect(auth, googleProvider);
      return;
    }
    showAuthNotice(formatAuthError(err), true);
  }
}

export async function signOutUser() {
  if (auth) {
    await signOut(auth);
  }
  syncAuthUser(null);
  localStorage.removeItem('rduoUserName');
  updateHeaderAuthUI(null);
  showAuthNotice('Signed out.', false);
}

window.signInWithGoogle = signInWithGoogle;
window.signOutUser = signOutUser;

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-google-auth]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      signInWithGoogle();
    });
  });
});

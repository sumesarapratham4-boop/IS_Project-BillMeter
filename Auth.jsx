import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff, ArrowRight, Zap, ShieldCheck } from 'lucide-react'
import { api, useApi, useAuth } from './api.jsx'
import { AuthArt, Logo } from './art.jsx'
import { Field, Spinner } from './ui.jsx'
import {
signInWithEmailAndPassword,
  signInWithPopup,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  confirmPasswordReset,
  verifyPasswordResetCode,
  signOut
} from 'firebase/auth'

import {
  doc,
  setDoc,
  collection,
  serverTimestamp
} from 'firebase/firestore'

import {
  auth,
  db,
  googleProvider
} from './firebase'

import { loadFirebaseUser } from './api.jsx'

function Layout({ mode, title, sub, children }) {
  return <div className="auth"><div className="auth-art"><Link to="/"><Logo light /></Link><div><AuthArt mode={mode} /><h2>Billing you can verify, usage you can trust.</h2><p>Multi-tenant metering, invoicing and a tamper-evident audit ledger in one place.</p></div><span className="gap sm" style={{ color: '#c7d2fe' }}><ShieldCheck size={15} />bcrypt · JWT · two-factor · role-based access</span></div>
    <div className="auth-form"><div className="auth-box"><div className="no-print" style={{ marginBottom: 26 }}><Link to="/"><Logo /></Link></div><h1>{title}</h1><p>{sub}</p>{children}</div></div></div>
}
const Alert = ({ children }) => children ? <div className="alert bad">{children}</div> : null
function Password({ value, onChange, label = 'Password', placeholder, autoComplete }) {
  const [show, setShow] = useState(false)
  return <Field label={label}><div className="pw"><input type={show ? 'text' : 'password'} value={value} onChange={onChange} placeholder={placeholder} autoComplete={autoComplete} required /><button type="button" className="icon-btn" onClick={() => setShow(!show)} aria-label="Toggle password visibility">{show ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></Field>
}
const strength = p => [p.length >= 8, /[A-Z]/.test(p), /[a-z]/.test(p) && /\d/.test(p), p.length >= 12 || /[^A-Za-z0-9]/.test(p)].filter(Boolean).length
const Strength = ({ p }) => { const s = strength(p), c = ['#ef4444', '#f59e0b', '#eab308', '#10b981', '#10b981'][s]; return p ? <><div className="strength">{[0, 1, 2, 3].map(i => <i key={i} style={{ background: i < s ? c : undefined }} />)}</div><small className="muted">{['Very weak', 'Weak', 'Fair', 'Good', 'Strong'][s]} — use 8+ characters with upper, lower and a number</small></> : null }


export function Login() {
  const { me, setMe } = useAuth();
  const nav = useNavigate();

  const [f, setF] = useState({
    email: '',
    password: ''
  });

  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  if (me) {
    return (
      <Navigate
        to={
          me.user.role === 'superadmin'
            ? '/admin'
            : '/app/dashboard'
        }
        replace
      />
    );
  }

  // EMAIL AND PASSWORD LOGIN
  async function submit(e) {
    e.preventDefault();

    setBusy(true);
    setErr('');

    try {
      const result = await signInWithEmailAndPassword(
        auth,
        f.email,
        f.password
      );

      const profile = await loadFirebaseUser(result.user);

      if (!profile) {
        await signOut(auth);

        throw new Error(
          'Your BillMeter user profile was not found.'
        );
      }

      setMe(profile);

      nav(
        profile.user.role === 'superadmin'
          ? '/admin'
          : '/app/dashboard'
      );

    } catch (error) {
      console.error(error);
      setErr(error.message);
    } finally {
      setBusy(false);
    }
  }

  // GOOGLE LOGIN
  async function googleLogin() {
    setBusy(true);
    setErr('');

    try {
      const result = await signInWithPopup(
        auth,
        googleProvider
      );

      const profile = await loadFirebaseUser(result.user);

      if (!profile) {
        await signOut(auth);

        throw new Error(
          'No BillMeter account is linked to this Google account. Please register first.'
        );
      }

      setMe(profile);

      nav(
        profile.user.role === 'superadmin'
          ? '/admin'
          : '/app/dashboard'
      );

    } catch (error) {
      console.error(error);

      if (error.code === 'auth/popup-closed-by-user') {
        setErr('Google sign-in was cancelled.');
      } else {
        setErr(error.message);
      }

    } finally {
      setBusy(false);
    }
  }

  return (
    <Layout
      mode="login"
      title="Welcome back"
      sub="Sign in to your BillMeter workspace."
    >

      {/* EMAIL LOGIN FORM */}

      <form onSubmit={submit}>

        <Alert>{err}</Alert>

        <Field label="Work email">
          <input
            type="email"
            value={f.email}
            onChange={e =>
              setF({ ...f, email: e.target.value })
            }
            placeholder="you@company.com"
            autoComplete="email"
            required
          />
        </Field>

        <Password
          value={f.password}
          onChange={e =>
            setF({ ...f, password: e.target.value })
          }
          placeholder="Your password"
          autoComplete="current-password"
        />

        <div
          className="row"
          style={{ margin: '-4px 0 16px' }}
        >
          <span />
          <Link to="/forgot" className="sm">
            Forgot password?
          </Link>
        </div>

        <button
          type="submit"
          className="btn pri block lg"
          disabled={busy}
        >
          {busy ? 'Signing in…' : 'Sign in'}
          <ArrowRight size={18} />
        </button>

      </form>

      {/* GOOGLE LOGIN BUTTON */}

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          margin: '22px 0'
        }}
      >
        <div style={{
          height: 1,
          background: 'var(--line, #ddd)',
          flex: 1
        }} />

        <span className="muted sm">OR</span>

        <div style={{
          height: 1,
          background: 'var(--line, #ddd)',
          flex: 1
        }} />
      </div>

      <button
        type="button"
        className="btn block"
        onClick={googleLogin}
        disabled={busy}
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          gap: 10,
          width: '100%'
        }}
      >
        <img
          src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
          alt="Google"
          width="19"
          height="19"
        />

        Continue with Google
      </button>
      
      {/* GOOGLE SIGN-UP BUTTON */}

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          margin: '22px 0'
        }}
      >
        <div
          style={{
            height: 1,
            background: 'var(--line, #ddd)',
            flex: 1
          }}
        />

        <span className="muted sm">OR</span>

        <div
          style={{
            height: 1,
            background: 'var(--line, #ddd)',
            flex: 1
          }}
        />
      </div>

      <button
        type="button"
        className="btn block"
        onClick={googleSignUp}
        disabled={busy}
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          gap: 10,
          width: '100%',
          marginBottom: 16
        }}
      >
        <img
          src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
          alt="Google"
          width="19"
          height="19"
        />

        {busy ? 'Please wait…' : 'Sign up with Google'}
      </button>


      <p
        className="muted"
        style={{
          textAlign: 'center',
          marginTop: 16
        }}
      >
        New to BillMeter?{' '}
        <Link to="/register">
          <b>Create a workspace</b>
        </Link>
      </p>

    </Layout>
  );
}


export function Register() {
  const { me, setMe } = useAuth();
  const nav = useNavigate();

  const [f, setF] = useState({
    orgName: '',
    name: '',
    email: '',
    password: '',
    confirm: ''
  });

  const [agree, setAgree] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  if (me) {
    return <Navigate to="/app/dashboard" replace />;
  }

  const set = k => e =>
    setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setErr('');

    if (f.password !== f.confirm) {
      setErr('Passwords do not match');
      return;
    }

    if (f.password.length < 8) {
      setErr('Password must contain at least 8 characters');
      return;
    }

    if (!agree) {
      setErr('Please accept the terms');
      return;
    }

    setBusy(true);

    let createdUser = null;

    try {

      // CREATE FIREBASE ACCOUNT

      const result = await createUserWithEmailAndPassword(
        auth,
        f.email,
        f.password
      );

      createdUser = result.user;

      await updateProfile(createdUser, {
        displayName: f.name
      });

      // CREATE TENANT DOCUMENT

      const tenantRef = doc(collection(db, 'tenants'));

      // CREATE USER DOCUMENT

      const userRef = doc(
        db,
        'users',
        createdUser.uid
      );

      await setDoc(tenantRef, {
        name: f.orgName,
        ownerId: createdUser.uid,
        plan_id: 'starter',
        createdAt: serverTimestamp()
      });

      await setDoc(userRef, {
        name: f.name,
        email: f.email,
        role: 'owner',
        tenantId: tenantRef.id,
        createdAt: serverTimestamp()
      });

      // LOAD PROFILE

      const profile = await loadFirebaseUser(createdUser);

      if (!profile) {
        throw new Error('Unable to load your profile');
      }

      setMe(profile);

      nav('/app/dashboard');

    } catch (error) {

      console.error(error);

      // Avoid leaving a partially created signed-in session.
      if (createdUser) {
        await signOut(auth).catch(() => {});
      }

      setErr(error.message);

    } finally {
      setBusy(false);
    }
  }

  return (
    <Layout
      mode="register"
      title="Create your workspace"
      sub="Start on the Starter plan. Upgrade any time."
    >

      <form onSubmit={submit}>

        <Alert>{err}</Alert>

        <Field label="Organization name">
          <input
            value={f.orgName}
            onChange={set('orgName')}
            placeholder="Acme Corp"
            required
          />
        </Field>

        <Field label="Your full name">
          <input
            value={f.name}
            onChange={set('name')}
            placeholder="Your full name"
            autoComplete="name"
            required
          />
        </Field>

        <Field label="Work email">
          <input
            type="email"
            value={f.email}
            onChange={set('email')}
            placeholder="you@company.com"
            autoComplete="email"
            required
          />
        </Field>

        <Password
          value={f.password}
          onChange={set('password')}
          placeholder="Create a strong password"
          autoComplete="new-password"
        />

        <div style={{ margin: '-8px 0 14px' }}>
          <Strength p={f.password} />
        </div>

        <Password
          label="Confirm password"
          value={f.confirm}
          onChange={set('confirm')}
          placeholder="Repeat your password"
          autoComplete="new-password"
        />

        <label
          className="gap sm"
          style={{
            margin: '4px 0 16px',
            alignItems: 'flex-start'
          }}
        >
          <input
            type="checkbox"
            style={{
              width: 'auto',
              marginTop: 3
            }}
            checked={agree}
            onChange={e => setAgree(e.target.checked)}
          />

          I agree to the Terms of Service and Privacy Policy
        </label>

        <button
          type="submit"
          className="btn pri block lg"
          disabled={busy || !agree}
        >
          {busy ? 'Creating account…' : 'Create workspace'}
          <ArrowRight size={18} />
        </button>

      </form>

      <p
        className="muted"
        style={{
          textAlign: 'center',
          marginTop: 16
        }}
      >
        Already have an account?{' '}
        <Link to="/login">
          <b>Sign in</b>
        </Link>
      </p>

    </Layout>
  );
}

  // GOOGLE SIGN-UP / CREATE WORKSPACE
  async function googleSignUp() {
    setErr('');

    if (!f.orgName.trim()) {
      setErr('Please enter your organization name first.');
      return;
    }

    if (!agree) {
      setErr('Please accept the Terms of Service and Privacy Policy.');
      return;
    }

    setBusy(true);

    try {
      // Open Google account selection
      const result = await signInWithPopup(auth, googleProvider);
      const googleUser = result.user;

      // Check whether this Google account already has a workspace
      const existingProfile = await loadFirebaseUser(googleUser);

      if (existingProfile) {
        setMe(existingProfile);

        nav(
          existingProfile.user.role === 'superadmin'
            ? '/admin'
            : '/app/dashboard'
        );

        return;
      }

      // Use Google's profile information
      const userName =
        googleUser.displayName ||
        googleUser.email?.split('@')[0] ||
        'User';

      // Create workspace
      const tenantRef = doc(collection(db, 'tenants'));

      await setDoc(tenantRef, {
        name: f.orgName.trim(),
        ownerId: googleUser.uid,
        plan_id: 'starter',
        createdAt: serverTimestamp()
      });

      // Create user profile
      const userRef = doc(db, 'users', googleUser.uid);

      await setDoc(userRef, {
        name: userName,
        email: googleUser.email,
        role: 'owner',
        tenantId: tenantRef.id,
        createdAt: serverTimestamp()
      });

      // Load the new profile
      const profile = await loadFirebaseUser(googleUser);

      if (!profile) {
        throw new Error('Workspace created, but profile could not be loaded.');
      }

      setMe(profile);
      nav('/app/dashboard');

    } catch (error) {
      console.error('Google workspace signup error:', error);

      if (error.code === 'auth/popup-closed-by-user') {
        setErr('Google sign-up was cancelled.');
      } else {
        setErr(error.message || 'Google sign-up failed.');
      }

    } finally {
      setBusy(false);
    }
  }


export function Forgot() {
  const [email, setEmail] = useState('');
  const [out, setOut] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();

    setErr('');
    setBusy(true);

    try {
      await sendPasswordResetEmail(auth, email);

      setOut(true);

    } catch (error) {
      setErr(error.message);

    } finally {
      setBusy(false);
    }
  }

  return (
    <Layout
      mode="login"
      title="Reset your password"
      sub="Enter your email and we’ll send a reset link."
    >

      {out ? (

        <div
          className="alert ok"
          style={{ display: 'block' }}
        >
          If that account exists, a password reset email has been sent. Please check your inbox.
        </div>

      ) : (

        <form onSubmit={submit}>

          <Alert>{err}</Alert>

          <Field label="Email">
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@company.com"
              required
            />
          </Field>

          <button
            className="btn pri block lg"
            disabled={busy}
          >
            {busy ? 'Sending…' : 'Send reset link'}
          </button>

        </form>

      )}

      <p
        className="muted"
        style={{
          textAlign: 'center',
          marginTop: 16
        }}
      >
        <Link to="/login">Back to sign in</Link>
      </p>

    </Layout>
  );
}


export function Reset() {
  const [q] = useSearchParams();
  const nav = useNavigate();

  const [p, setP] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();

    setErr('');

    if (p.length < 8) {
      setErr('Password must contain at least 8 characters');
      return;
    }

    setBusy(true);

    try {
      const code = q.get('oobCode');

      if (!code) {
        throw new Error('Invalid or missing reset link');
      }

      await verifyPasswordResetCode(auth, code);

      await confirmPasswordReset(auth, code, p);

      nav('/login');

    } catch (error) {
      setErr(error.message);

    } finally {
      setBusy(false);
    }
  }

  return (
    <Layout
      mode="login"
      title="Choose a new password"
      sub="Pick a strong password."
    >

      <form onSubmit={submit}>

        <Alert>{err}</Alert>

        <Password
          label="New password"
          value={p}
          onChange={e => setP(e.target.value)}
          autoComplete="new-password"
        />

        <div style={{ margin: '-8px 0 14px' }}>
          <Strength p={p} />
        </div>

        <button
          className="btn pri block lg"
          disabled={busy}
        >
          {busy ? 'Updating…' : 'Update password'}
        </button>

      </form>

    </Layout>
  );
}

export function Invite() {
  const { token } = useParams(), { setMe } = useAuth(), nav = useNavigate(), { data, loading, error } = useApi(`/auth/invite/${token}`)
  const [f, setF] = useState({ name: '', password: '' }), [err, setErr] = useState('')
  if (loading) return <Spinner />
  return <Layout mode="register" title={error ? 'Invitation unavailable' : `Join ${data.org}`} sub={error || `You’ve been invited as ${data.role} (${data.email}).`}>
    {!error && <form onSubmit={async e => { e.preventDefault(); try { setMe(await api('/auth/accept-invite', { method: 'POST', body: { token, ...f } })); nav('/app/dashboard') } catch (x) { setErr(x.message) } }}><Alert>{err}</Alert>
      <Field label="Your full name"><input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} required /></Field>
      <Password label="Create a password" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} autoComplete="new-password" /><div style={{ margin: '-8px 0 14px' }}><Strength p={f.password} /></div><button className="btn pri block lg">Accept invitation</button></form>}</Layout>
}

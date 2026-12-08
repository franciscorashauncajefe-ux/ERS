import { useState } from 'react';
import { api } from './api';
import { pwHint } from './ui.jsx';
export default function Login({ setup, onIn }) {
  const [f, setF] = useState({ name: '', username: '', password: '' }); const [err, setErr] = useState('');
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const go = async () => {
    setErr('');
    try {
      if (setup) await api('/setup', { method: 'POST', body: f });
      const { token } = await api('/login', { method: 'POST', body: f });
      localStorage.setItem('ers_token', token); onIn();
    } catch (x) { setErr(x.message); }
  };
  return (
    <div className="auth">
      <div className="auth-l"><img src="/logo.png" className="auth-logo" alt="Cavite State University logo" /><h1>End Semester Requirements System</h1><p>Cavite State University</p></div>
      <div className="auth-r"><div className="auth-card">
        <h2>{setup ? 'Create Admin account' : 'Welcome back'}</h2>
        <p className="sub">{setup ? 'First setup: this will be the main administrator.' : 'Sign in to continue.'}</p>
        {err && <div className="msg err">{err}</div>}
        {setup && <input placeholder="Full name" value={f.name} onChange={set('name')} />}
        <input placeholder="Username" value={f.username} onChange={set('username')} />
        <input type="password" placeholder="Password" value={f.password} onChange={set('password')} onKeyDown={e => e.key === 'Enter' && go()} />
        {setup && <small className="hint">{pwHint}</small>}
        <button className="btn f big" onClick={go}>{setup ? 'Create Admin & Sign in' : 'Sign in'}</button>
      </div></div>
    </div>
  );
}

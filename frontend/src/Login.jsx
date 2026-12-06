import { useState } from 'react';
import { api } from './api';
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
    <div className="login"><div className="card cb">
      <h2>End Semester Requirements System</h2>
      <p className="sub">{setup ? 'First setup: create the Admin account.' : 'Sign in to continue.'}</p>
      {err && <div className="msg err">{err}</div>}
      {setup && <input placeholder="Full name" value={f.name} onChange={set('name')} />}
      <input placeholder="Username" value={f.username} onChange={set('username')} />
      <input type="password" placeholder="Password" value={f.password} onChange={set('password')} onKeyDown={e => e.key === 'Enter' && go()} />
      <button className="btn f" style={{ width: '100%', padding: 10 }} onClick={go}>{setup ? 'Create Admin & Sign in' : 'Sign in'}</button>
    </div></div>
  );
}

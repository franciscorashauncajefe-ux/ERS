import { useState, useEffect } from 'react';
import { api } from './api';
import Login from './Login.jsx'; import Staff from './pages/Staff.jsx'; import Chair from './pages/Chair.jsx'; import Admin from './pages/Admin.jsx';
import { ROLE } from './ui.jsx';
const NAV = { admin: ['Dashboard', 'Settings', 'Accounts'], chair: ['Dashboard', 'Submissions', 'Staff'], staff: ['Dashboard'] };
const LABEL = { Settings: 'Courses & School Year', Staff: 'Instructors / Staff' };
export default function App() {
  const [user, setUser] = useState(null); const [ready, setReady] = useState(false); const [setup, setSetup] = useState(false); const [page, setPage] = useState('Dashboard');
  const load = async () => {
    let u = null;
    if (localStorage.getItem('ers_token')) { try { u = await api('/me'); } catch { localStorage.removeItem('ers_token'); } }
    setUser(u);
    if (!u) { try { setSetup((await api('/setup')).needed); } catch {} }
    setReady(true);
  };
  useEffect(() => { load(); }, []);
  const logout = () => { localStorage.removeItem('ers_token'); setUser(null); setPage('Dashboard'); load(); };
  if (!ready) return <div className="login">Loading…</div>;
  if (!user) return <Login setup={setup} onIn={load} />;
  const Page = { admin: Admin, chair: Chair, staff: Staff }[user.role];
  return (
    <>
      <header><img className="logo" src="/logo.png" alt="Cavite State University logo" /><div><b>End Semester Requirements System</b><small>Cavite State University</small></div><div className="sp" />
        <div className="who"><b>{ROLE[user.role]}</b><div>{user.name}</div></div></header>
      <div className="layout">
        <nav>{NAV[user.role].map(n => <button key={n} className={page === n ? 'on' : ''} onClick={() => setPage(n)}>{LABEL[n] || n}</button>)}<button onClick={logout}>Logout</button></nav>
        <main><Page me={user} page={page} /></main>
      </div>
    </>
  );
}

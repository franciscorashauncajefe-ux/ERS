import { useState } from 'react';
import { api, useGet } from '../api';
import { Badge, Stat, Card, Msg, AccountForm, AccountTable, useMsg } from '../ui.jsx';
function ListEditor({ title, path, items, active, onDone, onMsg }) {
  const [v, setV] = useState('');
  const yearOpts = path === '/years' ? Array.from({ length: 7 }, (_, i) => { const y = new Date().getFullYear() - 1 + i; return y + '-' + (y + 1); }).filter(n => !items.some(i => i.name === n)) : [];
  const run = async (p, method = 'POST', body) => { try { await api(p, { method, body }); onDone(); } catch (x) { onMsg({ t: 'err', s: x.message }); } };
  return (
    <Card t={title}><div className="cb">
      <div className="form" style={{ marginBottom: 10 }}>{path === '/years' ? <select value={v} onChange={e => setV(e.target.value)}><option value="">Choose school year…</option>{yearOpts.map(n => <option key={n}>{n}</option>)}</select> : <input placeholder={'Add ' + title.toLowerCase()} value={v} onChange={e => setV(e.target.value)} />}
        <button className="btn f" onClick={() => { if (!v.trim()) return; run(path, 'POST', { name: v }); setV(''); }}>Add</button></div>
      {items.map(i => <div key={i.id} className="form" style={{ padding: '6px 0', borderTop: '1px solid var(--ln)' }}><span style={{ flex: 1 }}>{i.name}</span>
        {path === '/years' && (i.active ? <Badge s="Approved" /> : <button className="btn" onClick={() => run(`/years/${i.id}/active`, 'PUT')}>Set active</button>)}
        <button className="btn r" onClick={() => confirm('Remove ' + i.name + '?') && run(`${path}/${i.id}`, 'DELETE')}>Remove</button></div>)}
    </div></Card>
  );
}
export default function Admin({ me, page }) {
  const [meta, reloadMeta] = useGet('/meta', { years: [], courses: [], reqs: [] }); const [users, reloadUsers] = useGet('/users', []); const [subs] = useGet('/submissions', []); const [msg, setMsg] = useMsg();
  if (page === 'Settings') return (<><h2>Courses & School Year</h2><p className="sub">These settings apply to everyone.</p><Msg m={msg} />
    <ListEditor title="School Years" path="/years" items={meta.years} onDone={reloadMeta} onMsg={setMsg} />
    <ListEditor title="Courses" path="/courses" items={meta.courses} onDone={reloadMeta} onMsg={setMsg} />
    <ListEditor title="Requirements" path="/requirements" items={meta.reqs} onDone={reloadMeta} onMsg={setMsg} /></>);
  if (page === 'Accounts') return (<><h2>Accounts</h2><p className="sub">Create chairpersons, instructors and admins. Chairpersons and instructors belong to a course.</p><Msg m={msg} />
    <Card t="Add Account"><div className="cb">{meta.courses.length ? <AccountForm roles={['chair', 'staff', 'admin']} courses={meta.courses} onDone={reloadUsers} onMsg={setMsg} /> : 'Add a course first under Courses & School Year.'}</div></Card>
    <Card t="All Accounts"><AccountTable list={users} meId={me.id} courses={meta.courses} onDone={reloadUsers} onMsg={setMsg} /></Card></>);
  return (<><h2>Welcome back,<span>{me.name}!</span></h2><p className="sub">Administrator overview.</p>
    <div className="stats"><Stat n={meta.years.find(y => y.active)?.name || '—'} l="Active school year" /><Stat n={meta.courses.length} l="Courses" /><Stat n={users.length} l="Accounts" /><Stat n={subs.length} l="Submissions" /></div></>);
}

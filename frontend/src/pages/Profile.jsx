import { useState } from 'react';
import { api, useGet } from '../api';
import { Card, Msg, useMsg } from '../ui.jsx';
export default function Profile({ me }) {
  const [subjects] = useGet('/my-subjects', []); const [f, setF] = useState({ current: '', next: '', again: '' }); const [msg, setMsg] = useMsg();
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    if (f.next !== f.again) return setMsg({ t: 'err', s: 'The new passwords do not match.' });
    try { await api('/me/password', { method: 'POST', body: { current: f.current, next: f.next } }); setF({ current: '', next: '', again: '' }); setMsg({ t: 'ok', s: 'Password changed.' }); }
    catch (x) { setMsg({ t: 'err', s: x.message }); }
  };
  const row = (l, v) => <div className="prow"><span>{l}</span><b>{v}</b></div>;
  return (<><h2>My Profile</h2><p className="sub">Your account details and password.</p><Msg m={msg} />
    <Card t="Account"><div className="cb">{row('Name', me.name)}{row('Username', me.username)}{row('Designation', me.designation)}
      {me.role !== 'admin' && row('Course', me.course || '—')}{me.role === 'staff' && row('Subjects', subjects.map(x => x.name).join('; ') || '—')}</div></Card>
    <Card t="Change Password"><div className="cb"><div className="form">
      <input type="password" placeholder="Current password" value={f.current} onChange={set('current')} />
      <input type="password" placeholder="New password (6+)" value={f.next} onChange={set('next')} />
      <input type="password" placeholder="Repeat new password" value={f.again} onChange={set('again')} />
      <button className="btn f" onClick={save}>Change password</button></div></div></Card></>);
}

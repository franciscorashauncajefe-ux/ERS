import { useState } from 'react';
import { api } from './api';
export const ROLE = { admin: 'ADMIN', chair: 'CHAIRPERSON', staff: 'INSTRUCTOR' };
export const fmt = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
export const Badge = ({ s }) => <span className={'bd ' + s.toLowerCase()}>{s}</span>;
export const Stat = ({ n, l }) => <div className="card stat"><b>{n}</b><small>{l}</small></div>;
export const Card = ({ t, children }) => <div className="card">{t && <div className="ch">{t}</div>}{children}</div>;
export const YearPicker = ({ years, value, onChange }) => (
  <select value={value} onChange={e => onChange(e.target.value)}>{years.map(y => <option key={y.id} value={y.id}>{'School Year ' + y.name + (y.active ? ' (active)' : '')}</option>)}</select>);
export function useMsg() {
  const [m, setM] = useState(null);
  return [m, x => { setM(x); if (x) setTimeout(() => setM(null), 6000); }];
}
export const Msg = ({ m }) => (m ? <div className={'msg ' + m.t}>{m.s}</div> : null);

function CourseChecks({ courses, value, onChange }) {
  const toggle = id => onChange(value.includes(id) ? value.filter(x => x !== id) : [...value, id]);
  return <div className="form" style={{ flexBasis: '100%' }}><small className="sub" style={{ margin: 0 }}>Courses:</small>
    {courses.map(c => <label key={c.id} style={{ display: 'flex', gap: 4, alignItems: 'center' }}><input type="checkbox" checked={value.includes(c.id)} onChange={() => toggle(c.id)} />{c.name}</label>)}</div>;
}
function CoursePick({ role, courses, f, set }) {
  if (role === 'chair') return <CourseChecks courses={courses} value={f.course_ids} onChange={v => set({ course_ids: v })} />;
  if (role === 'staff') return <select value={f.course_id} onChange={e => set({ course_id: +e.target.value })}>{courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>;
  return null;
}

export function AccountForm({ roles, courses = [], onDone, onMsg }) {
  const [f, setF] = useState({ name: '', username: '', password: '', role: roles[0], course_id: courses[0]?.id || '', course_ids: [] });
  const patch = o => setF(x => ({ ...x, ...o })); const set = k => e => patch({ [k]: e.target.value });
  const add = async () => {
    try { await api('/users', { method: 'POST', body: f }); patch({ name: '', username: '', password: '', course_ids: [] }); onMsg({ t: 'ok', s: 'Account added.' }); onDone(); }
    catch (x) { onMsg({ t: 'err', s: x.message }); }
  };
  return (
    <div className="form">
      <input placeholder="Full name" value={f.name} onChange={set('name')} />
      <input placeholder="Username" value={f.username} onChange={set('username')} />
      <input type="password" placeholder="Password (6+)" value={f.password} onChange={set('password')} />
      {roles.length > 1 && <select value={f.role} onChange={set('role')}>{roles.map(r => <option key={r} value={r}>{ROLE[r]}</option>)}</select>}
      <CoursePick role={f.role} courses={courses} f={f} set={patch} />
      <button className="btn f" onClick={add}>Add account</button>
    </div>
  );
}

export function AccountTable({ list, meId, courses = [], onDone, onMsg }) {
  const [ed, setEd] = useState(null);
  const del = async u => {
    if (!confirm('Delete ' + u.name + '? Their submitted files will be deleted too.')) return;
    try { await api('/users/' + u.id, { method: 'DELETE' }); onDone(); } catch (x) { onMsg({ t: 'err', s: x.message }); }
  };
  const start = u => setEd({ id: u.id, role: u.role, name: u.name, password: '', course_id: u.course_id || courses[0]?.id || '', course_ids: u.course_ids || [] });
  const patch = o => setEd(x => ({ ...x, ...o }));
  const save = async () => {
    try { await api('/users/' + ed.id, { method: 'PATCH', body: ed }); setEd(null); onMsg({ t: 'ok', s: 'Account updated.' }); onDone(); }
    catch (x) { onMsg({ t: 'err', s: x.message }); }
  };
  return (
    <div className="tw"><table>
      <thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Course</th><th></th></tr></thead>
      <tbody>{list.map(u => [
        <tr key={u.id}><td>{u.name}</td><td>{u.username}</td><td>{ROLE[u.role]}</td><td>{u.course || '—'}</td>
          <td><button className="btn" onClick={() => start(u)}>Edit</button>{u.id !== meId && <button className="btn r" onClick={() => del(u)}>Delete</button>}</td></tr>,
        ed && ed.id === u.id && <tr key={u.id + 'e'}><td colSpan="5" style={{ background: 'var(--bg)' }}><div className="form">
          <input value={ed.name} onChange={e => patch({ name: e.target.value })} placeholder="Full name" />
          <input type="password" value={ed.password} onChange={e => patch({ password: e.target.value })} placeholder="New password (optional)" />
          <CoursePick role={ed.role} courses={courses} f={ed} set={patch} />
          <button className="btn f" onClick={save}>Save</button><button className="btn" onClick={() => setEd(null)}>Cancel</button></div></td></tr>
      ])}</tbody>
    </table></div>
  );
}

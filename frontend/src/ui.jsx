import { useState } from 'react';
import { api } from './api';
export const EMPTY = { years: [], courses: [], reqs: [], semesters: [], colleges: [], departments: [], current_semester: 0 };
export const fmt = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
export const fmtD = d => new Date(d + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
export const semText = s => (s ? s.name + ' · ' + fmtD(s.start_date) + ' – ' + fmtD(s.end_date) : 'No semester dates set yet');
export const pwHint = 'Password: at least 8 characters, 1 uppercase letter and 1 special character.';
export const pwError = p => (!p || p.length < 8 ? 'Password must be at least 8 characters.' : !/[A-Z]/.test(p) ? 'Password needs at least 1 uppercase letter.' : !/[^A-Za-z0-9]/.test(p) ? 'Password needs at least 1 special character (for example ! @ # $).' : '');
export const fileOk = f => /\.(pdf|jpe?g|png|gif|webp)$/i.test(f.name);
export const Badge = ({ s }) => <span className={'bd ' + s.toLowerCase()}>{s}</span>;
export const Stat = ({ n, l }) => <div className="card stat"><b>{n}</b><small>{l}</small></div>;
export const Card = ({ t, children }) => <div className="card">{t && <div className="ch">{t}</div>}{children}</div>;
export const Msg = ({ m }) => (m ? <div className={'msg ' + m.t}>{m.s}</div> : null);
export function useMsg() {
  const [m, setM] = useState(null);
  return [m, x => { setM(x); if (x) setTimeout(() => setM(null), 6000); }];
}
export function PeriodPicker({ meta, value, def, onChange }) {
  const opts = meta.years.flatMap(y => {
    const ss = meta.semesters.filter(s => s.school_year_id === y.id);
    return ss.length ? ss.map(s => ({ v: y.id + ':' + s.id, l: y.name + ' · ' + s.name })) : [{ v: y.id + ':0', l: 'School Year ' + y.name }];
  });
  return <select value={value} onChange={e => onChange(e.target.value)}>{opts.map(o => <option key={o.v} value={o.v}>{o.l + (o.v === def ? ' (current)' : '')}</option>)}</select>;
}

export function useSubjects(init = []) {
  const [list, setList] = useState(init); const [text, setText] = useState('');
  return {
    list, text, setText,
    add: () => { const t = text.trim(); if (t && !list.includes(t)) setList([...list, t]); setText(''); },
    remove: x => setList(list.filter(y => y !== x)),
    all: () => [...new Set([...list, text.trim()].filter(Boolean))],
    reset: () => { setList([]); setText(''); },
  };
}
export const SubjectEditor = ({ st }) => (
  <div style={{ flexBasis: '100%' }}>
    <div className="form">
      <input style={{ flex: 1, minWidth: 220 }} placeholder="Subject handled, e.g. ITEC 101 - Intro to Computing" value={st.text}
        onChange={e => st.setText(e.target.value)} onKeyDown={e => e.key === 'Enter' && st.add()} />
      <button type="button" className="btn" onClick={st.add}>+ Add subject</button>
    </div>
    <div className="chips">{st.list.map(x => <span key={x} className="chip">{x}<button type="button" onClick={() => st.remove(x)}>✕</button></span>)}</div>
  </div>
);
function CourseChecks({ courses, value, onChange, label }) {
  const toggle = id => onChange(value.includes(id) ? value.filter(x => x !== id) : [...value, id]);
  return <div className="form" style={{ flexBasis: '100%' }}><small className="sub" style={{ margin: 0 }}>{label}</small>
    {courses.map(c => <label key={c.id} className="chk"><input type="checkbox" checked={value.includes(c.id)} onChange={() => toggle(c.id)} />{c.code}</label>)}</div>;
}

export function AccountForm({ kind, courses = [], departments, onDone, onMsg }) {
  const blank = { name: '', username: '', password: '', job_title: '', department_id: '', course_id: '' };
  const [f, setF] = useState(blank); const st = useSubjects();
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const vis = courses.filter(c => !f.department_id || !c.department_id || c.department_id === +f.department_id);
  const cid = vis.some(c => c.id === +f.course_id) ? +f.course_id : (vis[0] ? vis[0].id : '');
  const label = { chair: 'chairperson', admin: 'administrator', staff: 'instructor' }[kind];
  const add = async () => {
    const pe = pwError(f.password); if (pe) return onMsg({ t: 'err', s: pe });
    try {
      await api('/users', { method: 'POST', body: { ...f, role: kind, course_id: kind === 'staff' ? cid : null, subjects: kind === 'staff' ? st.all() : [] } });
      setF(blank); st.reset(); onMsg({ t: 'ok', s: 'Account added.' }); onDone();
    } catch (x) { onMsg({ t: 'err', s: x.message }); }
  };
  return (
    <div className="form">
      <input placeholder="Full name" value={f.name} onChange={set('name')} />
      <input placeholder="Username" value={f.username} onChange={set('username')} />
      <input type="password" placeholder="Password" value={f.password} onChange={set('password')} />
      {kind !== 'admin' && departments && <select value={f.department_id} onChange={set('department_id')}><option value="">Department…</option>{departments.map(d => <option key={d.id} value={d.id}>{d.label}</option>)}</select>}
      {kind === 'staff' && <>
        <select value={cid} onChange={set('course_id')}>{vis.map(c => <option key={c.id} value={c.id}>{c.code}-Faculty</option>)}</select>
        <input placeholder="Designation (e.g. Instructor I)" value={f.job_title} onChange={set('job_title')} />
        {!vis.length && <small className="hint">No course available for this department yet. Ask the admin to assign courses to the department.</small>}
        <SubjectEditor st={st} /></>}
      <small className="hint">{pwHint}</small>
      <button className="btn f" onClick={add}>Add {label}</button>
    </div>
  );
}

function EditPanel({ u, courses, departments, onClose, onDone, onMsg }) {
  const [name, setName] = useState(u.name); const [password, setPassword] = useState(''); const [jt, setJt] = useState(u.job_title || ''); const [dep, setDep] = useState(u.department_id || '');
  const [cid, setCid] = useState(u.course_id || ''); const st = useSubjects(u.subjects || []);
  const vis = courses.filter(c => !dep || !c.department_id || c.department_id === +dep);
  const course = vis.some(c => c.id === +cid) ? +cid : (vis[0] ? vis[0].id : '');
  const save = async () => {
    if (password) { const pe = pwError(password); if (pe) return onMsg({ t: 'err', s: pe }); }
    try { await api('/users/' + u.id, { method: 'PATCH', body: { name, password, job_title: jt, department_id: dep, course_id: course, subjects: st.all() } }); onMsg({ t: 'ok', s: 'Account updated.' }); onClose(); onDone(); }
    catch (x) { onMsg({ t: 'err', s: x.message }); }
  };
  return (
    <div className="form">
      <input value={name} onChange={e => setName(e.target.value)} placeholder="Full name" />
      <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="New password (optional)" />
      {departments && u.role !== 'admin' && <select value={dep} onChange={e => setDep(e.target.value)}><option value="">Department…</option>{departments.map(d => <option key={d.id} value={d.id}>{d.label}</option>)}</select>}
      {u.role === 'staff' && <>
        <select value={course} onChange={e => setCid(e.target.value)}>{vis.map(c => <option key={c.id} value={c.id}>{c.code}-Faculty</option>)}</select>
        <input value={jt} onChange={e => setJt(e.target.value)} placeholder="Designation (e.g. Instructor I)" />
        <SubjectEditor st={st} /></>}
      <small className="hint">Leave the password blank to keep the current one. {pwHint}</small>
      <button className="btn f" onClick={save}>Save</button><button className="btn" onClick={onClose}>Cancel</button>
    </div>
  );
}

export function AccountTable({ list, kind = 'staff', meId, courses = [], departments, onDone, onMsg }) {
  const [ed, setEd] = useState(null);
  const heads = kind === 'staff' ? ['Name', 'Username', 'Role', 'Designation', 'Department', 'Subjects'] : kind === 'chair' ? ['Name', 'Username', 'Department'] : ['Name', 'Username'];
  const dept = u => (u.department ? u.department + (u.college ? ' (' + u.college + ')' : '') : '—');
  const cells = u => kind === 'staff'
    ? [u.name, u.username, <span className="tag">{u.designation}</span>, u.job_title || '—', dept(u), (u.subjects || []).join('; ') || '—']
    : kind === 'chair' ? [u.name, u.username, dept(u)] : [u.name, u.username];
  const del = async u => {
    if (!confirm('Delete ' + u.name + '? Their submitted files will be deleted too.')) return;
    try { await api('/users/' + u.id, { method: 'DELETE' }); onDone(); } catch (x) { onMsg({ t: 'err', s: x.message }); }
  };
  return (
    <div className="tw"><table>
      <thead><tr>{heads.map(h => <th key={h}>{h}</th>)}<th></th></tr></thead>
      <tbody>{list.length ? list.map(u => [
        <tr key={u.id}>{cells(u).map((c, i) => <td key={i} className={i > 3 ? 'wrap' : ''}>{c}</td>)}
          <td><button className="btn" onClick={() => setEd(u.id)}>Edit</button>{u.id !== meId && <button className="btn r" onClick={() => del(u)}>Delete</button>}</td></tr>,
        ed === u.id && <tr key={u.id + 'e'}><td colSpan={heads.length + 1} className="editrow"><EditPanel u={u} courses={courses} departments={departments} onClose={() => setEd(null)} onDone={onDone} onMsg={onMsg} /></td></tr>
      ]) : <tr><td colSpan={heads.length + 1}>No accounts yet.</td></tr>}</tbody>
    </table></div>
  );
}

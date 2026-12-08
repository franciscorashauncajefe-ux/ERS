import { useState } from 'react';
import { api, useGet } from '../api';
import { Badge, Stat, Card, Msg, AccountForm, AccountTable, useMsg, EMPTY, semText } from '../ui.jsx';
const PRESET_COURSES = ['BS Agricultural and Biosystems Engineering', 'BS Architecture', 'BS Civil Engineering', 'BS Computer Engineering', 'BS Computer Science',
  'BS Electrical Engineering', 'BS Electronics and Communication Engineering', 'BS Industrial Engineering', 'BS Industrial Technology', 'BS Information Technology'];
function ListEditor({ title, path, items, active, onDone, onMsg }) {
  const [v, setV] = useState(''); const [other, setOther] = useState(false);
  const courseOpts = path === '/courses' ? PRESET_COURSES.filter(n => !items.some(i => i.name === n)) : [];
  const yearOpts = path === '/years' ? Array.from({ length: 7 }, (_, i) => { const y = new Date().getFullYear() - 1 + i; return y + '-' + (y + 1); }).filter(n => !items.some(i => i.name === n)) : [];
  const run = async (p, method = 'POST', body) => { try { await api(p, { method, body }); onDone(); } catch (x) { onMsg({ t: 'err', s: x.message }); } };
  return (
    <Card t={title}><div className="cb">
      <div className="form" style={{ marginBottom: 10 }}>{path === '/years' ? <select value={v} onChange={e => setV(e.target.value)}><option value="">Choose school year…</option>{yearOpts.map(n => <option key={n}>{n}</option>)}</select> : path === '/courses' ? <>
          <select value={other ? '__other' : v} onChange={e => { if (e.target.value === '__other') { setOther(true); setV(''); } else { setOther(false); setV(e.target.value); } }}>
            <option value="">Choose course…</option>{courseOpts.map(n => <option key={n}>{n}</option>)}<option value="__other">Other (type your own)…</option></select>
          {other && <input placeholder="Type course name" value={v} onChange={e => setV(e.target.value)} />}</>
        : <input placeholder={'Add ' + title.toLowerCase()} value={v} onChange={e => setV(e.target.value)} />}
        <button className="btn f" onClick={() => { if (!v.trim()) return; run(path, 'POST', { name: v }); setV(''); setOther(false); }}>Add</button></div>
      {items.map(i => <div key={i.id} className="form" style={{ padding: '6px 0', borderTop: '1px solid var(--ln)' }}><span style={{ flex: 1 }}>{i.name}</span>
        {path === '/years' && (i.active ? <Badge s="Approved" /> : <button className="btn" onClick={() => run(`/years/${i.id}/active`, 'PUT')}>Set active</button>)}
        <button className="btn r" onClick={() => confirm('Remove ' + i.name + '?') && run(`${path}/${i.id}`, 'DELETE')}>Remove</button></div>)}
    </div></Card>
  );
}
function SemRow({ s, onDone, onMsg }) {
  const [a, setA] = useState(s.start_date), [b, setB] = useState(s.end_date);
  const run = async del => {
    try { await api('/semesters/' + s.id, del ? { method: 'DELETE' } : { method: 'PUT', body: { school_year_id: s.school_year_id, name: s.name, start_date: a, end_date: b } }); if (!del) onMsg({ t: 'ok', s: 'Dates saved.' }); onDone(); }
    catch (x) { onMsg({ t: 'err', s: x.message }); }
  };
  return (<div className="form" style={{ padding: '8px 0', borderTop: '1px solid var(--ln)' }}><b style={{ minWidth: 120 }}>{s.name}</b>
    <input type="date" value={a} onChange={e => setA(e.target.value)} /><span>to</span><input type="date" value={b} onChange={e => setB(e.target.value)} />
    <button className="btn f" onClick={() => run(false)}>Save</button><button className="btn r" onClick={() => confirm('Remove ' + s.name + '?') && run(true)}>Remove</button></div>);
}
function Semesters({ meta, onDone, onMsg }) {
  const [yid, setYid] = useState(''); const [f, setF] = useState({ name: '1st Semester', start_date: '', end_date: '' });
  const y = +yid || (meta.years.find(x => x.active) || meta.years[0] || {}).id;
  const add = async () => { try { await api('/semesters', { method: 'POST', body: { ...f, school_year_id: y } }); setF({ ...f, start_date: '', end_date: '' }); onDone(); } catch (x) { onMsg({ t: 'err', s: x.message }); } };
  return (<Card t="Semesters (start and end dates)"><div className="cb">{!meta.years.length ? 'Add a school year first.' : <>
    <div className="form" style={{ marginBottom: 10 }}><select value={y} onChange={e => setYid(e.target.value)}>{meta.years.map(x => <option key={x.id} value={x.id}>School Year {x.name}{x.active ? ' (active)' : ''}</option>)}</select></div>
    {meta.semesters.filter(s => s.school_year_id === y).map(s => <SemRow key={s.id + s.start_date + s.end_date} s={s} onDone={onDone} onMsg={onMsg} />)}
    <div className="form" style={{ paddingTop: 10, borderTop: '1px solid var(--ln)' }}>
      <select value={f.name} onChange={e => setF({ ...f, name: e.target.value })}><option>1st Semester</option><option>2nd Semester</option><option>Midyear</option></select>
      <input type="date" value={f.start_date} onChange={e => setF({ ...f, start_date: e.target.value })} /><span>to</span><input type="date" value={f.end_date} onChange={e => setF({ ...f, end_date: e.target.value })} />
      <button className="btn f" onClick={add}>Add semester</button></div></>}</div></Card>);
}
function Departments({ meta, onDone, onMsg }) {
  const [cid, setCid] = useState(''); const [name, setName] = useState('');
  const col = +cid || (meta.colleges[0] || {}).id;
  const run = async (path, method, body) => { try { await api(path, { method, body }); onDone(); } catch (x) { onMsg({ t: 'err', s: x.message }); } };
  return (<Card t="Departments"><div className="cb">{!meta.colleges.length ? 'Add a college first.' : <>
    <div className="form" style={{ marginBottom: 10 }}><select value={col} onChange={e => setCid(e.target.value)}>{meta.colleges.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      <input placeholder="Add department" value={name} onChange={e => setName(e.target.value)} />
      <button className="btn f" onClick={() => { if (!name.trim()) return; run('/departments', 'POST', { college_id: col, name }); setName(''); }}>Add</button></div>
    {meta.departments.map(d => <div key={d.id} className="form" style={{ padding: '6px 0', borderTop: '1px solid var(--ln)' }}><span style={{ flex: 1 }}>{d.name} <small className="sub">— {(meta.colleges.find(c => c.id === d.college_id) || {}).name}</small></span>
      <button className="btn r" onClick={() => confirm('Remove ' + d.name + '?') && run('/departments/' + d.id, 'DELETE')}>Remove</button></div>)}</>}</div></Card>);
}
function Courses({ meta, deptOpts, onDone, onMsg }) {
  const [v, setV] = useState(''); const [other, setOther] = useState(false); const [dep, setDep] = useState('');
  const opts = PRESET_COURSES.filter(n => !meta.courses.some(c => c.name === n));
  const run = async (path, method, body) => { try { await api(path, { method, body }); onDone(); } catch (x) { onMsg({ t: 'err', s: x.message }); } };
  return (<Card t="Courses"><div className="cb">
    <div className="form" style={{ marginBottom: 10 }}>
      <select value={other ? '__other' : v} onChange={e => { if (e.target.value === '__other') { setOther(true); setV(''); } else { setOther(false); setV(e.target.value); } }}>
        <option value="">Choose course…</option>{opts.map(n => <option key={n}>{n}</option>)}<option value="__other">Other (type your own)…</option></select>
      {other && <input placeholder="Type course name" value={v} onChange={e => setV(e.target.value)} />}
      <select value={dep} onChange={e => setDep(e.target.value)}><option value="">Department…</option>{deptOpts.map(d => <option key={d.id} value={d.id}>{d.label}</option>)}</select>
      <button className="btn f" onClick={() => { if (!v.trim()) return; run('/courses', 'POST', { name: v, department_id: dep }); setV(''); setOther(false); }}>Add</button></div>
    {meta.courses.map(c => <div key={c.id} className="form" style={{ padding: '6px 0', borderTop: '1px solid var(--ln)' }}><span style={{ flex: 1 }}>{c.name} <small className="sub">({c.code})</small></span>
      <select value={c.department_id || ''} onChange={e => run('/courses/' + c.id, 'PATCH', { department_id: e.target.value })}><option value="">No department</option>{deptOpts.map(d => <option key={d.id} value={d.id}>{d.label}</option>)}</select>
      <button className="btn r" onClick={() => confirm('Remove ' + c.name + '?') && run('/courses/' + c.id, 'DELETE')}>Remove</button></div>)}
  </div></Card>);
}
export default function Admin({ me, page }) {
  const [meta, reloadMeta] = useGet('/meta', EMPTY); const [users, reloadUsers] = useGet('/users', []); const [subs] = useGet('/submissions', []); const [msg, setMsg] = useMsg(); const [tab, setTab] = useState('chair');
  const deptOpts = meta.departments.map(d => ({ ...d, label: ((meta.colleges.find(c => c.id === d.college_id) || {}).name || '') + ' – ' + d.name }));
  if (page === 'Settings') return (<><h2>Courses & School Year</h2><p className="sub">These settings apply to everyone.</p><Msg m={msg} />
    <ListEditor title="School Years" path="/years" items={meta.years} onDone={reloadMeta} onMsg={setMsg} />
    <Semesters meta={meta} onDone={reloadMeta} onMsg={setMsg} />
    <ListEditor title="Colleges" path="/colleges" items={meta.colleges} onDone={reloadMeta} onMsg={setMsg} />
    <Departments meta={meta} onDone={reloadMeta} onMsg={setMsg} />
    <Courses meta={meta} deptOpts={deptOpts} onDone={reloadMeta} onMsg={setMsg} />
    <ListEditor title="Requirements" path="/requirements" items={meta.reqs} onDone={reloadMeta} onMsg={setMsg} /></>);
  if (page === 'Accounts') {
    const TABS = [['chair', 'Chairpersons'], ['staff', 'Instructors'], ['admin', 'Administrators']]; const label = TABS.find(t => t[0] === tab)[1];
    return (<><h2>Accounts</h2><p className="sub">Chairpersons, instructors and administrators are managed separately.</p><Msg m={msg} />
      <div className="tabs">{TABS.map(([k, l]) => <button key={k} className={'tab' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{l}</button>)}</div>
      <Card t={'Add ' + label.slice(0, -1).toLowerCase()}><div className="cb">{tab !== 'admin' && !deptOpts.length ? 'Add a college and a department first under Courses & School Year.' :
        <AccountForm key={tab} kind={tab} courses={meta.courses} departments={deptOpts} onDone={reloadUsers} onMsg={setMsg} />}</div></Card>
      <Card t={label}><AccountTable kind={tab} list={users.filter(u => u.role === tab)} meId={me.id} courses={meta.courses} departments={deptOpts} onDone={reloadUsers} onMsg={setMsg} /></Card></>);
  }
  return (<><h2>Welcome back,<span>{me.name}!</span></h2><p className="sub">Administrator overview.</p>
    <div className="stats"><Stat n={meta.years.find(y => y.active)?.name || '—'} l="Active school year" /><Stat n={(meta.semesters.find(x => x.id === meta.current_semester) || {}).name || '—'} l="Current semester" /><Stat n={meta.courses.length} l="Courses" /><Stat n={users.length} l="Accounts" /><Stat n={subs.length} l="Submissions" /></div></>);
}

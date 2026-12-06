import { useState } from 'react';
import { api, useGet, fileUrl } from '../api';
import { Badge, Stat, Card, Msg, AccountForm, AccountTable, YearPicker, useMsg, fmt } from '../ui.jsx';
export default function Chair({ me, page }) {
  const [meta] = useGet('/meta', { years: [], courses: [], reqs: [] }); const [year, setYear] = useState(''); const [subs, reload] = useGet('/submissions' + (year ? '?year=' + year : ''), []); const [staff, reloadStaff] = useGet('/users', []);
  const [msg, setMsg] = useMsg();
  const myCourses = meta.courses.filter(c => (me.course_ids || []).includes(c.id)); const courseNames = myCourses.map(c => c.name).join(', ') || '—';
  const activeY = meta.years.find(y => y.active); const past = !!(year && activeY && +year !== activeY.id);
  const picker = (<div style={{ marginBottom: 12 }}><YearPicker years={meta.years} value={year || (activeY ? activeY.id : '')} onChange={v => setYear(activeY && +v === activeY.id ? '' : v)} />{past && <span className="sub"> Viewing a past school year (view only).</span>}</div>);
  const setStatus = async (s, status) => { try { await api(`/submissions/${s.id}/status`, { method: 'PATCH', body: { status } }); reload(); } catch (x) { setMsg({ t: 'err', s: x.message }); } };
  if (page === 'Staff') return (<><h2>Instructors / Staff</h2><p className="sub">Course: {courseNames}</p><Msg m={msg} />
    <Card t="Add Instructor / Staff"><div className="cb"><AccountForm roles={['staff']} courses={myCourses} onDone={reloadStaff} onMsg={setMsg} /></div></Card>
    <Card t="Your Staff"><AccountTable list={staff} meId={me.id} courses={myCourses} onDone={reloadStaff} onMsg={setMsg} /></Card></>);
  if (page === 'Submissions') return (<><h2>Submissions</h2><p className="sub">Review the files submitted by your instructors.</p>{picker}<Msg m={msg} />
    <Card><div className="tw"><table><thead><tr><th>Instructor</th><th>Requirement</th><th>File</th><th>Date</th><th>Status</th><th>Action</th></tr></thead>
      <tbody>{subs.length ? subs.map(s => <tr key={s.id}><td>{s.user_name}</td><td>{s.requirement}</td><td>{s.file_name}</td><td>{fmt(s.created_at)}</td><td><Badge s={s.status} /></td>
        <td><a className="btn" href={fileUrl(s.id)} target="_blank" rel="noreferrer">View</a>{!past && <><button className="btn f" onClick={() => setStatus(s, 'Approved')}>Approve</button><button className="btn r" onClick={() => setStatus(s, 'Incomplete')}>Incomplete</button></>}</td></tr>)
        : <tr><td colSpan="6">No submissions yet.</td></tr>}</tbody></table></div></Card></>);
  return (<><h2>Welcome back,<span>{me.name}!</span></h2><p className="sub">{courseNames}</p>{picker}
    <div className="stats"><Stat n={staff.length} l="Instructors" /><Stat n={subs.length} l="Files submitted" /><Stat n={subs.filter(s => s.status === 'Submitted').length} l="For review" /><Stat n={subs.filter(s => s.status === 'Incomplete').length} l="Incomplete" /></div>
    <Card t="Instructor Progress"><div className="tw"><table><thead><tr><th>Instructor</th><th>Submitted</th><th>Progress</th></tr></thead>
      <tbody>{staff.length ? staff.map(a => { const n = subs.filter(s => s.user_id === a.id && s.status !== 'Incomplete').length; const p = meta.reqs.length ? Math.round(n / meta.reqs.length * 100) : 0;
        return <tr key={a.id}><td>{a.name}</td><td>{n} / {meta.reqs.length}</td><td style={{ minWidth: 160 }}><div className="bar"><i style={{ width: p + '%' }} /></div></td></tr>; })
        : <tr><td colSpan="3">No instructors yet. Add some under Instructors / Staff.</td></tr>}</tbody></table></div></Card></>);
}

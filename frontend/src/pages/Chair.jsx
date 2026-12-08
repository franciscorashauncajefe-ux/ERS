import { useState } from 'react';
import { api, useGet, fileUrl } from '../api';
import { Badge, Stat, Card, Msg, AccountForm, AccountTable, PeriodPicker, useMsg, EMPTY, semText, fmt } from '../ui.jsx';
export default function Chair({ me, page }) {
  const [meta] = useGet('/meta', EMPTY); const [period, setPeriod] = useState('');
  const [subs, reload] = useGet('/submissions' + (period ? '?year=' + period.split(':')[0] + '&semester=' + period.split(':')[1] : ''), []);
  const [staff, reloadStaff] = useGet('/users', []); const [msg, setMsg] = useMsg();
  const myCourses = meta.courses.filter(c => (me.course_ids || []).includes(c.id));
  const ay = meta.years.find(y => y.active); const def = ay ? ay.id + ':' + meta.current_semester : ''; const past = !!period && period !== def;
  const cur = meta.semesters.find(s => s.id === meta.current_semester);
  const setStatus = async (s, status) => { try { await api(`/submissions/${s.id}/status`, { method: 'PATCH', body: { status } }); reload(); } catch (x) { setMsg({ t: 'err', s: x.message }); } };
  const picker = (<div style={{ marginBottom: 14 }}><PeriodPicker meta={meta} value={period || def} def={def} onChange={v => setPeriod(v === def ? '' : v)} />{past && <span className="sub"> Viewing a past period (view only).</span>}</div>);
  if (page === 'Staff') return (<><h2>Instructors / Staff</h2><p className="sub">{me.designation}</p><Msg m={msg} />
    <Card t="Add Instructor / Staff"><div className="cb"><AccountForm roles={['staff']} courses={myCourses} onDone={reloadStaff} onMsg={setMsg} /></div></Card>
    <Card t="Your Staff"><AccountTable list={staff} meId={me.id} courses={myCourses} onDone={reloadStaff} onMsg={setMsg} /></Card></>);
  if (page === 'Submissions') return (<><h2>Submissions</h2><p className="sub">Review the files submitted by your instructors.</p>{picker}<Msg m={msg} />
    <Card><div className="tw"><table><thead><tr><th>Instructor</th><th>Subject</th><th>Requirement</th><th>File</th><th>Date</th><th>Status</th><th>Action</th></tr></thead>
      <tbody>{subs.length ? subs.map(s => <tr key={s.id}><td>{s.user_name}</td><td>{s.subject_name || '—'}</td><td>{s.requirement}</td><td>{s.file_name}</td><td>{fmt(s.created_at)}</td><td><Badge s={s.status} /></td>
        <td><a className="btn" href={fileUrl(s.id)} target="_blank" rel="noreferrer">View</a>
          {!past && <><button className="btn f" onClick={() => setStatus(s, 'Approved')}>Approve</button><button className="btn r" onClick={() => setStatus(s, 'Incomplete')}>Incomplete</button></>}</td></tr>)
        : <tr><td colSpan="7">No submissions yet.</td></tr>}</tbody></table></div></Card></>);
  return (<><h2>Welcome back,<span>{me.name}!</span></h2><p className="sub">{me.designation} · {semText(cur)}</p>{picker}
    <div className="stats"><Stat n={staff.length} l="Instructors" /><Stat n={subs.length} l="Files submitted" /><Stat n={subs.filter(s => s.status === 'Submitted').length} l="For review" /><Stat n={subs.filter(s => s.status === 'Incomplete').length} l="Incomplete" /></div>
    <Card t="Instructor Progress"><div className="tw"><table><thead><tr><th>Instructor</th><th>Subjects</th><th>Submitted</th><th>Progress</th></tr></thead>
      <tbody>{staff.length ? staff.map(a => { const tot = meta.reqs.length * (a.subjects || []).length; const n = subs.filter(s => s.user_id === a.id && s.subject_id > 0 && s.status !== 'Incomplete').length; const p = tot ? Math.round(n / tot * 100) : 0;
        return <tr key={a.id}><td>{a.name}</td><td>{(a.subjects || []).length}</td><td>{n} / {tot}</td><td style={{ minWidth: 170 }}><div className="bar"><i style={{ width: p + '%' }} /></div></td></tr>; })
        : <tr><td colSpan="4">No instructors yet. Add some under Instructors / Staff.</td></tr>}</tbody></table></div></Card></>);
}

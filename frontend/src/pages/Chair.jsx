import { useState, useEffect } from 'react';
import { api, useGet, fileUrl } from '../api';
import { Badge, Stat, Card, Msg, AccountForm, AccountTable, PeriodPicker, useMsg, EMPTY, semText, fmt } from '../ui.jsx';
const byName = (x, y) => x.a.name.localeCompare(y.a.name);
const SORTS = {
  name: ['Name (A–Z)', byName],
  name_d: ['Name (Z–A)', (x, y) => byName(y, x)],
  subj_d: ['Subjects handled (most first)', (x, y) => y.n_sub - x.n_sub || byName(x, y)],
  subj: ['Subjects handled (fewest first)', (x, y) => x.n_sub - y.n_sub || byName(x, y)],
  prog_d: ['Progress (highest first)', (x, y) => y.p - x.p || byName(x, y)],
  prog: ['Progress (lowest first)', (x, y) => x.p - y.p || byName(x, y)],
};
const Actions = ({ s, past, setStatus }) => (<>
  <a className="btn" href={fileUrl(s.id)} target="_blank" rel="noreferrer">View</a><a className="btn" href={fileUrl(s.id, true)}>Download</a>
  {!past && <><button className="btn f" onClick={() => setStatus(s, 'Approved')}>Approve</button><button className="btn r" onClick={() => setStatus(s, 'Incomplete')}>Incomplete</button></>}</>);

export default function Chair({ me, page }) {
  const [meta] = useGet('/meta', EMPTY); const [period, setPeriod] = useState(''); const [sort, setSort] = useState('name'); const [viewId, setViewId] = useState(null);
  const [subs, reload] = useGet('/submissions' + (period ? '?year=' + period.split(':')[0] + '&semester=' + period.split(':')[1] : ''), []);
  const [staff, reloadStaff] = useGet('/users', []); const [msg, setMsg] = useMsg();
  useEffect(() => { setViewId(null); }, [page]);
  const myCourses = meta.courses.filter(c => !c.department_id || c.department_id === me.department_id || (me.course_ids || []).includes(c.id));
  const ay = meta.years.find(y => y.active); const def = ay ? ay.id + ':' + meta.current_semester : ''; const past = !!period && period !== def;
  const cur = meta.semesters.find(s => s.id === meta.current_semester);
  const setStatus = async (s, status) => { try { await api(`/submissions/${s.id}/status`, { method: 'PATCH', body: { status } }); reload(); } catch (x) { setMsg({ t: 'err', s: x.message }); } };
  const picker = (<div style={{ marginBottom: 14 }}><PeriodPicker meta={meta} value={period || def} def={def} onChange={v => setPeriod(v === def ? '' : v)} />{past && <span className="sub"> Viewing a past period (view only).</span>}</div>);
  const stats = staff.map(a => {
    const n_sub = (a.subjects || []).length; const tot = meta.reqs.length * n_sub;
    const n = subs.filter(s => s.user_id === a.id && s.subject_id > 0 && s.status !== 'Incomplete').length;
    return { a, n_sub, tot, n, p: tot ? Math.round(n / tot * 100) : 0 };
  }).sort(SORTS[sort][1]);

  if (page === 'Staff') return (<><h2>Instructors / Staff</h2><p className="sub">Chairperson · {me.department || 'No department assigned yet'}</p><Msg m={msg} />
    <Card t="Add Instructor / Staff"><div className="cb"><AccountForm kind="staff" courses={myCourses} onDone={reloadStaff} onMsg={setMsg} /></div></Card>
    <Card t="Your Staff"><AccountTable kind="staff" list={staff} meId={me.id} courses={myCourses} onDone={reloadStaff} onMsg={setMsg} /></Card></>);

  if (page === 'Submissions') return (<><h2>Submissions</h2><p className="sub">Review the files submitted by your instructors.</p>{picker}<Msg m={msg} />
    <Card><div className="tw"><table><thead><tr><th>Instructor</th><th>Subject</th><th>Requirement</th><th>File</th><th>Date</th><th>Status</th><th>Action</th></tr></thead>
      <tbody>{subs.length ? subs.map(s => <tr key={s.id}><td>{s.user_name}</td><td>{s.subject_name || '—'}</td><td>{s.requirement}</td><td>{s.file_name}</td><td>{fmt(s.created_at)}</td><td><Badge s={s.status} /></td>
        <td><Actions s={s} past={past} setStatus={setStatus} /></td></tr>) : <tr><td colSpan="7">No submissions yet.</td></tr>}</tbody></table></div></Card></>);

  const det = viewId ? stats.find(x => x.a.id === viewId) : null;
  if (det) {
    const a = det.a; const mine = subs.filter(s => s.user_id === a.id && s.subject_id > 0);
    const items = (a.subject_items && a.subject_items.length) ? a.subject_items : [...new Map(mine.map(s => [s.subject_id, { id: s.subject_id, name: s.subject_name || 'Subject' }])).values()];
    return (<><button className="btn" onClick={() => setViewId(null)}>← Back to dashboard</button>
      <h2 style={{ marginTop: 12 }}>{a.name}</h2>
      <p className="sub">{[a.designation, a.job_title, a.department].filter(Boolean).join(' · ')} · {semText(cur)}</p>{picker}<Msg m={msg} />
      <div className="stats"><Stat n={det.n_sub} l="Subjects handled" /><Stat n={det.tot} l="Total requirements" /><Stat n={det.n} l="Submitted" /><Stat n={det.tot - mine.length} l="Pending" /><Stat n={mine.filter(s => s.status === 'Incomplete').length} l="Incomplete" /></div>
      {!items.length && <Card t="Subjects"><div className="cb">This instructor has no subjects yet.</div></Card>}
      {items.map(sb => {
        const rows = meta.reqs.map(r => ({ r, s: mine.find(x => x.requirement_id === r.id && x.subject_id === sb.id) }));
        const n = rows.filter(x => x.s && x.s.status !== 'Incomplete').length; const pct = rows.length ? Math.round(n / rows.length * 100) : 0;
        return (<Card key={sb.id} t={sb.name}>
          <div className="cb"><div className="form" style={{ justifyContent: 'space-between' }}><span className="sub" style={{ margin: 0 }}>{n} of {rows.length} requirements submitted</span><b>{pct}%</b></div><div className="bar"><i style={{ width: pct + '%' }} /></div></div>
          <div className="tw"><table><thead><tr><th>#</th><th>Requirement</th><th>Status</th><th>Submission Date</th><th>Action</th></tr></thead>
            <tbody>{rows.map((x, i) => <tr key={x.r.id}><td>{i + 1}</td><td>{x.r.name}</td><td><Badge s={x.s ? x.s.status : 'Pending'} /></td><td>{x.s ? fmt(x.s.created_at) : '—'}</td>
              <td>{x.s ? <Actions s={x.s} past={past} setStatus={setStatus} /> : '—'}</td></tr>)}</tbody></table></div></Card>);
      })}</>);
  }

  return (<><h2>Welcome back,<span>{me.name}!</span></h2><p className="sub">Chairperson · {me.department || 'No department assigned yet'} · {semText(cur)}</p>{picker}<Msg m={msg} />
    <div className="stats"><Stat n={staff.length} l="Instructors" /><Stat n={subs.length} l="Files submitted" /><Stat n={subs.filter(s => s.status === 'Submitted').length} l="For review" /><Stat n={subs.filter(s => s.status === 'Incomplete').length} l="Incomplete" /></div>
    <Card t="Instructor Progress">
      <div className="cb" style={{ paddingBottom: 4 }}><div className="form"><span className="sub" style={{ margin: 0 }}>Sort by</span>
        <select value={sort} onChange={e => setSort(e.target.value)}>{Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select></div></div>
      <div className="tw"><table><thead><tr><th>Instructor</th><th>Subjects</th><th>Submitted</th><th>Progress</th><th></th></tr></thead>
        <tbody>{stats.length ? stats.map(x => <tr key={x.a.id}><td>{x.a.name}</td><td>{x.n_sub}</td><td>{x.n} / {x.tot}</td>
          <td style={{ minWidth: 170 }}><div className="bar"><i style={{ width: x.p + '%' }} /></div><small>{x.p}%</small></td>
          <td><button className="btn f" onClick={() => setViewId(x.a.id)}>View progress</button></td></tr>)
          : <tr><td colSpan="5">No instructors yet. Add some under Instructors / Staff.</td></tr>}</tbody></table></div></Card></>);
}

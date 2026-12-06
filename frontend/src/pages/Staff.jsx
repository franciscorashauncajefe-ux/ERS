import { useRef, useState } from 'react';
import { api, useGet, fileUrl } from '../api';
import { Badge, Stat, Card, Msg, fmt } from '../ui.jsx';
export default function Staff({ me }) {
  const [meta] = useGet('/meta', { years: [], courses: [], reqs: [] }); const [subs, reload] = useGet('/submissions', []);
  const [msg, setMsg] = useState(null); const ref = useRef(); const tgt = useRef();
  const active = meta.years.find(y => y.active); const myCourse = meta.courses.find(c => c.id === me.course_id);
  const rows = meta.reqs.map(r => ({ r, s: subs.find(x => x.requirement_id === r.id) }));
  const ok = rows.filter(x => x.s && x.s.status !== 'Incomplete').length;
  const pct = rows.length ? Math.round(ok / rows.length * 100) : 0;
  const up = async e => {
    const file = e.target.files[0]; e.target.value = ''; if (!file) return;
    const fd = new FormData(); fd.append('requirementId', tgt.current); fd.append('file', file);
    try { await api('/submissions', { method: 'POST', form: fd }); setMsg({ t: 'ok', s: 'File submitted.' }); reload(); } catch (x) { setMsg({ t: 'err', s: x.message }); }
  };
  return (
    <>
      <h2>Welcome back,<span>{me.name}!</span></h2>
      <p className="sub">Course: <b>{myCourse ? myCourse.name : '—'}</b> · Here’s the status of your end semester requirements. {active ? 'School year ' + active.name + '.' : 'No active school year yet. Ask the admin.'}</p>
      <Msg m={msg} />
      <div className="stats"><Stat n={rows.length} l="Total Requirements" /><Stat n={ok} l="Submitted" /><Stat n={rows.filter(x => !x.s).length} l="Pending" /><Stat n={rows.filter(x => x.s?.status === 'Incomplete').length} l="Incomplete" /></div>
      <Card t="My Requirements"><div className="tw"><table>
        <thead><tr><th>#</th><th>Requirement</th><th>Status</th><th>Submission Date</th><th>Action</th></tr></thead>
        <tbody>{rows.map((x, i) => <tr key={x.r.id}><td>{i + 1}</td><td>{x.r.name}</td><td><Badge s={x.s ? x.s.status : 'Pending'} /></td><td>{x.s ? fmt(x.s.created_at) : '—'}</td>
          <td>{x.s && <a className="btn" href={fileUrl(x.s.id)} target="_blank" rel="noreferrer">View</a>}
            {active && <button className={'btn' + (x.s ? '' : ' f')} onClick={() => { tgt.current = x.r.id; ref.current.click(); }}>{x.s ? 'Replace' : 'Upload'}</button>}</td></tr>)}</tbody>
      </table></div><input ref={ref} type="file" hidden onChange={up} /></Card>
      <Card t="Requirement Progress"><div className="cb"><div className="bar"><i style={{ width: pct + '%' }} /></div>
        <div className="form" style={{ justifyContent: 'space-between' }}><span className="sub">{ok} out of {rows.length} requirements submitted</span><b>{pct}%</b></div></div></Card>
      {pct >= 60 && <div className="ok-card"><b>✔ You’re on track!</b><div>Keep going and complete all required documents.</div></div>}
    </>
  );
}

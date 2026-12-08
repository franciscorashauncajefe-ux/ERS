import { useRef } from 'react';
import { api, useGet, fileUrl } from '../api';
import { Badge, Stat, Card, Msg, useMsg, EMPTY, semText, fmt, fileOk } from '../ui.jsx';
export default function Staff({ me }) {
  const [meta] = useGet('/meta', EMPTY); const [subs, reload] = useGet('/submissions', []); const [mine] = useGet('/my-subjects', []);
  const [msg, setMsg] = useMsg(); const ref = useRef(); const tgt = useRef();
  const active = meta.years.find(y => y.active); const cur = meta.semesters.find(s => s.id === meta.current_semester);
  const valid = subs.filter(s => mine.some(m => m.id === s.subject_id));
  const total = meta.reqs.length * mine.length; const ok = valid.filter(s => s.status !== 'Incomplete').length;
  const pctAll = total ? Math.round(ok / total * 100) : 0;
  const up = async e => {
    const file = e.target.files[0]; e.target.value = ''; if (!file || !tgt.current) return;
    if (!fileOk(file)) return setMsg({ t: 'err', s: 'Only PDF or image files (JPG, PNG, GIF, WEBP) can be submitted.' });
    const fd = new FormData(); fd.append('requirementId', tgt.current.r); fd.append('subjectId', tgt.current.s); fd.append('file', file);
    try { await api('/submissions', { method: 'POST', form: fd }); setMsg({ t: 'ok', s: 'File submitted.' }); reload(); } catch (x) { setMsg({ t: 'err', s: x.message }); }
  };
  return (
    <>
      <h2>Welcome back,<span>{me.name}!</span></h2>
      <p className="sub">{me.designation} · {active ? 'School Year ' + active.name : 'No active school year yet'} · {semText(cur)}</p>
      <Msg m={msg} />
      <div className="stats"><Stat n={mine.length} l="Subjects handled" /><Stat n={total} l="Total requirements" /><Stat n={ok} l="Submitted" />
        <Stat n={total - valid.length} l="Pending" /><Stat n={valid.filter(s => s.status === 'Incomplete').length} l="Incomplete" /></div>
      {!mine.length && <Card t="My Subjects"><div className="cb">No subjects assigned yet. Ask your chairperson to add the subjects you handle.</div></Card>}
      {mine.map(sb => {
        const rows = meta.reqs.map(r => ({ r, s: valid.find(x => x.requirement_id === r.id && x.subject_id === sb.id) }));
        const n = rows.filter(x => x.s && x.s.status !== 'Incomplete').length; const pct = rows.length ? Math.round(n / rows.length * 100) : 0;
        return (
          <Card key={sb.id} t={sb.name}>
            <div className="cb"><div className="form" style={{ justifyContent: 'space-between' }}><span className="sub" style={{ margin: 0 }}>{n} of {rows.length} requirements submitted</span><b>{pct}%</b></div>
              <div className="bar"><i style={{ width: pct + '%' }} /></div></div>
            <div className="tw"><table>
              <thead><tr><th>#</th><th>Requirement</th><th>Status</th><th>Submission Date</th><th>Action</th></tr></thead>
              <tbody>{rows.map((x, i) => <tr key={x.r.id}><td>{i + 1}</td><td>{x.r.name}</td><td><Badge s={x.s ? x.s.status : 'Pending'} /></td><td>{x.s ? fmt(x.s.created_at) : '—'}</td>
                <td>{x.s && <><a className="btn" href={fileUrl(x.s.id)} target="_blank" rel="noreferrer">View</a><a className="btn" href={fileUrl(x.s.id, true)}>Download</a></>}
                  {active
                    ? <button className={'btn' + (x.s ? '' : ' f')} onClick={() => { tgt.current = { r: x.r.id, s: sb.id }; ref.current.click(); }}>{x.s ? 'Replace' : 'Upload'}</button>
                    : !x.s && <small className="sub">Walang active school year</small>}</td></tr>)}</tbody>
            </table></div>
          </Card>
        );
      })}
      <input ref={ref} type="file" accept=".pdf,image/*" hidden onChange={up} />
      {pctAll >= 60 && <div className="ok-card"><b>✔ You’re on track!</b><div>Keep going and complete all required documents.</div></div>}
    </>
  );
}

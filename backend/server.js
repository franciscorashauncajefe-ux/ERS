import 'dotenv/config';
import express from 'express'; import cors from 'cors'; import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs'; import jwt from 'jsonwebtoken'; import multer from 'multer';
import fs from 'fs'; import path from 'path'; import crypto from 'crypto';

const pool = mysql.createPool({ host: process.env.DB_HOST || 'localhost', user: process.env.DB_USER || 'root', password: process.env.DB_PASS || '', database: process.env.DB_NAME || 'ers' });
const q = async (sql, p = []) => (await pool.query(sql, p))[0];
const SECRET = process.env.JWT_SECRET || 'change-me';
fs.mkdirSync('uploads', { recursive: true });
const ALLOWED = ['.jpg', '.jpeg', '.png', '.gif', '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.txt', '.zip'];
const upload = multer({
  storage: multer.diskStorage({ destination: 'uploads', filename: (r, f, cb) => cb(null, crypto.randomUUID() + path.extname(f.originalname).toLowerCase()) }),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (r, f, cb) => ALLOWED.includes(path.extname(f.originalname).toLowerCase()) ? cb(null, true) : cb(new Error('File type not allowed.'))
});

// Chairpersons can handle many courses: table is created automatically
await q('CREATE TABLE IF NOT EXISTS user_courses (user_id INT NOT NULL, course_id INT NOT NULL, PRIMARY KEY (user_id, course_id))');
await q("INSERT IGNORE INTO user_courses (user_id, course_id) SELECT id, course_id FROM users WHERE role='chair' AND course_id IS NOT NULL");
const courseIdsOf = async u => u.role === 'chair' ? (await q('SELECT course_id FROM user_courses WHERE user_id=?', [u.id])).map(r => r.course_id) : (u.course_id ? [u.course_id] : []);
const inList = ids => (ids.length ? ids : [0]);
const setChairCourses = async (id, ids) => { await q('DELETE FROM user_courses WHERE user_id=?', [id]); for (const c of ids) await q('INSERT INTO user_courses VALUES(?,?)', [id, c]); };

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json());
const wrap = fn => (req, res, next) => fn(req, res, next).catch(next);
const auth = (...roles) => wrap(async (req, res, next) => {
  const t = (req.headers.authorization || '').slice(7) || req.query.token;
  try { const d = jwt.verify(t, SECRET); const [u] = await q('SELECT id,name,username,role,course_id FROM users WHERE id=?', [d.id]); if (!u) throw 0; u.course_ids = await courseIdsOf(u); req.user = u; }
  catch { return res.status(401).json({ error: 'Please log in again.' }); }
  if (roles.length && !roles.includes(req.user.role)) return res.status(403).json({ error: 'Not allowed.' });
  next();
});
const hasUsers = async () => (await q('SELECT COUNT(*) c FROM users'))[0].c > 0;

// ---- Setup & login
app.get('/api/setup', wrap(async (req, res) => res.json({ needed: !(await hasUsers()) })));
app.post('/api/setup', wrap(async (req, res) => {
  if (await hasUsers()) return res.status(403).json({ error: 'Already set up.' });
  const { name, username, password } = req.body;
  if (!name || !username || !password || password.length < 6) return res.status(400).json({ error: 'Fill all fields (password: 6+ characters).' });
  await q('INSERT INTO users(name,username,password_hash,role) VALUES(?,?,?,"admin")', [name, username.toLowerCase(), await bcrypt.hash(password, 10)]);
  res.json({ ok: true });
}));
app.post('/api/login', wrap(async (req, res) => {
  const [u] = await q('SELECT * FROM users WHERE username=?', [(req.body.username || '').toLowerCase()]);
  if (!u || !(await bcrypt.compare(req.body.password || '', u.password_hash))) return res.status(401).json({ error: 'Wrong username or password.' });
  res.json({ token: jwt.sign({ id: u.id }, SECRET, { expiresIn: '8h' }) });
}));
app.get('/api/me', auth(), (req, res) => res.json(req.user));

// ---- School years, courses, requirements (admin controls)
const T = { years: 'school_years', courses: 'courses', requirements: 'requirements' };
app.get('/api/meta', auth(), wrap(async (req, res) => res.json({
  years: await q('SELECT * FROM school_years ORDER BY name DESC'), courses: await q('SELECT * FROM courses ORDER BY name'), reqs: await q('SELECT * FROM requirements ORDER BY id') })));
app.post('/api/:t(years|courses|requirements)', auth('admin'), wrap(async (req, res) => {
  if (!req.body.name?.trim()) return res.status(400).json({ error: 'Name is required.' });
  await q(`INSERT INTO ${T[req.params.t]}(name) VALUES(?)`, [req.body.name.trim()]); res.json({ ok: true });
}));
app.delete('/api/:t(years|courses|requirements)/:id', auth('admin'), wrap(async (req, res) => { await q(`DELETE FROM ${T[req.params.t]} WHERE id=?`, [req.params.id]); res.json({ ok: true }); }));
app.put('/api/years/:id/active', auth('admin'), wrap(async (req, res) => { await q('UPDATE school_years SET active=(id=?)', [req.params.id]); res.json({ ok: true }); }));

// ---- Accounts (admin: anyone, chairperson: staff of own courses)
app.get('/api/users', auth('admin', 'chair'), wrap(async (req, res) => {
  const rows = req.user.role === 'admin' ? await q('SELECT id,name,username,role,course_id FROM users ORDER BY role,name')
    : await q('SELECT id,name,username,role,course_id FROM users WHERE role="staff" AND course_id IN (?) ORDER BY name', [inList(req.user.course_ids)]);
  const names = Object.fromEntries((await q('SELECT id,name FROM courses')).map(c => [c.id, c.name]));
  const uc = await q('SELECT user_id,course_id FROM user_courses');
  res.json(rows.map(u => {
    const ids = u.role === 'chair' ? uc.filter(x => x.user_id === u.id).map(x => x.course_id) : (u.course_id ? [u.course_id] : []);
    return { ...u, course_ids: ids, course: ids.map(i => names[i]).filter(Boolean).join(', ') };
  }));
}));
const idsFrom = v => (Array.isArray(v) ? v : []).map(Number).filter(Boolean);
app.post('/api/users', auth('admin', 'chair'), wrap(async (req, res) => {
  let { name, username, password, role, course_id, course_ids } = req.body; course_id = +course_id || null;
  if (req.user.role === 'chair') { role = 'staff'; if (!req.user.course_ids.includes(course_id)) return res.status(400).json({ error: 'Choose one of your courses.' }); }
  if (!name || !username || !password || password.length < 6 || !['admin', 'chair', 'staff'].includes(role)) return res.status(400).json({ error: 'Fill all fields (password: 6+ characters).' });
  const ids = idsFrom(course_ids);
  if (role === 'chair' && !ids.length) return res.status(400).json({ error: 'Choose at least one course.' });
  if (role === 'staff' && !course_id) return res.status(400).json({ error: 'Choose a course.' });
  const r = await q('INSERT INTO users(name,username,password_hash,role,course_id) VALUES(?,?,?,?,?)', [name, username.toLowerCase(), await bcrypt.hash(password, 10), role, role === 'staff' ? course_id : null]);
  if (role === 'chair') await setChairCourses(r.insertId, ids);
  res.json({ ok: true });
}));
app.patch('/api/users/:id', auth('admin', 'chair'), wrap(async (req, res) => {
  const [t] = await q('SELECT * FROM users WHERE id=?', [req.params.id]);
  if (!t || (req.user.role === 'chair' && (t.role !== 'staff' || !req.user.course_ids.includes(t.course_id)))) return res.status(403).json({ error: 'Not allowed.' });
  const { name, password } = req.body;
  if (name?.trim()) await q('UPDATE users SET name=? WHERE id=?', [name.trim(), t.id]);
  if (password) { if (password.length < 6) return res.status(400).json({ error: 'Password must be 6+ characters.' }); await q('UPDATE users SET password_hash=? WHERE id=?', [await bcrypt.hash(password, 10), t.id]); }
  if (t.role === 'staff' && req.body.course_id) {
    const c = +req.body.course_id;
    if (req.user.role === 'chair' && !req.user.course_ids.includes(c)) return res.status(400).json({ error: 'Choose one of your courses.' });
    await q('UPDATE users SET course_id=? WHERE id=?', [c, t.id]);
  }
  if (t.role === 'chair' && req.user.role === 'admin' && req.body.course_ids) {
    const ids = idsFrom(req.body.course_ids); if (!ids.length) return res.status(400).json({ error: 'Choose at least one course.' });
    await setChairCourses(t.id, ids);
  }
  res.json({ ok: true });
}));
app.delete('/api/users/:id', auth('admin', 'chair'), wrap(async (req, res) => {
  const [t] = await q('SELECT role,course_id FROM users WHERE id=?', [req.params.id]);
  if (!t || +req.params.id === req.user.id || (req.user.role === 'chair' && (t.role !== 'staff' || !req.user.course_ids.includes(t.course_id)))) return res.status(403).json({ error: 'Not allowed.' });
  for (const f of await q('SELECT stored_name FROM submissions WHERE user_id=?', [req.params.id])) fs.rm(path.join('uploads', f.stored_name), () => {});
  await q('DELETE FROM submissions WHERE user_id=?', [req.params.id]); await q('DELETE FROM user_courses WHERE user_id=?', [req.params.id]);
  await q('DELETE FROM users WHERE id=?', [req.params.id]); res.json({ ok: true });
}));

// ---- Submissions (active school year)
const activeYear = async () => (await q('SELECT id FROM school_years WHERE active=1'))[0];
app.get('/api/submissions', auth(), wrap(async (req, res) => {
  const y = req.query.year ? { id: +req.query.year } : await activeYear(); if (!y) return res.json([]);
  let sql = 'SELECT s.id,s.user_id,u.name user_name,s.requirement_id,r.name requirement,s.file_name,s.size,s.status,s.created_at FROM submissions s JOIN users u ON u.id=s.user_id JOIN requirements r ON r.id=s.requirement_id WHERE s.school_year_id=?';
  const p = [y.id];
  if (req.user.role === 'staff') { sql += ' AND s.user_id=?'; p.push(req.user.id); }
  else if (req.user.role === 'chair') { sql += ' AND u.course_id IN (?)'; p.push(inList(req.user.course_ids)); }
  res.json(await q(sql + ' ORDER BY s.created_at DESC', p));
}));
app.post('/api/submissions', auth('staff'), upload.single('file'), wrap(async (req, res) => {
  const y = await activeYear(), rid = +req.body.requirementId;
  if (!y || !rid || !req.file) { if (req.file) fs.rm(req.file.path, () => {}); return res.status(400).json({ error: !y ? 'No active school year yet.' : 'Missing file or requirement.' }); }
  const [old] = await q('SELECT stored_name FROM submissions WHERE user_id=? AND requirement_id=? AND school_year_id=?', [req.user.id, rid, y.id]);
  await q('INSERT INTO submissions(user_id,requirement_id,school_year_id,file_name,stored_name,size) VALUES(?,?,?,?,?,?) ON DUPLICATE KEY UPDATE file_name=VALUES(file_name),stored_name=VALUES(stored_name),size=VALUES(size),status="Submitted",created_at=NOW()',
    [req.user.id, rid, y.id, req.file.originalname, req.file.filename, req.file.size]);
  if (old) fs.rm(path.join('uploads', old.stored_name), () => {});
  res.json({ ok: true });
}));
app.patch('/api/submissions/:id/status', auth('admin', 'chair'), wrap(async (req, res) => {
  if (!['Approved', 'Incomplete'].includes(req.body.status)) return res.status(400).json({ error: 'Invalid status.' });
  const [s] = await q('SELECT u.course_id FROM submissions s JOIN users u ON u.id=s.user_id WHERE s.id=?', [req.params.id]);
  if (!s || (req.user.role === 'chair' && !req.user.course_ids.includes(s.course_id))) return res.status(403).json({ error: 'Not allowed.' });
  await q('UPDATE submissions SET status=? WHERE id=?', [req.body.status, req.params.id]); res.json({ ok: true });
}));
app.get('/api/files/:id', auth(), wrap(async (req, res) => {
  const [s] = await q('SELECT s.*,u.course_id FROM submissions s JOIN users u ON u.id=s.user_id WHERE s.id=?', [req.params.id]);
  const ok = s && (req.user.role === 'admin' || (req.user.role === 'staff' && s.user_id === req.user.id) || (req.user.role === 'chair' && req.user.course_ids.includes(s.course_id)));
  if (!ok) return res.status(404).json({ error: 'Not found.' });
  res.download(path.resolve('uploads', s.stored_name), s.file_name);
}));

app.use((err, req, res, next) => {
  if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'That already exists.' });
  if (err.message === 'File type not allowed.' || err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'File is over 20 MB.' : err.message });
  console.error(err); res.status(500).json({ error: 'Server error.' });
});
app.listen(process.env.PORT || 4000, () => console.log('API running on port ' + (process.env.PORT || 4000)));

import 'dotenv/config';
import express from 'express'; import cors from 'cors'; import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs'; import jwt from 'jsonwebtoken'; import multer from 'multer';
import fs from 'fs'; import path from 'path'; import crypto from 'crypto';

const pool = mysql.createPool({ host: process.env.DB_HOST || 'localhost', user: process.env.DB_USER || 'root', password: process.env.DB_PASS || '', database: process.env.DB_NAME || 'ers', dateStrings: ['DATE'] });
const q = async (sql, p = []) => (await pool.query(sql, p))[0];
const SECRET = process.env.JWT_SECRET || 'change-me';
fs.mkdirSync('uploads', { recursive: true });
const ALLOWED = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.pdf'];
const upload = multer({
  storage: multer.diskStorage({ destination: 'uploads', filename: (r, f, cb) => cb(null, crypto.randomUUID() + path.extname(f.originalname).toLowerCase()) }),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (r, f, cb) => ALLOWED.includes(path.extname(f.originalname).toLowerCase()) && /^(image\/(jpeg|png|gif|webp)|application\/pdf)$/.test(f.mimetype) ? cb(null, true) : cb(new Error('File type not allowed.'))
});

// Chairpersons can handle many courses: table is created automatically
await q('CREATE TABLE IF NOT EXISTS user_courses (user_id INT NOT NULL, course_id INT NOT NULL, PRIMARY KEY (user_id, course_id))');
await q("INSERT IGNORE INTO user_courses (user_id, course_id) SELECT id, course_id FROM users WHERE role='chair' AND course_id IS NOT NULL");
// New tables/columns are created automatically
await q('CREATE TABLE IF NOT EXISTS user_subjects (id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, subject VARCHAR(160) NOT NULL)');
await q('CREATE TABLE IF NOT EXISTS semesters (id INT AUTO_INCREMENT PRIMARY KEY, school_year_id INT NOT NULL, name VARCHAR(40) NOT NULL, start_date DATE NOT NULL, end_date DATE NOT NULL)');
if (!(await q("SHOW COLUMNS FROM submissions LIKE 'subject_id'")).length) {
  await q('ALTER TABLE submissions ADD COLUMN subject_id INT NOT NULL DEFAULT 0, ADD COLUMN semester_id INT NOT NULL DEFAULT 0');
  await q('ALTER TABLE submissions ADD UNIQUE KEY uniq_sub (user_id, requirement_id, subject_id, school_year_id, semester_id)');
  try { for (const n of new Set((await q("SHOW INDEX FROM submissions WHERE Non_unique=0")).map(i => i.Key_name))) if (!['PRIMARY', 'uniq_sub'].includes(n)) await q('ALTER TABLE submissions DROP INDEX `' + n + '`'); }
  catch (e) { console.warn('Could not drop old index:', e.message); }
}
await q('CREATE TABLE IF NOT EXISTS colleges (id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(160) UNIQUE NOT NULL)');
await q('CREATE TABLE IF NOT EXISTS departments (id INT AUTO_INCREMENT PRIMARY KEY, college_id INT NOT NULL, name VARCHAR(160) NOT NULL)');
if (!(await q("SHOW COLUMNS FROM users LIKE 'department_id'")).length) await q("ALTER TABLE users ADD COLUMN department_id INT NULL, ADD COLUMN job_title VARCHAR(80) NOT NULL DEFAULT ''");
if (!(await q("SHOW COLUMNS FROM courses LIKE 'department_id'")).length) await q('ALTER TABLE courses ADD COLUMN department_id INT NULL');
const pwError = p => (!p || p.length < 8 ? 'Password must be at least 8 characters.' : !/[A-Z]/.test(p) ? 'Password needs at least 1 uppercase letter.' : !/[^A-Za-z0-9]/.test(p) ? 'Password needs at least 1 special character (for example ! @ # $).' : '');
const CODES = { 'BS Agricultural and Biosystems Engineering': 'BSABE', 'BS Architecture': 'BSArch', 'BS Civil Engineering': 'BSCE', 'BS Computer Engineering': 'BSCpE', 'BS Computer Science': 'BSCS', 'BS Electrical Engineering': 'BSEE', 'BS Electronics and Communication Engineering': 'BSECE', 'BS Industrial Engineering': 'BSIE', 'BS Industrial Technology': 'BSIndT', 'BS Information Technology': 'BSIT' };
const codeOf = n => CODES[n] || (!/\s/.test(n) ? n : (/^BS\s/i.test(n) ? 'BS' : '') + n.replace(/^BS\s+/i, '').split(/\s+/).filter(w => /^[A-Z]/.test(w)).map(w => w[0]).join(''));
const designation = (u, courses) => u.role === 'admin' ? 'Administrator' : u.role === 'chair' ? 'Chairperson' : (u.course_ids || []).map(id => codeOf((courses.find(c => c.id === id) || {}).name || '?')).join('/') + '-Faculty';
const inScope = (chair, t) => !!((chair.department_id && t.department_id === chair.department_id) || chair.course_ids.includes(t.course_id));
const courseAllowed = async (chair, cid) => { const [c] = await q('SELECT department_id FROM courses WHERE id=?', [cid]); return !!c && (!c.department_id || c.department_id === chair.department_id || chair.course_ids.includes(+cid)); };
const pickSemester = rows => { const t = new Date().toLocaleDateString('en-CA'); return rows.find(r => r.start_date <= t && t <= r.end_date) || [...rows].reverse().find(r => r.start_date <= t) || rows[0] || null; };
const semesterFor = async yearId => (pickSemester(await q('SELECT * FROM semesters WHERE school_year_id=? ORDER BY start_date', [yearId])) || { id: 0 }).id;
const courseIdsOf = async u => u.role === 'chair' ? (await q('SELECT course_id FROM user_courses WHERE user_id=?', [u.id])).map(r => r.course_id) : (u.course_id ? [u.course_id] : []);
const inList = ids => (ids.length ? ids : [0]);
const setChairCourses = async (id, ids) => { await q('DELETE FROM user_courses WHERE user_id=?', [id]); for (const c of ids) await q('INSERT INTO user_courses VALUES(?,?)', [id, c]); };

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json());
const wrap = fn => (req, res, next) => fn(req, res, next).catch(next);
const auth = (...roles) => wrap(async (req, res, next) => {
  const t = (req.headers.authorization || '').slice(7) || req.query.token;
  try { const d = jwt.verify(t, SECRET); const [u] = await q('SELECT id,name,username,role,course_id,department_id,job_title FROM users WHERE id=?', [d.id]); if (!u) throw 0; u.course_ids = await courseIdsOf(u); req.user = u; }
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
  if (!name || !username || !password) return res.status(400).json({ error: 'Fill all fields.' });
  if (pwError(password)) return res.status(400).json({ error: pwError(password) });
  await q('INSERT INTO users(name,username,password_hash,role) VALUES(?,?,?,"admin")', [name, username.toLowerCase(), await bcrypt.hash(password, 10)]);
  res.json({ ok: true });
}));
app.post('/api/login', wrap(async (req, res) => {
  const [u] = await q('SELECT * FROM users WHERE username=?', [(req.body.username || '').toLowerCase()]);
  if (!u || !(await bcrypt.compare(req.body.password || '', u.password_hash))) return res.status(401).json({ error: 'Wrong username or password.' });
  res.json({ token: jwt.sign({ id: u.id }, SECRET, { expiresIn: '8h' }) });
}));
app.get('/api/me', auth(), wrap(async (req, res) => {
  const courses = await q('SELECT id,name FROM courses');
  const [dp] = req.user.department_id ? await q('SELECT d.name department, c.name college FROM departments d JOIN colleges c ON c.id=d.college_id WHERE d.id=?', [req.user.department_id]) : [];
  res.json({ ...req.user, ...(dp || {}), designation: designation(req.user, courses), course: req.user.course_ids.map(i => (courses.find(c => c.id === i) || {}).name).filter(Boolean).join(', ') });
}));
app.post('/api/me/password', auth(), wrap(async (req, res) => {
  const { current, next } = req.body; const [u] = await q('SELECT password_hash FROM users WHERE id=?', [req.user.id]);
  if (!(await bcrypt.compare(current || '', u.password_hash))) return res.status(400).json({ error: 'Current password is wrong.' });
  if (pwError(next)) return res.status(400).json({ error: pwError(next) });
  await q('UPDATE users SET password_hash=? WHERE id=?', [await bcrypt.hash(next, 10), req.user.id]); res.json({ ok: true });
}));
app.get('/api/my-subjects', auth(), wrap(async (req, res) => res.json(await q('SELECT id, subject name FROM user_subjects WHERE user_id=? ORDER BY id', [req.user.id]))));

// ---- School years, courses, requirements (admin controls)
const T = { years: 'school_years', courses: 'courses', requirements: 'requirements' };
app.get('/api/meta', auth(), wrap(async (req, res) => {
  const years = await q('SELECT * FROM school_years ORDER BY name DESC');
  const courses = (await q('SELECT * FROM courses ORDER BY name')).map(c => ({ ...c, code: codeOf(c.name) }));
  const ay = years.find(y => y.active);
  res.json({ years, courses, reqs: await q('SELECT * FROM requirements ORDER BY id'), semesters: await q('SELECT * FROM semesters ORDER BY start_date'), colleges: await q('SELECT * FROM colleges ORDER BY name'), departments: await q('SELECT * FROM departments ORDER BY name'), current_semester: ay ? await semesterFor(ay.id) : 0 });
}));
const semOk = b => b.school_year_id && b.name && b.start_date && b.end_date && b.end_date >= b.start_date;
app.post('/api/semesters', auth('admin'), wrap(async (req, res) => {
  const b = req.body; if (!semOk(b)) return res.status(400).json({ error: 'Choose a semester and enter a start date and an end date (end must not be before start).' });
  await q('INSERT INTO semesters(school_year_id,name,start_date,end_date) VALUES(?,?,?,?)', [b.school_year_id, b.name, b.start_date, b.end_date]); res.json({ ok: true });
}));
app.put('/api/semesters/:id', auth('admin'), wrap(async (req, res) => {
  const b = req.body; if (!semOk(b)) return res.status(400).json({ error: 'Enter valid start and end dates.' });
  await q('UPDATE semesters SET start_date=?, end_date=? WHERE id=?', [b.start_date, b.end_date, req.params.id]); res.json({ ok: true });
}));
app.delete('/api/semesters/:id', auth('admin'), wrap(async (req, res) => { await q('DELETE FROM semesters WHERE id=?', [req.params.id]); res.json({ ok: true }); }));
app.post('/api/colleges', auth('admin'), wrap(async (req, res) => {
  const n = (req.body.name || '').trim(); if (!n) return res.status(400).json({ error: 'Name is required.' });
  await q('INSERT INTO colleges(name) VALUES(?)', [n]); res.json({ ok: true });
}));
app.delete('/api/colleges/:id', auth('admin'), wrap(async (req, res) => {
  const d = (await q('SELECT id FROM departments WHERE college_id=?', [req.params.id])).map(r => r.id);
  if (d.length) { await q('UPDATE users SET department_id=NULL WHERE department_id IN (?)', [d]); await q('DELETE FROM departments WHERE college_id=?', [req.params.id]); }
  await q('DELETE FROM colleges WHERE id=?', [req.params.id]); res.json({ ok: true });
}));
app.post('/api/departments', auth('admin'), wrap(async (req, res) => {
  const n = (req.body.name || '').trim(); if (!n || !req.body.college_id) return res.status(400).json({ error: 'Choose a college and enter a department name.' });
  await q('INSERT INTO departments(college_id,name) VALUES(?,?)', [req.body.college_id, n]); res.json({ ok: true });
}));
app.delete('/api/departments/:id', auth('admin'), wrap(async (req, res) => {
  await q('UPDATE users SET department_id=NULL WHERE department_id=?', [req.params.id]); await q('DELETE FROM departments WHERE id=?', [req.params.id]); res.json({ ok: true });
}));
app.post('/api/courses', auth('admin'), wrap(async (req, res) => {
  const n = (req.body.name || '').trim(); if (!n) return res.status(400).json({ error: 'Name is required.' });
  await q('INSERT INTO courses(name,department_id) VALUES(?,?)', [n, +req.body.department_id || null]); res.json({ ok: true });
}));
app.patch('/api/courses/:id', auth('admin'), wrap(async (req, res) => { await q('UPDATE courses SET department_id=? WHERE id=?', [+req.body.department_id || null, req.params.id]); res.json({ ok: true }); }));
app.post('/api/:t(years|courses|requirements)', auth('admin'), wrap(async (req, res) => {
  if (!req.body.name?.trim()) return res.status(400).json({ error: 'Name is required.' });
  await q(`INSERT INTO ${T[req.params.t]}(name) VALUES(?)`, [req.body.name.trim()]); res.json({ ok: true });
}));
app.delete('/api/:t(years|courses|requirements)/:id', auth('admin'), wrap(async (req, res) => { await q(`DELETE FROM ${T[req.params.t]} WHERE id=?`, [req.params.id]); res.json({ ok: true }); }));
app.put('/api/years/:id/active', auth('admin'), wrap(async (req, res) => { await q('UPDATE school_years SET active=(id=?)', [req.params.id]); res.json({ ok: true }); }));

// ---- Accounts (admin: anyone, chairperson: staff of own courses)
app.get('/api/users', auth('admin', 'chair'), wrap(async (req, res) => {
  const rows = req.user.role === 'admin' ? await q('SELECT id,name,username,role,course_id,department_id,job_title FROM users ORDER BY role,name')
    : await q('SELECT id,name,username,role,course_id,department_id,job_title FROM users WHERE role="staff" AND (department_id = ? OR course_id IN (?)) ORDER BY name', [req.user.department_id || 0, inList(req.user.course_ids)]);
  const names = Object.fromEntries((await q('SELECT id,name FROM courses')).map(c => [c.id, c.name]));
  const uc = await q('SELECT user_id,course_id FROM user_courses');
  const courseRows = await q('SELECT id,name FROM courses'); const subs = await q('SELECT id,user_id,subject FROM user_subjects ORDER BY id');
  const deps = await q('SELECT d.id dep_id, d.name department, c.name college FROM departments d JOIN colleges c ON c.id=d.college_id');
  res.json(rows.map(u => {
    const ids = u.role === 'chair' ? uc.filter(x => x.user_id === u.id).map(x => x.course_id) : (u.course_id ? [u.course_id] : []);
    return { ...u, course_ids: ids, course: ids.map(i => names[i]).filter(Boolean).join(', '), designation: designation({ role: u.role, course_ids: ids }, courseRows), subjects: subs.filter(x => x.user_id === u.id).map(x => x.subject), subject_items: subs.filter(x => x.user_id === u.id).map(x => ({ id: x.id, name: x.subject })), ...(deps.find(d => d.dep_id === u.department_id) || {}) };
  }));
}));
const idsFrom = v => (Array.isArray(v) ? v : []).map(Number).filter(Boolean);
const cleanSubjects = v => [...new Set((Array.isArray(v) ? v : []).map(x => String(x).trim()).filter(Boolean))].slice(0, 20);
const syncSubjects = async (uid, names) => {
  const cur = await q('SELECT id,subject FROM user_subjects WHERE user_id=?', [uid]);
  for (const r of cur) if (!names.includes(r.subject)) {
    for (const f of await q('SELECT stored_name FROM submissions WHERE subject_id=?', [r.id])) fs.rm(path.join('uploads', f.stored_name), () => {});
    await q('DELETE FROM submissions WHERE subject_id=?', [r.id]); await q('DELETE FROM user_subjects WHERE id=?', [r.id]);
  }
  for (const n of names) if (!cur.some(r => r.subject === n)) await q('INSERT INTO user_subjects(user_id,subject) VALUES(?,?)', [uid, n]);
};
app.post('/api/users', auth('admin', 'chair'), wrap(async (req, res) => {
  let { name, username, password, role, course_id, course_ids, department_id, job_title } = req.body; course_id = +course_id || null;
  if (req.user.role === 'chair') { role = 'staff'; if (!(await courseAllowed(req.user, course_id))) return res.status(400).json({ error: 'Choose one of your courses.' }); }
  if (!name || !username || !password || !['admin', 'chair', 'staff'].includes(role)) return res.status(400).json({ error: 'Fill all fields.' });
  if (pwError(password)) return res.status(400).json({ error: pwError(password) });
  const ids = idsFrom(course_ids);
  if (role === 'chair' && !(+department_id)) return res.status(400).json({ error: 'Choose a department.' });
  if (role === 'staff' && req.user.role === 'admin' && !(+department_id)) return res.status(400).json({ error: 'Choose a department.' });
  if (role === 'staff' && !course_id) return res.status(400).json({ error: 'Choose a course.' });
  const subjects = cleanSubjects(req.body.subjects);
  if (role === 'staff' && !subjects.length) return res.status(400).json({ error: 'Add at least one subject.' });
  const r = await q('INSERT INTO users(name,username,password_hash,role,course_id,department_id,job_title) VALUES(?,?,?,?,?,?,?)', [name, username.toLowerCase(), await bcrypt.hash(password, 10), role, role === 'staff' ? course_id : null, role === 'admin' ? null : (req.user.role === 'chair' ? req.user.department_id : (+department_id || null)), String(job_title || '').trim().slice(0, 80)]);
  if (role === 'chair') await setChairCourses(r.insertId, ids);
  if (role === 'staff') await syncSubjects(r.insertId, subjects);
  res.json({ ok: true });
}));
app.patch('/api/users/:id', auth('admin', 'chair'), wrap(async (req, res) => {
  const [t] = await q('SELECT * FROM users WHERE id=?', [req.params.id]);
  if (!t || (req.user.role === 'chair' && (t.role !== 'staff' || !inScope(req.user, t)))) return res.status(403).json({ error: 'Not allowed.' });
  const { name, password } = req.body;
  if (name?.trim()) await q('UPDATE users SET name=? WHERE id=?', [name.trim(), t.id]);
  if (typeof req.body.job_title === 'string') await q('UPDATE users SET job_title=? WHERE id=?', [req.body.job_title.trim().slice(0, 80), t.id]);
  if (req.user.role === 'admin' && t.role !== 'admin' && req.body.department_id !== undefined) await q('UPDATE users SET department_id=? WHERE id=?', [+req.body.department_id || null, t.id]);
  if (password) { if (pwError(password)) return res.status(400).json({ error: pwError(password) }); await q('UPDATE users SET password_hash=? WHERE id=?', [await bcrypt.hash(password, 10), t.id]); }
  if (t.role === 'staff' && Array.isArray(req.body.subjects)) {
    const names = cleanSubjects(req.body.subjects); if (!names.length) return res.status(400).json({ error: 'Add at least one subject.' }); await syncSubjects(t.id, names);
  }
  if (t.role === 'staff' && req.body.course_id) {
    const c = +req.body.course_id;
    if (req.user.role === 'chair' && !(await courseAllowed(req.user, c))) return res.status(400).json({ error: 'Choose one of your courses.' });
    await q('UPDATE users SET course_id=? WHERE id=?', [c, t.id]);
  }
  if (t.role === 'chair' && req.user.role === 'admin' && req.body.course_ids) {
    const ids = idsFrom(req.body.course_ids); if (!ids.length) return res.status(400).json({ error: 'Choose at least one course.' });
    await setChairCourses(t.id, ids);
  }
  res.json({ ok: true });
}));
app.delete('/api/users/:id', auth('admin', 'chair'), wrap(async (req, res) => {
  const [t] = await q('SELECT role,course_id,department_id FROM users WHERE id=?', [req.params.id]);
  if (!t || +req.params.id === req.user.id || (req.user.role === 'chair' && (t.role !== 'staff' || !inScope(req.user, t)))) return res.status(403).json({ error: 'Not allowed.' });
  for (const f of await q('SELECT stored_name FROM submissions WHERE user_id=?', [req.params.id])) fs.rm(path.join('uploads', f.stored_name), () => {});
  await q('DELETE FROM submissions WHERE user_id=?', [req.params.id]); await q('DELETE FROM user_courses WHERE user_id=?', [req.params.id]); await q('DELETE FROM user_subjects WHERE user_id=?', [req.params.id]);
  await q('DELETE FROM users WHERE id=?', [req.params.id]); res.json({ ok: true });
}));

// ---- Submissions (active school year)
const activeYear = async () => (await q('SELECT id FROM school_years WHERE active=1'))[0];
app.get('/api/submissions', auth(), wrap(async (req, res) => {
  const y = req.query.year ? { id: +req.query.year } : await activeYear(); if (!y) return res.json([]);
  let sql = 'SELECT s.id,s.user_id,u.name user_name,s.requirement_id,r.name requirement,s.file_name,s.size,s.status,s.created_at,s.subject_id,sb.subject subject_name FROM submissions s JOIN users u ON u.id=s.user_id JOIN requirements r ON r.id=s.requirement_id LEFT JOIN user_subjects sb ON sb.id=s.subject_id WHERE s.school_year_id=? AND s.semester_id=?';
  const sem = req.query.semester !== undefined ? +req.query.semester : await semesterFor(y.id);
  const p = [y.id, sem];
  if (req.user.role === 'staff') { sql += ' AND s.user_id=?'; p.push(req.user.id); }
  else if (req.user.role === 'chair') { sql += ' AND (u.department_id = ? OR u.course_id IN (?))'; p.push(req.user.department_id || 0, inList(req.user.course_ids)); }
  res.json(await q(sql + ' ORDER BY s.created_at DESC', p));
}));
app.post('/api/submissions', auth('staff'), upload.single('file'), wrap(async (req, res) => {
  const y = await activeYear(), rid = +req.body.requirementId, sid = +req.body.subjectId;
  const [sb] = sid ? await q('SELECT id FROM user_subjects WHERE id=? AND user_id=?', [sid, req.user.id]) : [];
  if (!y || !rid || !sb || !req.file) { if (req.file) fs.rm(req.file.path, () => {}); return res.status(400).json({ error: !y ? 'No active school year yet.' : !sb ? 'Choose one of your subjects.' : 'Missing file or requirement.' }); }
  const sem = await semesterFor(y.id);
  const [old] = await q('SELECT stored_name FROM submissions WHERE user_id=? AND requirement_id=? AND subject_id=? AND school_year_id=? AND semester_id=?', [req.user.id, rid, sid, y.id, sem]);
  await q('INSERT INTO submissions(user_id,requirement_id,subject_id,school_year_id,semester_id,file_name,stored_name,size) VALUES(?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE file_name=VALUES(file_name),stored_name=VALUES(stored_name),size=VALUES(size),status="Submitted",created_at=NOW()',
    [req.user.id, rid, sid, y.id, sem, req.file.originalname, req.file.filename, req.file.size]);
  if (old) fs.rm(path.join('uploads', old.stored_name), () => {});
  res.json({ ok: true });
}));
app.patch('/api/submissions/:id/status', auth('admin', 'chair'), wrap(async (req, res) => {
  if (!['Approved', 'Incomplete'].includes(req.body.status)) return res.status(400).json({ error: 'Invalid status.' });
  const [s] = await q('SELECT u.course_id, u.department_id FROM submissions s JOIN users u ON u.id=s.user_id WHERE s.id=?', [req.params.id]);
  if (!s || (req.user.role === 'chair' && !inScope(req.user, s))) return res.status(403).json({ error: 'Not allowed.' });
  await q('UPDATE submissions SET status=? WHERE id=?', [req.body.status, req.params.id]); res.json({ ok: true });
}));
app.get('/api/files/:id', auth(), wrap(async (req, res) => {
  const [s] = await q('SELECT s.*,u.course_id,u.department_id FROM submissions s JOIN users u ON u.id=s.user_id WHERE s.id=?', [req.params.id]);
  const ok = s && (req.user.role === 'admin' || (req.user.role === 'staff' && s.user_id === req.user.id) || (req.user.role === 'chair' && inScope(req.user, s)));
  if (!ok) return res.status(404).json({ error: 'Not found.' });
  const fp = path.resolve('uploads', s.stored_name);
  if (req.query.download) return res.download(fp, s.file_name);
  res.setHeader('Content-Disposition', "inline; filename*=UTF-8''" + encodeURIComponent(s.file_name)); res.sendFile(fp);
}));

app.use((err, req, res, next) => {
  if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'That already exists.' });
  if (err.message === 'File type not allowed.' || err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'File is over 20 MB.' : 'Only PDF or image files (JPG, PNG, GIF, WEBP) are allowed.' });
  console.error(err); res.status(500).json({ error: 'Server error.' });
});
app.listen(process.env.PORT || 4000, () => console.log('API running on port ' + (process.env.PORT || 4000)));

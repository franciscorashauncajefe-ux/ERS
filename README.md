# End Semester Requirements System (React + Node.js + MySQL)

## 1. Database (XAMPP)
1. Start **Apache** and **MySQL** in XAMPP.
2. Open http://localhost/phpmyadmin -> Import -> choose `backend/schema.sql` -> Go.

## 2. Backend
```
cd backend
copy .env.example .env      (Mac/Linux: cp .env.example .env)
npm install
npm start                   (runs on http://localhost:4000)
```
## 3. Frontend
```
cd frontend
npm install
npm run dev                 (opens http://localhost:5173)
```
## 4. First use
Open the site. The first screen creates the **Admin** account.
Admin: add School Year (set active), Courses, then a Chairperson per course.
Chairperson: adds Instructors/Staff. Instructors upload files (JPEG, PNG, PDF, Word, Excel, PowerPoint, ZIP, TXT; max 20 MB).

CREATE DATABASE IF NOT EXISTS ers;
USE ers;
CREATE TABLE courses (id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(120) UNIQUE NOT NULL);
CREATE TABLE school_years (id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(20) UNIQUE NOT NULL, active TINYINT DEFAULT 0);
CREATE TABLE requirements (id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(120) UNIQUE NOT NULL);
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(120) NOT NULL, username VARCHAR(60) UNIQUE NOT NULL,
  password_hash VARCHAR(100) NOT NULL, role ENUM('admin','chair','staff') NOT NULL, course_id INT NULL,
  FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE SET NULL);
CREATE TABLE submissions (
  id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, requirement_id INT NOT NULL, school_year_id INT NOT NULL, subject_id INT NOT NULL DEFAULT 0, semester_id INT NOT NULL DEFAULT 0,
  file_name VARCHAR(255) NOT NULL, stored_name VARCHAR(100) NOT NULL, size INT NOT NULL,
  status ENUM('Submitted','Approved','Incomplete') DEFAULT 'Submitted', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_sub (user_id, requirement_id, subject_id, school_year_id, semester_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (requirement_id) REFERENCES requirements(id) ON DELETE CASCADE,
  FOREIGN KEY (school_year_id) REFERENCES school_years(id) ON DELETE CASCADE);
INSERT INTO requirements(name) VALUES ('Enrollment Form'),('Grade Report'),('Health Certificate'),('Good Moral Certificate'),('Certificate of Residency');
CREATE TABLE user_courses (user_id INT NOT NULL, course_id INT NOT NULL, PRIMARY KEY (user_id, course_id));
CREATE TABLE user_subjects (id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, subject VARCHAR(160) NOT NULL);
CREATE TABLE semesters (id INT AUTO_INCREMENT PRIMARY KEY, school_year_id INT NOT NULL, name VARCHAR(40) NOT NULL, start_date DATE NOT NULL, end_date DATE NOT NULL);

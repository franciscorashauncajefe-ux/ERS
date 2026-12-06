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
  id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, requirement_id INT NOT NULL, school_year_id INT NOT NULL,
  file_name VARCHAR(255) NOT NULL, stored_name VARCHAR(100) NOT NULL, size INT NOT NULL,
  status ENUM('Submitted','Approved','Incomplete') DEFAULT 'Submitted', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_id, requirement_id, school_year_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (requirement_id) REFERENCES requirements(id) ON DELETE CASCADE,
  FOREIGN KEY (school_year_id) REFERENCES school_years(id) ON DELETE CASCADE);
INSERT INTO requirements(name) VALUES ('Enrollment Form'),('Grade Report'),('Health Certificate'),('Good Moral Certificate'),('Certificate of Residency');

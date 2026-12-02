CREATE DATABASE IF NOT EXISTS `reading_nest` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `reading_nest`;

-- 1. Users Table
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `username` VARCHAR(50) NOT NULL UNIQUE,
  `password` VARCHAR(255) NOT NULL,
  `role` VARCHAR(20) DEFAULT 'Librarian',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Seed Default Admin (admin / admin123)
INSERT INTO `users` (`username`, `password`, `role`) VALUES
('admin', '$2y$10$e0MYzXyjpJS7Pd0RVvHwHe1e8cffp7X6e1wK7oD5V2u.1eZ8w6dGy', 'Librarian')
ON DUPLICATE KEY UPDATE `id`=`id`;

-- 2. Books Table
CREATE TABLE IF NOT EXISTS `books` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `title` VARCHAR(255) NOT NULL,
  `author` VARCHAR(255) NOT NULL,
  `category` VARCHAR(100) NOT NULL,
  `isbn` VARCHAR(50) NOT NULL UNIQUE,
  `available` TINYINT(1) DEFAULT 1,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Seed Books
INSERT INTO `books` (`id`, `title`, `author`, `category`, `isbn`, `available`) VALUES
(1, 'Clean Code', 'Robert C. Martin', 'Programming', '9780132350884', 1),
(2, 'Data Structures & Algorithms', 'Mark Allen Weiss', 'Computer Science', '9780132847377', 0),
(3, 'The Pragmatic Programmer', 'David Thomas', 'Programming', '9780135957059', 1),
(4, 'Database System Concepts', 'Abraham Silberschatz', 'Database', '9780078022159', 1),
(5, 'Computer Networks', 'Andrew S. Tanenbaum', 'Networking', '9780132126953', 0),
(6, 'Artificial Intelligence', 'Stuart Russell', 'AI', '9780134610993', 1),
(7, 'Introduction to Algorithms', 'Thomas H. Cormen', 'Algorithms', '9780262046305', 1),
(8, 'Operating System Concepts', 'Abraham Silberschatz', 'Systems', '9781119800361', 0)
ON DUPLICATE KEY UPDATE `id`=`id`;

-- 3. Members Table
CREATE TABLE IF NOT EXISTS `members` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL,
  `phone` VARCHAR(30) NOT NULL,
  `email` VARCHAR(100) NOT NULL UNIQUE,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Seed Members
INSERT INTO `members` (`id`, `name`, `phone`, `email`) VALUES
(1, 'Ali Khan', '0300-1234567', 'ali.khan@example.com'),
(2, 'Ayesha Malik', '0311-7654321', 'ayesha.malik@example.com'),
(3, 'Hamza Ahmed', '0333-9876543', 'hamza.ahmed@example.com'),
(4, 'Sara Noor', '0345-2223344', 'sara.noor@example.com')
ON DUPLICATE KEY UPDATE `id`=`id`;

-- 4. Transactions Table
CREATE TABLE IF NOT EXISTS `transactions` (
  `transactionId` INT AUTO_INCREMENT PRIMARY KEY,
  `bookId` INT NOT NULL,
  `memberId` INT NOT NULL,
  `issueDate` DATE NOT NULL,
  `dueDate` DATE NOT NULL,
  `returnDate` DATE DEFAULT NULL,
  `fine` DECIMAL(10,2) DEFAULT 0.00,
  `returned` TINYINT(1) DEFAULT 0,
  FOREIGN KEY (`bookId`) REFERENCES `books`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`memberId`) REFERENCES `members`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Seed Transactions
INSERT INTO `transactions` (`transactionId`, `bookId`, `memberId`, `issueDate`, `dueDate`, `returnDate`, `fine`, `returned`) VALUES
(1, 2, 1, '2026-09-17', '2026-10-01', NULL, 0.00, 0),
(2, 5, 2, '2026-09-12', '2026-09-26', NULL, 0.00, 0),
(3, 8, 3, '2026-09-20', '2026-10-04', NULL, 0.00, 0),
(4, 1, 4, '2026-09-01', '2026-09-15', '2026-09-14', 0.00, 1),
(5, 3, 2, '2026-08-22', '2026-09-05', '2026-09-09', 40.00, 1)
ON DUPLICATE KEY UPDATE `transactionId`=`transactionId`;

-- 5. Reservations Table
CREATE TABLE IF NOT EXISTS `reservations` (
  `reservationId` INT AUTO_INCREMENT PRIMARY KEY,
  `bookId` INT NOT NULL,
  `memberId` INT NOT NULL,
  `reservationDate` DATE NOT NULL,
  `active` TINYINT(1) DEFAULT 1,
  FOREIGN KEY (`bookId`) REFERENCES `books`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`memberId`) REFERENCES `members`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Seed Reservations
INSERT INTO `reservations` (`reservationId`, `bookId`, `memberId`, `reservationDate`, `active`) VALUES
(1, 5, 4, '2026-09-25', 1),
(2, 2, 3, '2026-09-18', 0)
ON DUPLICATE KEY UPDATE `reservationId`=`reservationId`;
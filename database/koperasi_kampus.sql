CREATE DATABASE IF NOT EXISTS koperasi_kampus_portal CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE koperasi_kampus_portal;

CREATE TABLE IF NOT EXISTS users (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 username VARCHAR(80) NOT NULL UNIQUE,
 password_hash VARCHAR(255) NOT NULL,
 role ENUM('admin','member') NOT NULL DEFAULT 'member',
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS api_tokens (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 user_id BIGINT UNSIGNED NOT NULL,
 token_hash CHAR(64) NOT NULL UNIQUE,
 expires_at DATETIME NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_tokens_user FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
 INDEX idx_token_expiry(expires_at)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS ai_chat_history (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 user_id BIGINT UNSIGNED NOT NULL,
 question TEXT NOT NULL,
 answer MEDIUMTEXT NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_ai_chat_history_user FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
 INDEX idx_ai_chat_history_user_id(user_id,id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS members (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 user_id BIGINT UNSIGNED NULL UNIQUE,
 member_code VARCHAR(30) NOT NULL UNIQUE,
 full_name VARCHAR(120) NOT NULL,
 email VARCHAR(190) NULL,
 phone VARCHAR(30) NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_members_user FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS products (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 sku VARCHAR(40) NOT NULL UNIQUE,
 name VARCHAR(120) NOT NULL,
 description TEXT NULL,
 category VARCHAR(80) NOT NULL DEFAULT 'Lainnya',
 price DECIMAL(12,2) NOT NULL DEFAULT 0,
 stock INT UNSIGNED NOT NULL DEFAULT 0,
 min_stock INT UNSIGNED NOT NULL DEFAULT 5,
 active TINYINT(1) NOT NULL DEFAULT 1,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS transactions (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 invoice_no VARCHAR(40) NOT NULL UNIQUE,
 member_id BIGINT UNSIGNED NULL,
 total DECIMAL(12,2) NOT NULL DEFAULT 0,
 status ENUM('pending','completed','cancelled') NOT NULL DEFAULT 'completed',
 created_by BIGINT UNSIGNED NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_transactions_member FOREIGN KEY(member_id) REFERENCES members(id) ON DELETE SET NULL,
 CONSTRAINT fk_transactions_user FOREIGN KEY(created_by) REFERENCES users(id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS transaction_items (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 transaction_id BIGINT UNSIGNED NOT NULL,
 product_id BIGINT UNSIGNED NOT NULL,
 quantity INT UNSIGNED NOT NULL,
 unit_price DECIMAL(12,2) NOT NULL,
 subtotal DECIMAL(12,2) NOT NULL,
 CONSTRAINT fk_items_transaction FOREIGN KEY(transaction_id) REFERENCES transactions(id) ON DELETE CASCADE,
 CONSTRAINT fk_items_product FOREIGN KEY(product_id) REFERENCES products(id)
) ENGINE=InnoDB;

-- Akun demo: admin / Admin123! dan anggota / Anggota123!
-- Ganti password setelah impor. Hash di bawah dibuat menggunakan password_hash PHP.
INSERT IGNORE INTO users(username,password_hash,role) VALUES
('admin','$2y$12$oS0VtvWuYyQZYQuM01cn2.UjrJuQH0F4KtPpQpfclta3miSxrmh7O','admin'),
('anggota1','$2y$12$a7QPv3mX8b4A9OslUxWjkegv18HrOqwdoiLmy7ax56K/ub28oFlgu','member');
INSERT IGNORE INTO members(user_id,member_code,full_name,email) SELECT id,'AGT-001','Anggota Demo','anggota@example.test' FROM users WHERE username='anggota1';
INSERT IGNORE INTO products(sku,name,description,category,price,stock,min_stock) VALUES
('ATK-001','Buku Tulis','Buku tulis untuk kebutuhan kuliah','Alat Tulis',6000,50,5),
('ATK-002','Pulpen','Pulpen tinta biru','Alat Tulis',3000,100,10),
('MERCH-001','Tumbler Kampus','Tumbler dengan logo kampus','Perlengkapan Kampus',35000,20,3),
('FOOD-001','Air Mineral 600ml','Air mineral kemasan','Makanan',3500,25,10),
('ATK-003','Kertas Folio Bergaris','Kertas folio untuk catatan kuliah','Alat Tulis',1000,45,50),
('ATK-004','Penggaris 30cm','Penggaris plastik 30 cm','Alat Tulis',4000,0,5),
('LAB-001','Kabel Jumper Dupont','Kabel jumper untuk praktikum','Perlengkapan Praktikum',15000,8,3),
('LAB-002','Protoboard Mini','Papan prototipe praktikum elektronika','Perlengkapan Praktikum',18000,4,2),
('FOOD-002','Roti Coklat','Roti coklat untuk camilan','Makanan',6000,12,5),
('ATK-005','Pulpen Hitam','Pulpen tinta hitam','Alat Tulis',3000,3,5);

-- Tabela e re për rrogat dhe bonuset (Raporti 3). Ekzekutohet një herë në phpMyAdmin (databaza financa_db).
CREATE TABLE IF NOT EXISTS `salary_payments` (
 `id` int(11) NOT NULL AUTO_INCREMENT,
 `business_id` int(11) NOT NULL,
 `employee_id` int(11) NOT NULL,
 `transaction_id` int(11) NOT NULL,
 `kind` enum('rroga','bonus') NOT NULL,
 `salary_key` tinyint(4) DEFAULT NULL,
 `period` char(7) NOT NULL,
 `amount` decimal(10,2) NOT NULL,
 `note` varchar(255) DEFAULT NULL,
 `paid_on` date NOT NULL,
 `created_by_user_id` int(11) NOT NULL,
 `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
 PRIMARY KEY (`id`),
 UNIQUE KEY `uniq_salary` (`employee_id`,`period`,`salary_key`),
 KEY `business_period` (`business_id`,`period`),
 KEY `transaction_id` (`transaction_id`),
 KEY `created_by_user_id` (`created_by_user_id`),
 CONSTRAINT `salary_payments_ibfk_1` FOREIGN KEY (`business_id`) REFERENCES `businesses` (`id`) ON DELETE CASCADE,
 CONSTRAINT `salary_payments_ibfk_2` FOREIGN KEY (`employee_id`) REFERENCES `users` (`id`),
 CONSTRAINT `salary_payments_ibfk_3` FOREIGN KEY (`transaction_id`) REFERENCES `transactions` (`id`) ON DELETE CASCADE,
 CONSTRAINT `salary_payments_ibfk_4` FOREIGN KEY (`created_by_user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

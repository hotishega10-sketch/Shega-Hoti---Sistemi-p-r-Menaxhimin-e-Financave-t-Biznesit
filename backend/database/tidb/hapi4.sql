-- TiDB Cloud, hapi 4 nga 4: ekzekutohet vetëm, para hapit tjetër.
CREATE TABLE IF NOT EXISTS `invoice_items` (
 `id` int(11) NOT NULL AUTO_INCREMENT,
 `invoice_id` int(11) NOT NULL,
 `description` varchar(255) NOT NULL,
 `quantity` int(11) NOT NULL DEFAULT 1,
 `unit_price` decimal(10,2) NOT NULL,
 `total_price` decimal(10,2) NOT NULL,
 PRIMARY KEY (`id`),
 KEY `invoice_id` (`invoice_id`),
 CONSTRAINT `invoice_items_ibfk_1` FOREIGN KEY (`invoice_id`) REFERENCES `invoices` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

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

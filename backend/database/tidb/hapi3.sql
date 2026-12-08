-- TiDB Cloud, hapi 3 nga 4: ekzekutohet vetëm, para hapit tjetër.
CREATE TABLE IF NOT EXISTS `transactions` (
 `id` int(11) NOT NULL AUTO_INCREMENT,
 `business_id` int(11) NOT NULL,
 `user_id` int(11) NOT NULL,
 `category_id` int(11) NOT NULL,
 `amount` decimal(10,2) NOT NULL,
 `type` enum('income','expense') NOT NULL,
 `description` text DEFAULT NULL,
 `date` date NOT NULL,
 `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
 PRIMARY KEY (`id`),
 KEY `business_id` (`business_id`),
 KEY `user_id` (`user_id`),
 KEY `category_id` (`category_id`),
 CONSTRAINT `transactions_ibfk_1` FOREIGN KEY (`business_id`) REFERENCES `businesses` (`id`) ON DELETE CASCADE,
 CONSTRAINT `transactions_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`),
 CONSTRAINT `transactions_ibfk_3` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `invoices` (
 `id` int(11) NOT NULL AUTO_INCREMENT,
 `business_id` int(11) NOT NULL,
 `created_by_user_id` int(11) NOT NULL,
 `client_id` int(11) NOT NULL,
 `invoice_number` varchar(50) NOT NULL,
 `total` decimal(10,2) NOT NULL DEFAULT 0.00,
 `status` enum('e_papaguar','e_paguar','e_vonuar') DEFAULT 'e_papaguar',
 `due_date` date NOT NULL,
 `paid_at` timestamp NULL DEFAULT NULL,
 `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
 PRIMARY KEY (`id`),
 KEY `business_id` (`business_id`),
 KEY `created_by_user_id` (`created_by_user_id`),
 KEY `client_id` (`client_id`),
 CONSTRAINT `invoices_ibfk_1` FOREIGN KEY (`business_id`) REFERENCES `businesses` (`id`) ON DELETE CASCADE,
 CONSTRAINT `invoices_ibfk_2` FOREIGN KEY (`created_by_user_id`) REFERENCES `users` (`id`),
 CONSTRAINT `invoices_ibfk_3` FOREIGN KEY (`client_id`) REFERENCES `clients` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

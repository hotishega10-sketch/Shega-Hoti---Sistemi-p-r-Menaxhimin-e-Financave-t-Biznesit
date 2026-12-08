-- TiDB Cloud: tabela categories. Ekzekutohet vetëm, sipas numrit.
CREATE TABLE IF NOT EXISTS `categories` (
 `id` int(11) NOT NULL AUTO_INCREMENT,
 `business_id` int(11) NOT NULL,
 `name` varchar(100) NOT NULL,
 `type` enum('income','expense') NOT NULL,
 PRIMARY KEY (`id`),
 KEY `business_id` (`business_id`),
 CONSTRAINT `categories_ibfk_1` FOREIGN KEY (`business_id`) REFERENCES `businesses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

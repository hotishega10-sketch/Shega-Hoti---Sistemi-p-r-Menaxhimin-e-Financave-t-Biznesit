-- TiDB Cloud, hapi 1 nga 4: ekzekutohet vetëm, para hapit tjetër.
CREATE TABLE IF NOT EXISTS `businesses` (
 `id` int(11) NOT NULL AUTO_INCREMENT,
 `name` varchar(255) NOT NULL,
 `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
 PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

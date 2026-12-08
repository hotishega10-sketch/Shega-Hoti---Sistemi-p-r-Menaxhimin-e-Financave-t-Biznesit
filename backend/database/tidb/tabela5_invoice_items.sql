-- TiDB Cloud: tabela invoice_items. Ekzekutohet vetëm, sipas numrit.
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

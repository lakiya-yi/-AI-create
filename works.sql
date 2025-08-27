-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- 主机： 127.0.0.1
-- 生成日期： 2025-08-27 15:05:06
-- 服务器版本： 10.4.32-MariaDB
-- PHP 版本： 8.0.30

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- 数据库： `ai_drawing`
--

-- --------------------------------------------------------

--
-- 表的结构 `works`
--

CREATE TABLE `works` (
  `id` int(11) NOT NULL,
  `title` varchar(255) NOT NULL,
  `description` text DEFAULT NULL,
  `image_url` varchar(500) NOT NULL,
  `prompt` text NOT NULL,
  `tags` varchar(100) DEFAULT NULL,
  `author` int(11) NOT NULL,
  `views` int(11) DEFAULT 0,
  `likes` int(11) DEFAULT 0,
  `downloads` int(11) DEFAULT 0,
  `is_public` varchar(1) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- 转存表中的数据 `works`
--

INSERT INTO `works` (`id`, `title`, `description`, `image_url`, `prompt`, `tags`, `author`, `views`, `likes`, `downloads`, `is_public`, `created_at`, `updated_at`) VALUES
(92, '山间晨雾', '清晨山间的薄雾与松树林，光影柔和', 'https://p2.ssl.qhimgs1.com/sdr/400__/t014483cac07cc47112.jpg', 'oil painting of mountain mist at dawn, soft light', '赛博朋克', 1, 235, 42, 8, '1', '2024-03-15 00:20:30', '2025-08-25 10:29:38'),
(94, '向日葵花束', '饱满的向日葵插在陶瓶中，暖色调', 'https://p2.ssl.qhimgs1.com/sdr/400__/t01624a7b62dd2b4b88.jpg', 'digital art of sunflower bouquet, warm tones', '数字艺术', 1, 312, 58, 12, '1', '2024-03-17 06:10:22', '2025-08-27 12:42:24'),
(96, '星空湖泊', '夜晚湖面倒映星空，静谧深邃', 'https://p2.ssl.qhimgs1.com/sdr/400__/t04894edafb05bd0b78.jpg', 'ink painting of starry lake, quiet and deep', '水墨画', 1, 421, 76, 15, '1', '2024-03-19 12:15:10', '2025-08-25 09:21:30'),
(98, '樱花飘落', '粉色樱花在春风中飘落，浪漫场景', 'https://p0.ssl.qhimgs1.com/sdr/400__/t0164a97321c8f529c4.jpg', 'watercolor of cherry blossoms falling, romantic', '水彩', 1, 356, 82, 18, '1', '2024-03-21 01:15:50', '2025-08-27 12:42:52'),
(100, '麦田群鸟', '金黄色麦田与飞过的鸟群，梵高风格', 'https://p1.ssl.qhimgs1.com/sdr/400__/t01b9fffa660615fa4b.jpg', 'oil painting of wheat field with birds, Van Gogh style', '油画', 1, 402, 91, 22, '1', '2024-03-23 03:25:30', '2025-08-27 12:43:33'),
(102, '秋日枫叶', '红色枫叶铺满地面，秋意浓厚', 'https://p1.ssl.qhimgs1.com/sdr/400__/t0163b9605832be0251.jpg', 'printmaking of autumn maple leaves, rich autumn', '版画', 1, 198, 38, 6, '1', '2024-03-25 02:05:12', '2025-08-27 12:43:54'),
(104, '沙漠驼队', '骆驼在沙漠中行走，落日余晖', 'https://p0.ssl.qhimgs1.com/sdr/400__/t018bcc0c7f7bd5f7b0.jpg', 'watercolor of desert camel team, sunset', '水彩', 1, 324, 68, 14, '0', '2024-03-27 00:30:15', '2025-08-27 12:44:12'),
(106, '古建筑飞檐', '中式古建筑的飞檐斗拱，对称美感', 'https://p1.ssl.qhimgs1.com/sdr/400__/t0168ffb54562528a0b.jpg', 'ink painting of ancient building eaves, symmetry', '水墨画', 1, 245, 49, 9, '1', '2024-03-29 03:05:40', '2025-08-27 12:46:10'),
(108, '雪花森林', '雪覆盖的森林，冬日静谧', 'https://p5.ssl.qhimgs1.com/sdr/400__/t04bd8019cc1433bd65.jpg', 'printmaking of snow forest, winter quiet', '版画', 1, 187, 36, 7, '0', '2024-04-01 02:15:30', '2025-08-27 12:55:01'),
(110, '荷花池塘', '夏日池塘中的荷花与荷叶，清新', 'https://p1.ssl.qhimgs1.com/sdr/400__/t045e1811ac90d05cb1.jpg', 'watercolor of lotus pond, fresh summer', '水彩', 1, 345, 72, 15, '1', '2024-04-03 01:20:15', '2025-08-27 12:53:53'),
(112, '极光夜空', '绿色极光在夜空中舞动，奇幻', 'https://p0.ssl.qhimgs1.com/sdr/400__/t0412bfc73901a15980.jpg', 'oil painting of aurora夜空, fantasy', '油画', 1, 456, 102, 25, '1', '2024-04-05 11:30:20', '2025-08-27 12:52:45'),
(114, '抽象几何', '彩色几何图形拼接，现代艺术', 'https://p0.ssl.qhimgs1.com/sdr/400__/t016f0285fb7b95adb0.jpg', 'digital art of abstract geometry, modern', '数字艺术', 1, 167, 32, 5, '0', '2024-04-07 00:40:10', '2025-08-27 12:43:14'),
(115, '赛博朋克城市夜景，霓虹灯光，未来科技感', NULL, 'https://p1.ssl.qhimgs1.com/sdr/400__/t04fbc0823724e02957.jpg', '赛博朋克城市夜景，霓虹灯光，未来科技感', '[\"realistic\"]', 1, 0, 0, 0, NULL, '2025-08-25 17:40:30', '2025-08-27 12:53:08');

--
-- 转储表的索引
--

--
-- 表的索引 `works`
--
ALTER TABLE `works`
  ADD PRIMARY KEY (`id`),
  ADD KEY `author_id` (`author`);

--
-- 在导出的表使用AUTO_INCREMENT
--

--
-- 使用表AUTO_INCREMENT `works`
--
ALTER TABLE `works`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=116;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;

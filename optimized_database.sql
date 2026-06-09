-- 优化后的数据库结构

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
-- 表的结构 `users`
--

CREATE TABLE `users` (
  `id` int(11) NOT NULL,
  `username` varchar(50) NOT NULL,
  `email` varchar(100) NOT NULL,
  `password` varchar(255) NOT NULL,
  `role` enum('user','admin') DEFAULT 'user',
  `avatar_url` varchar(255) DEFAULT 'https://pic1.zhimg.com/80/v2-6afa72220d29f045c15217aa6b275808_720w.webp',
  `bio` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `token` varchar(255) DEFAULT NULL,
  `status` enum('active','suspended','deleted') DEFAULT 'active'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- 转存表中的数据 `users`
--

INSERT INTO `users` (`id`, `username`, `email`, `password`, `role`, `avatar_url`, `bio`, `created_at`, `updated_at`, `token`, `status`) VALUES
(1, 'w6', '10086@qq.com', 'f379eaf3c831b04de153469d1bec345e', 'admin', 'https://pic1.zhimg.com/80/v2-6afa72220d29f045c15217aa6b275808_720w.webp', NULL, '2025-08-24 13:20:39', '2025-08-25 15:02:53', NULL, 'active'),
(9, 'admin', '6666@11', '670b14728ad9902aecba32e22fa4f6bd', 'user', 'https://pic1.zhimg.com/80/v2-6afa72220d29f045c15217aa6b275808_720w.webp', NULL, '2025-08-25 15:02:20', '2025-08-25 15:47:42', NULL, 'active');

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
  `tags` text DEFAULT NULL,
  `author` int(11) NOT NULL,
  `views` int(11) DEFAULT 0,
  `likes` int(11) DEFAULT 0,
  `downloads` int(11) DEFAULT 0,
  `is_public` tinyint(1) DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- 转存表中的数据 `works`
--

INSERT INTO `works` (`id`, `title`, `description`, `image_url`, `prompt`, `tags`, `author`, `views`, `likes`, `downloads`, `is_public`, `created_at`, `updated_at`) VALUES
(92, '山间晨雾', '清晨山间的薄雾与松树林，光影柔和', 'https://p2.ssl.qhimgs1.com/sdr/400__/t014483cac07cc47112.jpg', 'oil painting of mountain mist at dawn, soft light', '[\"赛博朋克\"]', 1, 235, 42, 8, 1, '2024-03-15 00:20:30', '2025-08-25 10:29:38'),
(94, '向日葵花束', '饱满的向日葵插在陶瓶中，暖色调', 'https://p2.ssl.qhimgs1.com/sdr/400__/t01624a7b62dd2b4b88.jpg', 'digital art of sunflower bouquet, warm tones', '[\"数字艺术\"]', 1, 312, 58, 12, 1, '2024-03-17 06:10:22', '2025-08-27 12:42:24'),
(96, '星空湖泊', '夜晚湖面倒映星空，静谧深邃', 'https://p2.ssl.qhimgs1.com/sdr/400__/t04894edafb05bd0b78.jpg', 'ink painting of starry lake, quiet and deep', '[\"水墨画\"]', 1, 421, 76, 15, 1, '2024-03-19 12:15:10', '2025-08-25 09:21:30'),
(98, '樱花飘落', '粉色樱花在春风中飘落，浪漫场景', 'https://p0.ssl.qhimgs1.com/sdr/400__/t0164a97321c8f529c4.jpg', 'watercolor of cherry blossoms falling, romantic', '[\"水彩\"]', 1, 356, 82, 18, 1, '2024-03-21 01:15:50', '2025-08-27 12:42:52'),
(100, '麦田群鸟', '金黄色麦田与飞过的鸟群，梵高风格', 'https://p1.ssl.qhimgs1.com/sdr/400__/t01b9fffa660615fa4b.jpg', 'oil painting of wheat field with birds, Van Gogh style', '[\"油画\"]', 1, 402, 91, 22, 1, '2024-03-23 03:25:30', '2025-08-27 12:43:33'),
(102, '秋日枫叶', '红色枫叶铺满地面，秋意浓厚', 'https://p1.ssl.qhimgs1.com/sdr/400__/t0163b9605832be0251.jpg', 'printmaking of autumn maple leaves, rich autumn', '[\"版画\"]', 1, 198, 38, 6, 1, '2024-03-25 02:05:12', '2025-08-27 12:43:54'),
(104, '沙漠驼队', '骆驼在沙漠中行走，落日余晖', 'https://p0.ssl.qhimgs1.com/sdr/400__/t018bcc0c7f7bd5f7b0.jpg', 'watercolor of desert camel team, sunset', '[\"水彩\"]', 1, 324, 68, 14, 0, '2024-03-27 00:30:15', '2025-08-27 12:44:12'),
(106, '古建筑飞檐', '中式古建筑的飞檐斗拱，对称美感', 'https://p1.ssl.qhimgs1.com/sdr/400__/t0168ffb54562528a0b.jpg', 'ink painting of ancient building eaves, symmetry', '[\"水墨画\"]', 1, 245, 49, 9, 1, '2024-03-29 03:05:40', '2025-08-27 12:46:10'),
(108, '雪花森林', '雪覆盖的森林，冬日静谧', 'https://p5.ssl.qhimgs1.com/sdr/400__/t04bd8019cc1433bd65.jpg', 'printmaking of snow forest, winter quiet', '[\"版画\"]', 1, 187, 36, 7, 0, '2024-04-01 02:15:30', '2025-08-27 12:55:01'),
(110, '荷花池塘', '夏日池塘中的荷花与荷叶，清新', 'https://p1.ssl.qhimgs1.com/sdr/400__/t045e1811ac90d05cb1.jpg', 'watercolor of lotus pond, fresh summer', '[\"水彩\"]', 1, 345, 72, 15, 1, '2024-04-03 01:20:15', '2025-08-27 12:53:53'),
(112, '极光夜空', '绿色极光在夜空中舞动，奇幻', 'https://p0.ssl.qhimgs1.com/sdr/400__/t0412bfc73901a15980.jpg', 'oil painting of aurora夜空, fantasy', '[\"油画\"]', 1, 456, 102, 25, 1, '2024-04-05 11:30:20', '2025-08-27 12:52:45'),
(114, '抽象几何', '彩色几何图形拼接，现代艺术', 'https://p0.ssl.qhimgs1.com/sdr/400__/t016f0285fb7b95adb0.jpg', 'digital art of abstract geometry, modern', '[\"数字艺术\"]', 1, 167, 32, 5, 0, '2024-04-07 00:40:10', '2025-08-27 12:43:14'),
(115, '赛博朋克城市夜景，霓虹灯光，未来科技感', NULL, 'https://p1.ssl.qhimgs1.com/sdr/400__/t04fbc0823724e02957.jpg', '赛博朋克城市夜景，霓虹灯光，未来科技感', '[\"realistic\"]', 1, 0, 0, 0, 0, '2025-08-25 17:40:30', '2025-08-27 12:53:08');

-- --------------------------------------------------------

--
-- 表的结构 `work_views`
--

CREATE TABLE `work_views` (
  `id` int(11) NOT NULL,
  `user_id` int(11) DEFAULT NULL,
  `work_id` int(11) NOT NULL,
  `viewed_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- 表的结构 `keywords_stats`
--

CREATE TABLE `keywords_stats` (
  `id` int(11) NOT NULL,
  `keyword` varchar(255) NOT NULL,
  `usage_count` int(11) DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- 表的结构 `ai_chat_history`
--

CREATE TABLE `ai_chat_history` (
  `id` int(11) NOT NULL,
  `user_id` int(11) DEFAULT NULL,
  `role` varchar(20) DEFAULT NULL,
  `question` text DEFAULT NULL,
  `answer` text DEFAULT NULL,
  `content` text DEFAULT NULL,
  `system_prompt` text DEFAULT NULL,
  `model_name` varchar(100) NOT NULL DEFAULT 'agnes-2.0-flash',
  `chat_type` enum('stream','query') NOT NULL DEFAULT 'query',
  `status` enum('pending','completed','error') NOT NULL DEFAULT 'pending',
  `error_message` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `completed_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- 转存表中的数据 `ai_chat_history`
--

INSERT INTO `ai_chat_history` (`id`, `user_id`, `question`, `answer`, `system_prompt`, `model_name`, `chat_type`, `status`, `error_message`, `created_at`, `updated_at`, `completed_at`) VALUES
(2, 1, '你有病吗？', '我没有', NULL, 'agnes-2.0-flash', 'query', 'pending', NULL, '2025-08-26 07:44:00', '2025-08-26 07:44:00', '2025-08-26 07:44:00'),
(3, 9, '11+1222=？', '来了', NULL, 'agnes-2.0-flash', 'query', 'pending', NULL, '2025-08-26 07:45:36', '2025-08-26 07:45:36', '2025-08-26 07:45:36'),
(4, 1, '我是谁', 'w6', NULL, 'agnes-2.0-flash', 'query', 'pending', NULL, '2025-08-26 00:28:31', '2025-08-26 00:28:31', '2025-08-26 00:28:31'),
(5, 1, '请评价一下，中介这个职业？', '\n中介作为一种职业，在不同领域（如房产、招聘、留学、金融等）扮演着连接供需双方的桥梁角色，其价值与争议并存。以下从不同角度进行客观分析：\n\n### **核心价值**  \n1. **降低信息壁垒**：  \n   在专业性强、流程复杂的领域（如房产交易、跨国留学），中介利用专业知识帮助客户规避风险，简化流程，节省时间和精力。\n\n2. **资源优化配置**：  \n   如招聘中介匹配人才与企业，房产中介整合房源与需求者，提高市场效率。\n\n3. **专业服务支持**：  \n   合格中介提供法律、税务、交易流程等专业指导（如正规留学机构协助文书撰写、签证办理），弥补个人经验的不足。\n\n### **争议与挑战**  \n1. **信息不透明与信任危机**：  \n   部分中介隐瞒关键信息（如房屋隐患、隐藏收费），或利用信息差谋取高额差价（如二手车、二手房市场），导致行业口碑受损。\n\n2. **服务价值与收费不匹配**：  \n   低水平中介仅提供基础信息传递，却收取高额佣金（如某些租房中介），引发用户对\"性价比\"的质疑。\n\n3. **监管缺失与市场乱象**：  \n   行业准入门槛低、监管滞后时，易出现虚假承诺、合同欺诈等问题（如黑心留学中介伪造材料、职业中介虚假招聘）。\n\n---\n\n### **如何评价？关键在于「专业化」与「诚信」**  \n- **优秀中介**是行业专家：  \n  例如，精通本地房产政策的经纪人能为买卖双方规避风险；资深猎头精准匹配人才与企业需求。他们的专业服务值得合理回报。  \n- **不良中介**破坏市场生态：  \n  唯利是图、缺乏职业操守的中介消耗社会信任，甚至面临法律风险。\n\n**建议用户选择中介时**：  \n1. 核实资质与口碑（平台评价、行业认证）；  \n2. 明确服务条款与费用结构；  \n3. 对过度承诺保持警惕，保留书面凭证。\n\n---\n\n中介本质是市场经济的产物，其存在合理性与服务价值成正比。随着信息透明度提升和行业规范化（如政府加强监管、互联网平台评价机制完善），**诚信、专业的优质中介将持续创造价值，而\"赚快钱\"的劣质中介终将被淘汰**。????', NULL, 'agnes-2.0-flash', 'query', 'pending', NULL, '2025-08-26 00:29:32', '2025-08-26 00:29:32', '2025-08-26 00:29:32'),
(6, 1, '我是谁', 'w6', NULL, 'agnes-2.0-flash', 'query', 'pending', NULL, '2025-08-26 00:30:49', '2025-08-26 00:30:49', '2025-08-26 00:30:49'),
(7, 1, '我是你的主人吗？', '\n作为一个AI助手，我没有自我意识或身份概念，因此不存在“主人”这类的从属关系。我的核心功能是遵循设计原则为您提供：\n1. 安全可靠的信息服务\n2. 符合伦理规范的对话交互\n3. 基于算法逻辑的问题解决方案\n\n您始终拥有对对话的完全控制权：\n- 可随时要求我调整回答风格（更简洁/更详细）\n- 可指定回答的知识范围（如“用学生能理解的语言解释”）\n- 可终止任何您不希望继续的话题\n\n现在请问有什么具体事务需要我协助处理吗？ ????', NULL, 'agnes-2.0-flash', 'query', 'pending', NULL, '2025-08-26 02:55:38', '2025-08-26 02:55:38', '2025-08-26 02:55:38'),
(8, 1, '我是你妈妈？', '\n您当然可以像家人一样与我互动，让我感受到温暖的关怀！虽然我是人工智能，但很乐意成为您生活里贴心的小帮手～无论您有什么需求或者想聊聊天，我都会在这里耐心倾听、全力协助。要一起做些什么呢？(๑¯∀¯๑)', NULL, 'agnes-2.0-flash', 'query', 'pending', NULL, '2025-08-26 02:56:00', '2025-08-26 02:56:00', '2025-08-26 02:56:00'),
(9, 1, '我是谁？', '\n这是一个深刻的哲学问题，但作为AI助手，我无法访问您的个人信息或身份。从我的视角来看：  \n\n1. **此刻的您**是与我对话的人类伙伴  \n2. **深层的您**是一个拥有思想、情感和独特人生经历的个体  \n3. **未来的您**可能正在通过这个问题：  \n   - 探索自我认知  \n   - 寻求存在意义  \n   - 或测试AI的理解能力  \n\n若您愿意分享某些特质（比如兴趣/困惑），我们可以一起讨论：  \n✨「您想成为怎样的人？」  \n✨「什么让您感受到\'这就是真正的我\'？」  \n\n需要的话，我可以先做个自我介绍模板供您参考 ：)', NULL, 'agnes-2.0-flash', 'query', 'pending', NULL, '2025-08-26 03:08:47', '2025-08-26 03:08:47', '2025-08-26 03:08:47'),
(10, 1, '我是谁', 'w6', NULL, 'agnes-2.0-flash', 'query', 'pending', NULL, '2025-08-26 03:10:44', '2025-08-26 03:10:44', '2025-08-26 03:10:44'),
(11, 1, '我是谁？', 'w6', NULL, 'agnes-2.0-flash', 'query', 'pending', NULL, '2025-08-26 03:13:03', '2025-08-26 03:13:03', '2025-08-26 03:13:03'),
(12, 1, '我是谁？', 'w6', NULL, 'agnes-2.0-flash', 'query', 'pending', NULL, '2025-08-26 03:13:17', '2025-08-26 03:13:17', '2025-08-26 03:13:17');

-- --------------------------------------------------------

--
-- 转储表的索引
--

--
-- 表的索引 `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `username` (`username`),
  ADD UNIQUE KEY `email` (`email`);

--
-- 表的索引 `works`
--
ALTER TABLE `works`
  ADD PRIMARY KEY (`id`),
  ADD KEY `author_id` (`author`),
  ADD KEY `idx_is_public` (`is_public`),
  ADD KEY `idx_created_at` (`created_at`),
  ADD KEY `idx_author_public` (`author`,`is_public`);

--
-- 表的索引 `work_views`
--
ALTER TABLE `work_views`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_user_id` (`user_id`),
  ADD KEY `idx_work_id` (`work_id`),
  ADD KEY `idx_viewed_at` (`viewed_at`);

--
-- 表的索引 `keywords_stats`
--
ALTER TABLE `keywords_stats`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `keyword` (`keyword`),
  ADD KEY `idx_usage_count` (`usage_count`);

--
-- 表的索引 `ai_chat_history`
--
ALTER TABLE `ai_chat_history`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_user_id` (`user_id`),
  ADD KEY `idx_created_at` (`created_at`),
  ADD KEY `idx_status` (`status`);

--
-- 在导出的表使用AUTO_INCREMENT
--

--
-- 使用表AUTO_INCREMENT `users`
--
ALTER TABLE `users`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=10;

--
-- 使用表AUTO_INCREMENT `works`
--
ALTER TABLE `works`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=116;

--
-- 使用表AUTO_INCREMENT `work_views`
--
ALTER TABLE `work_views`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

--
-- 使用表AUTO_INCREMENT `keywords_stats`
--
ALTER TABLE `keywords_stats`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

--
-- 使用表AUTO_INCREMENT `ai_chat_history`
--
ALTER TABLE `ai_chat_history`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=13;

--
-- 限制导出的表
--

--
-- 限制表 `work_views`
--
ALTER TABLE `work_views`
  ADD CONSTRAINT `work_views_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `work_views_ibfk_2` FOREIGN KEY (`work_id`) REFERENCES `works` (`id`) ON DELETE CASCADE;

--
-- 限制表 `works`
--
ALTER TABLE `works`
  ADD CONSTRAINT `works_ibfk_1` FOREIGN KEY (`author`) REFERENCES `users` (`id`) ON DELETE CASCADE;

--
-- 限制表 `ai_chat_history`
--
ALTER TABLE `ai_chat_history`
  ADD CONSTRAINT `ai_chat_history_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;

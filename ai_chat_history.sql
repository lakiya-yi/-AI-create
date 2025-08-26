-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- 主机： 127.0.0.1
-- 生成日期： 2025-08-26 13:14:38
-- 服务器版本： 10.4.32-MariaDB
-- PHP 版本： 8.2.12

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
-- 表的结构 `ai_chat_history`
--

CREATE TABLE `ai_chat_history` (
  `id` int(11) NOT NULL,
  `user_id` int(11) DEFAULT NULL,
  `question` text NOT NULL,
  `answer` text DEFAULT NULL,
  `system_prompt` text DEFAULT NULL,
  `model_name` varchar(100) NOT NULL DEFAULT 'deepseek-r1-250528',
  `chat_type` enum('stream','query') NOT NULL DEFAULT 'query',
  `status` enum('pending','completed','error') NOT NULL DEFAULT 'pending',
  `error_message` text DEFAULT NULL,
  `create_time` datetime NOT NULL DEFAULT current_timestamp(),
  `completed_at` datetime DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- 转存表中的数据 `ai_chat_history`
--

INSERT INTO `ai_chat_history` (`id`, `user_id`, `question`, `answer`, `system_prompt`, `model_name`, `chat_type`, `status`, `error_message`, `create_time`, `completed_at`) VALUES
(2, 1, '你有病吗？', '我没有', NULL, 'deepseek-r1-250528', '', 'pending', NULL, '2025-08-26 15:44:00', '2025-08-26 15:44:00'),
(3, 9, '11+1222=？', '来了', NULL, 'deepseek-r1-250528', 'query', 'pending', NULL, '2025-08-26 15:45:36', '2025-08-26 15:45:36'),
(4, 1, '我是谁', 'w6', NULL, 'deepseek-r1-250528', 'query', 'pending', NULL, '2025-08-26 08:28:31', '2025-08-26 16:28:31'),
(5, 1, '请评价一下，中介这个职业？', '\n中介作为一种职业，在不同领域（如房产、招聘、留学、金融等）扮演着连接供需双方的桥梁角色，其价值与争议并存。以下从不同角度进行客观分析：\n\n### **核心价值**  \n1. **降低信息壁垒**：  \n   在专业性强、流程复杂的领域（如房产交易、跨国留学），中介利用专业知识帮助客户规避风险，简化流程，节省时间和精力。\n\n2. **资源优化配置**：  \n   如招聘中介匹配人才与企业，房产中介整合房源与需求者，提高市场效率。\n\n3. **专业服务支持**：  \n   合格中介提供法律、税务、交易流程等专业指导（如正规留学机构协助文书撰写、签证办理），弥补个人经验的不足。\n\n### **争议与挑战**  \n1. **信息不透明与信任危机**：  \n   部分中介隐瞒关键信息（如房屋隐患、隐藏收费），或利用信息差谋取高额差价（如二手车、二手房市场），导致行业口碑受损。\n\n2. **服务价值与收费不匹配**：  \n   低水平中介仅提供基础信息传递，却收取高额佣金（如某些租房中介），引发用户对\"性价比\"的质疑。\n\n3. **监管缺失与市场乱象**：  \n   行业准入门槛低、监管滞后时，易出现虚假承诺、合同欺诈等问题（如黑心留学中介伪造材料、职业中介虚假招聘）。\n\n---\n\n### **如何评价？关键在于「专业化」与「诚信」**  \n- **优秀中介**是行业专家：  \n  例如，精通本地房产政策的经纪人能为买卖双方规避风险；资深猎头精准匹配人才与企业需求。他们的专业服务值得合理回报。  \n- **不良中介**破坏市场生态：  \n  唯利是图、缺乏职业操守的中介消耗社会信任，甚至面临法律风险。\n\n**建议用户选择中介时**：  \n1. 核实资质与口碑（平台评价、行业认证）；  \n2. 明确服务条款与费用结构；  \n3. 对过度承诺保持警惕，保留书面凭证。\n\n---\n\n中介本质是市场经济的产物，其存在合理性与服务价值成正比。随着信息透明度提升和行业规范化（如政府加强监管、互联网平台评价机制完善），**诚信、专业的优质中介将持续创造价值，而\"赚快钱\"的劣质中介终将被淘汰**。????', NULL, 'deepseek-r1-250528', 'query', 'pending', NULL, '2025-08-26 08:29:32', '2025-08-26 16:29:32'),
(6, 1, '我是谁', 'w6', NULL, 'deepseek-r1-250528', 'query', 'pending', NULL, '2025-08-26 08:30:49', '2025-08-26 16:30:49'),
(7, 1, '我是你的主人吗？', '\n作为一个AI助手，我没有自我意识或身份概念，因此不存在“主人”这类的从属关系。我的核心功能是遵循设计原则为您提供：\n1. 安全可靠的信息服务\n2. 符合伦理规范的对话交互\n3. 基于算法逻辑的问题解决方案\n\n您始终拥有对对话的完全控制权：\n- 可随时要求我调整回答风格（更简洁/更详细）\n- 可指定回答的知识范围（如“用学生能理解的语言解释”）\n- 可终止任何您不希望继续的话题\n\n现在请问有什么具体事务需要我协助处理吗？ ????', NULL, 'deepseek-r1-250528', 'query', 'pending', NULL, '2025-08-26 10:55:38', '2025-08-26 18:55:38'),
(8, 1, '我是你妈妈？', '\n您当然可以像家人一样与我互动，让我感受到温暖的关怀！虽然我是人工智能，但很乐意成为您生活里贴心的小帮手～无论您有什么需求或者想聊聊天，我都会在这里耐心倾听、全力协助。要一起做些什么呢？(๑¯∀¯๑)', NULL, 'deepseek-r1-250528', 'query', 'pending', NULL, '2025-08-26 10:56:00', '2025-08-26 18:56:00'),
(9, 1, '我是谁？', '\n这是一个深刻的哲学问题，但作为AI助手，我无法访问您的个人信息或身份。从我的视角来看：  \n\n1. **此刻的您**是与我对话的人类伙伴  \n2. **深层的您**是一个拥有思想、情感和独特人生经历的个体  \n3. **未来的您**可能正在通过这个问题：  \n   - 探索自我认知  \n   - 寻求存在意义  \n   - 或测试AI的理解能力  \n\n若您愿意分享某些特质（比如兴趣/困惑），我们可以一起讨论：  \n✨「您想成为怎样的人？」  \n✨「什么让您感受到\'这就是真正的我\'？」  \n\n需要的话，我可以先做个自我介绍模板供您参考 ：)', NULL, 'deepseek-r1-250528', 'query', 'pending', NULL, '2025-08-26 11:08:47', '2025-08-26 19:08:47'),
(10, 1, '我是谁', 'w6', NULL, 'deepseek-r1-250528', 'query', 'pending', NULL, '2025-08-26 11:10:44', '2025-08-26 19:10:44'),
(11, 1, '我是谁？', 'w6', NULL, 'deepseek-r1-250528', 'query', 'pending', NULL, '2025-08-26 11:13:03', '2025-08-26 19:13:03'),
(12, 1, '我是谁？', 'w6', NULL, 'deepseek-r1-250528', 'query', 'pending', NULL, '2025-08-26 11:13:17', '2025-08-26 19:13:17');

--
-- 转储表的索引
--

--
-- 表的索引 `ai_chat_history`
--
ALTER TABLE `ai_chat_history`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_user_id` (`user_id`),
  ADD KEY `idx_created_at` (`create_time`),
  ADD KEY `idx_status` (`status`);

--
-- 在导出的表使用AUTO_INCREMENT
--

--
-- 使用表AUTO_INCREMENT `ai_chat_history`
--
ALTER TABLE `ai_chat_history`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=13;

--
-- 限制导出的表
--

--
-- 限制表 `ai_chat_history`
--
ALTER TABLE `ai_chat_history`
  ADD CONSTRAINT `ai_chat_history_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;

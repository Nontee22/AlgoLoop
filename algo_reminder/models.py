"""常量定义与配色主题 - Apple 极简风"""

# 艾宾浩斯复习间隔（天）
INTERVALS = [1, 2, 3, 7, 21]

# 复习阶段标签
STAGE_LABELS = ["新题", "第1天", "第2天", "第3天", "第7天", "第21天", "已掌握"]

# 难度配色（柔和）
DIFF_COLORS = {"容易": "#34c759", "中等": "#ff9500", "困难": "#ff3b30"}
DIFF_BG = {"容易": "#f0faf3", "中等": "#fff8f0", "困难": "#fff5f5"}

# Apple 风格配色主题
C = {
    "bg": "#ffffff",             # 纯白主背景
    "bg_secondary": "#f5f5f7",   # 浅灰次背景
    "card": "#ffffff",           # 卡片白色
    "text": "#1d1d1f",           # 近黑色主文字
    "text_secondary": "#86868b", # 灰色辅助文字
    "primary": "#007aff",        # Apple 蓝
    "success": "#34c759",        # Apple 绿
    "danger": "#ff3b30",         # Apple 红
    "warning": "#ff9500",        # Apple 橙
    "purple": "#af52de",         # Apple 紫
    "border": "#d2d2d7",         # 极淡边框
    "divider": "#e5e5ea",        # 分割线
    "tab_active": "#007aff",     # Tab 激活色
    "tab_inactive": "#86868b",   # Tab 非激活色
}

# 字体定义
FONT = {
    "title": ("Microsoft YaHei", 28, "bold"),
    "h1": ("Microsoft YaHei", 22, "bold"),
    "h2": ("Microsoft YaHei", 16, "bold"),
    "h3": ("Microsoft YaHei", 14, "bold"),
    "body": ("Microsoft YaHei", 13),
    "body_bold": ("Microsoft YaHei", 13, "bold"),
    "small": ("Microsoft YaHei", 11),
    "small_bold": ("Microsoft YaHei", 11, "bold"),
    "tiny": ("Microsoft YaHei", 9),
}

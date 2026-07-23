"""常量定义与配色主题 - Premium utilitarian minimalism"""

# 艾宾浩斯复习间隔（天）
INTERVALS = [1, 2, 3, 7, 21]

# 复习阶段标签
STAGE_LABELS = ["新题", "第1天", "第2天", "第3天", "第7天", "第21天", "已掌握"]

# 温和克制的产品界面色板
C = {
    "bg": "#fbfbfa",             # 暖白主背景
    "bg_secondary": "#f6f5f2",   # 浅暖灰分区
    "card": "#ffffff",           # 卡片白色
    "text": "#242321",           # 炭黑主文字
    "text_secondary": "#77746f", # 柔和辅助文字
    "primary": "#1f6c9f",        # 单一蓝色强调
    "primary_hover": "#19577f",
    "success": "#346538",        # 低饱和绿
    "danger": "#9f2f2d",         # 低饱和红
    "warning": "#956400",        # 低饱和黄
    "purple": "#5f5480",         # 低饱和紫
    "primary_bg": "#e1f3fe",
    "success_bg": "#edf3ec",
    "danger_bg": "#fdebec",
    "warning_bg": "#fbf3db",
    "muted_bg": "#f0efeb",
    "border": "#deddd8",
    "divider": "#eae9e4",
    "selected": "#eaf4fb",
    "tab_active": "#242321",
    "tab_inactive": "#77746f",
}

# 字体定义
FONT = {
    "title": ("Microsoft YaHei UI", 28, "bold"),
    "h1": ("Microsoft YaHei UI", 22, "bold"),
    "h2": ("Microsoft YaHei UI", 16, "bold"),
    "h3": ("Microsoft YaHei UI", 14, "bold"),
    "body": ("Microsoft YaHei UI", 13),
    "body_bold": ("Microsoft YaHei UI", 13, "bold"),
    "small": ("Microsoft YaHei UI", 11),
    "small_bold": ("Microsoft YaHei UI", 11, "bold"),
    "tiny": ("Microsoft YaHei UI", 9),
    "mono": ("Consolas", 10),
}

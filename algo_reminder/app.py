"""主应用框架：顶部 Tab 导航 + 内容区"""

import tkinter as tk

from .models import C, FONT
from .data import defer_unfinished_logged_tasks, load_problems, load_progress, load_settings
from .views.dashboard import DashboardView
from .views.study import StudyView
from .views.problems import ProblemsView
from .views.settings import SettingsView


class AlgoReminderApp:
    def __init__(self, root):
        self.root = root
        self.root.title("Algo Review")
        self.root.geometry("1000x700")
        self.root.minsize(800, 600)
        self.root.configure(bg=C["bg"])

        # 加载数据
        self.problems = load_problems()
        self.progress = load_progress()
        self.settings = load_settings()
        defer_unfinished_logged_tasks(self.progress)
        self.problem_map = {p["id"]: p for p in self.problems}

        # 状态
        self.today_tasks = []
        self.current_task_index = 0
        self.current_page = "dashboard"

        # 初始化视图
        self.dashboard_view = DashboardView(self)
        self.study_view = StudyView(self)
        self.problems_view = ProblemsView(self)
        self.settings_view = SettingsView(self)

        self._build_layout()
        self._navigate("dashboard")

    def _build_layout(self):
        """顶部导航条 + 内容区"""
        # 顶部导航条
        self.navbar = tk.Frame(self.root, bg=C["bg"], height=56)
        self.navbar.pack(fill="x")
        self.navbar.pack_propagate(False)

        # Logo（左侧）
        logo = tk.Label(self.navbar, text="Algo", font=("Microsoft YaHei", 18, "bold"),
                        fg=C["primary"], bg=C["bg"])
        logo.pack(side="left", padx=(32, 0), pady=12)

        # Tab 导航（居中）
        tab_container = tk.Frame(self.navbar, bg=C["bg"])
        tab_container.place(relx=0.5, rely=0.5, anchor="center")

        self.nav_tabs = {}
        self.nav_underlines = {}
        nav_items = [
            ("dashboard", "概览"),
            ("study", "刷题"),
            ("problems", "题库"),
            ("settings", "设置"),
        ]

        for key, label in nav_items:
            tab_frame = tk.Frame(tab_container, bg=C["bg"])
            tab_frame.pack(side="left", padx=20)

            tab_label = tk.Label(tab_frame, text=label, font=FONT["body"],
                                 fg=C["tab_inactive"], bg=C["bg"],
                                 cursor="hand2", pady=8)
            tab_label.pack()

            # 底部指示线
            underline = tk.Frame(tab_frame, bg=C["bg"], height=2)
            underline.pack(fill="x")

            tab_label.bind("<Enter>", lambda e, l=tab_label, k=key:
                           l.configure(fg=C["primary"]) if k != self.current_page else None)
            tab_label.bind("<Leave>", lambda e, l=tab_label, k=key:
                           l.configure(fg=C["tab_active"] if k == self.current_page else C["tab_inactive"]))
            tab_label.bind("<Button-1>", lambda e, k=key: self._navigate(k))

            self.nav_tabs[key] = tab_label
            self.nav_underlines[key] = underline

        # 分割线
        divider = tk.Frame(self.root, bg=C["divider"], height=1)
        divider.pack(fill="x")

        # 主内容区
        self.main_frame = tk.Frame(self.root, bg=C["bg"])
        self.main_frame.pack(fill="both", expand=True)

    def _navigate(self, page):
        """导航切换"""
        self.current_page = page
        # 更新 Tab 状态
        for k, tab in self.nav_tabs.items():
            active = k == page
            tab.configure(fg=C["tab_active"] if active else C["tab_inactive"],
                          font=FONT["body_bold"] if active else FONT["body"])
            self.nav_underlines[k].configure(
                bg=C["primary"] if active else C["bg"])

        pages = {
            "dashboard": self.show_dashboard,
            "study": self.start_study,
            "problems": self.show_all_problems,
            "settings": self.show_settings,
        }
        pages[page]()

    def _clear_main(self):
        """清空主内容区，解除全局绑定"""
        self.root.unbind_all("<MouseWheel>")
        # 清除刷题模式键盘快捷键（防止页面切换后残留）
        for key in ("<Key-a>", "<Key-d>", "<Key-s>", "<space>"):
            self.root.unbind(key)
        for w in self.main_frame.winfo_children():
            w.destroy()

    # ===== 页面代理 =====

    def show_dashboard(self):
        self.dashboard_view.show()

    def start_study(self):
        self.study_view.start()

    def show_all_problems(self):
        self.problems_view.show()

    def show_settings(self):
        self.settings_view.show()

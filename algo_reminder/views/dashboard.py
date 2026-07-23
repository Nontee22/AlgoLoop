"""仪表盘视图 - Apple 极简风"""

import tkinter as tk
from tkinter import ttk, messagebox

from ..models import C, FONT
from ..widgets import RoundedButton, draw_rounded_rect
from ..data import (
    get_today_str, get_today_display_tasks,
    load_daily_log, save_daily_log, add_bonus_tasks, get_new_candidates,
)


class DashboardView:
    def __init__(self, app):
        self.app = app

    def show(self):
        self.app._clear_main()
        today = get_today_str()

        all_tasks, done_tasks, pending_tasks = get_today_display_tasks(
            self.app.problems, self.app.progress, self.app.settings)
        self.app.today_tasks = pending_tasks

        # 持久化
        log = load_daily_log()
        for pid in all_tasks:
            if pid not in log["tasks"]:
                log["tasks"].append(pid)
        save_daily_log(log)

        total = len(self.app.problems)
        mastered = sum(1 for v in self.app.progress.values()
                       if v.get("next_review") == "mastered")
        studying = len(self.app.progress) - mastered

        # 滚动区域
        scroll_frame = tk.Frame(self.app.main_frame, bg=C["bg"])
        scroll_frame.pack(fill="both", expand=True)
        canvas = tk.Canvas(scroll_frame, bg=C["bg"], highlightthickness=0)
        scrollbar = ttk.Scrollbar(scroll_frame, orient="vertical", command=canvas.yview)
        inner = tk.Frame(canvas, bg=C["bg"])
        inner.bind("<Configure>", lambda e: canvas.configure(scrollregion=canvas.bbox("all")))
        canvas_window = canvas.create_window((0, 0), window=inner, anchor="nw")

        # 让 inner 宽度跟随 canvas
        def _on_canvas_configure(e):
            canvas.itemconfig(canvas_window, width=e.width)
        canvas.bind("<Configure>", _on_canvas_configure)
        canvas.configure(yscrollcommand=scrollbar.set)

        def _on_mousewheel(e):
            if canvas.winfo_exists():
                canvas.yview_scroll(int(-1 * (e.delta / 120)), "units")
        canvas.bind_all("<MouseWheel>", _on_mousewheel)

        # ===== 顶部区域 =====
        header = tk.Frame(inner, bg=C["bg"])
        header.pack(fill="x", padx=48, pady=(40, 0))

        tk.Label(header, text="今日学习", font=FONT["title"],
                 fg=C["text"], bg=C["bg"]).pack(side="left")
        tk.Label(header, text=today, font=FONT["small"],
                 fg=C["text_secondary"], bg=C["bg"]).pack(side="left", padx=(12, 0), pady=(12, 0))

        # ===== 统计卡片 =====
        cards_area = tk.Frame(inner, bg=C["bg"])
        cards_area.pack(fill="x", padx=48, pady=(32, 0))

        card_data = [
            ("今日任务", str(len(all_tasks)), C["primary"]),
            ("已完成", f"{len(done_tasks)}/{len(all_tasks)}", C["success"]),
            ("待完成", str(len(pending_tasks)), C["warning"]),
            ("已掌握", str(mastered), C["purple"]),
            ("学习中", str(studying), C["text_secondary"]),
        ]

        for i, (label, value, color) in enumerate(card_data):
            card = tk.Frame(cards_area, bg=C["card"], padx=22, pady=18,
                            highlightthickness=1, highlightbackground=C["divider"])
            card.grid(row=0, column=i, padx=6, sticky="nsew")
            cards_area.columnconfigure(i, weight=1)

            tk.Label(card, text=value, font=("Microsoft YaHei UI", 24, "bold"),
                     fg=color, bg=C["card"]).pack(anchor="w")
            tk.Label(card, text=label, font=FONT["small"],
                     fg=C["text_secondary"], bg=C["card"]).pack(anchor="w", pady=(4, 0))

        # ===== 总进度 =====
        progress_area = tk.Frame(inner, bg=C["bg"])
        progress_area.pack(fill="x", padx=48, pady=(32, 0))

        pct = int(mastered / total * 100) if total > 0 else 0
        pct_row = tk.Frame(progress_area, bg=C["bg"])
        pct_row.pack(fill="x")
        tk.Label(pct_row, text="掌握进度", font=FONT["h3"],
                 fg=C["text"], bg=C["bg"]).pack(side="left")
        tk.Label(pct_row, text=f"{mastered}/{total} ({pct}%)", font=FONT["small"],
                 fg=C["text_secondary"], bg=C["bg"]).pack(side="right")

        # 细进度条
        pb = tk.Canvas(progress_area, height=6, bg=C["bg"], highlightthickness=0)
        pb.pack(fill="x", pady=(10, 0))

        def _draw_progress(event=None):
            pb.delete("all")
            w = pb.winfo_width()
            if w < 10:
                return
            draw_rounded_rect(pb, 0, 0, w, 6, 3, C["divider"])
            if pct > 0:
                fill_w = max(int(w * pct / 100), 6)
                draw_rounded_rect(pb, 0, 0, fill_w, 6, 3, C["success"])

        pb.bind("<Configure>", _draw_progress)

        # ===== 任务列表 =====
        if all_tasks:
            list_header = tk.Frame(inner, bg=C["bg"])
            list_header.pack(fill="x", padx=48, pady=(32, 16))
            tk.Label(list_header, text="今日任务", font=FONT["h2"],
                     fg=C["text"], bg=C["bg"]).pack(side="left")
            tk.Label(list_header, text=f"{len(done_tasks)}/{len(all_tasks)} 完成",
                     font=FONT["small"], fg=C["text_secondary"],
                     bg=C["bg"]).pack(side="right")

            list_frame = tk.Frame(inner, bg=C["bg"])
            list_frame.pack(fill="x", padx=48)

            for idx, pid in enumerate(all_tasks):
                p = self.app.problem_map.get(pid)
                if not p:
                    continue
                is_done = pid in done_tasks

                # 每行任务
                row = tk.Frame(list_frame, bg=C["bg"], pady=8)
                row.pack(fill="x")

                # 左侧状态圆点
                dot_canvas = tk.Canvas(row, width=20, height=20,
                                       bg=C["bg"], highlightthickness=0)
                dot_canvas.pack(side="left", padx=(0, 12))
                if is_done:
                    dot_canvas.create_oval(3, 3, 17, 17, fill=C["success"], outline="")
                    dot_canvas.create_text(10, 10, text="✓", fill="white",
                                           font=("Microsoft YaHei", 8, "bold"))
                else:
                    dot_canvas.create_oval(3, 3, 17, 17, fill="", outline=C["border"], width=2)

                # 题目信息
                info = tk.Frame(row, bg=C["bg"])
                info.pack(side="left", fill="x", expand=True)

                name_color = C["text_secondary"] if is_done else C["text"]
                tk.Label(info, text=p["name"], font=FONT["body"],
                         fg=name_color, bg=C["bg"]).pack(side="left")

                # 右侧标签
                tag_frame = tk.Frame(row, bg=C["bg"])
                tag_frame.pack(side="right")

                if not is_done:
                    is_new = str(pid) not in self.app.progress
                    tag_text = "新" if is_new else "复习"
                    tag_color = C["success"] if is_new else C["primary"]
                    tag_bg = C["success_bg"] if is_new else C["primary_bg"]
                    tk.Label(tag_frame, text=tag_text, font=FONT["tiny"],
                             fg=tag_color, bg=tag_bg,
                             padx=8, pady=2).pack(side="left")

                # 分割线
                if idx < len(all_tasks) - 1:
                    tk.Frame(list_frame, bg=C["divider"], height=1).pack(fill="x")

        # ===== 底部操作 =====
        action_area = tk.Frame(inner, bg=C["bg"])
        action_area.pack(fill="x", padx=48, pady=(32, 40))

        if pending_tasks:
            RoundedButton(action_area, text="开始刷题",
                          command=self.app.start_study,
                          width=140, height=44, bg_color=C["primary"],
                          font=FONT["body_bold"]).pack(anchor="w")
        elif all_tasks:
            tk.Label(action_area, text="今日任务已全部完成",
                     font=FONT["h3"], fg=C["success"],
                     bg=C["bg"]).pack(anchor="w")

            remaining = get_new_candidates(self.app.problems, self.app.progress)
            if remaining:
                n = self.app.settings.get("daily_new", 2)
                btn_frame = tk.Frame(action_area, bg=C["bg"])
                btn_frame.pack(anchor="w", pady=(12, 0))
                RoundedButton(btn_frame, text=f"继续刷题 +{n}",
                              command=self._continue_study,
                              width=150, height=44, bg_color=C["primary"],
                              font=FONT["body_bold"]).pack(side="left")

        canvas.pack(side="left", fill="both", expand=True)
        scrollbar.pack(side="right", fill="y")

    def _continue_study(self):
        all_tasks, _, _ = get_today_display_tasks(
            self.app.problems, self.app.progress, self.app.settings)
        added = add_bonus_tasks(
            self.app.problems, self.app.progress, self.app.settings, all_tasks)
        if added:
            self.app.start_study()
        else:
            messagebox.showinfo("提示", "没有更多可加的题目了")

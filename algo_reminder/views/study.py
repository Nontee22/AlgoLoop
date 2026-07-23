"""刷题模式视图 - Apple 极简风"""

import tkinter as tk
import webbrowser
from tkinter import messagebox

from ..models import C, FONT, STAGE_LABELS
from ..widgets import RoundedButton, draw_rounded_rect
from ..data import (
    get_today_str, get_today_display_tasks, mark_problem,
    add_bonus_tasks, get_new_candidates,
)


class StudyView:
    def __init__(self, app):
        self.app = app

    def start(self):
        _, _, pending = get_today_display_tasks(
            self.app.problems, self.app.progress, self.app.settings)
        self.app.today_tasks = pending
        if not self.app.today_tasks:
            messagebox.showinfo("提示", "今日任务已全部完成")
            self.app.show_dashboard()
            return
        self.app.current_task_index = 0
        self._show_card()

    def _show_card(self):
        self.app._clear_main()
        if self.app.current_task_index >= len(self.app.today_tasks):
            self._show_finish_screen()
            return

        pid = self.app.today_tasks[self.app.current_task_index]
        p = self.app.problem_map.get(pid)
        if not p:
            self.app.current_task_index += 1
            self._show_card()
            return

        is_new = str(pid) not in self.app.progress
        total = len(self.app.today_tasks)
        cur = self.app.current_task_index + 1

        # ===== 顶部进度 =====
        top = tk.Frame(self.app.main_frame, bg=C["bg"])
        top.pack(fill="x", padx=48, pady=(32, 0))

        progress_info = tk.Frame(top, bg=C["bg"])
        progress_info.pack(fill="x")
        tk.Label(progress_info, text=f"{cur} / {total}",
                 font=FONT["h3"], fg=C["text"], bg=C["bg"]).pack(side="left")
        tk.Label(progress_info, text=f"剩余 {total - cur}",
                 font=FONT["small"], fg=C["text_secondary"],
                 bg=C["bg"]).pack(side="right")

        # 细进度条
        pb = tk.Canvas(top, height=4, bg=C["bg"], highlightthickness=0)
        pb.pack(fill="x", pady=(10, 0))

        def _draw_pb(event=None):
            pb.delete("all")
            w = pb.winfo_width()
            if w < 10:
                return
            draw_rounded_rect(pb, 0, 0, w, 4, 2, C["divider"])
            fill_w = max(int(w * cur / total), 4)
            draw_rounded_rect(pb, 0, 0, fill_w, 4, 2, C["primary"])

        pb.bind("<Configure>", _draw_pb)

        # ===== 题目卡片 =====
        card_area = tk.Frame(self.app.main_frame, bg=C["bg"])
        card_area.pack(fill="both", expand=True, padx=48, pady=(32, 16))

        card = tk.Frame(card_area, bg=C["card"], padx=48, pady=40,
                        highlightthickness=1, highlightbackground=C["divider"])
        card.pack(fill="both", expand=True)

        # 标签行
        tag_row = tk.Frame(card, bg=C["card"])
        tag_row.pack(anchor="w")

        tag_text = "新题" if is_new else "复习"
        tag_bg = C["success_bg"] if is_new else C["primary_bg"]
        tag_fg = C["success"] if is_new else C["primary"]
        tk.Label(tag_row, text=f" {tag_text} ", font=FONT["tiny"],
                 fg=tag_fg, bg=tag_bg, padx=8, pady=2).pack(side="left")

        # 题目名
        title_label = tk.Label(card, text=p["name"], font=("Microsoft YaHei UI", 26, "bold"),
                               fg=C["text"], bg=C["card"],
                               wraplength=600, justify="left")
        title_label.pack(anchor="w", pady=(24, 8))

        def _resize_title(event=None):
            title_label.configure(wraplength=max(360, card.winfo_width() - 96))
        card.bind("<Configure>", _resize_title)

        # 跳转链接
        url = p.get("url", "")
        if url:
            link = tk.Label(card, text="打开题目", font=FONT["small_bold"],
                            fg=C["primary"], bg=C["card"], cursor="hand2")
            link.pack(anchor="w", pady=(0, 16))
            link.bind("<Button-1>", lambda e=None, u=url: webbrowser.open(u))
            link.bind("<Enter>", lambda e=None, l=link: l.configure(fg=C["primary_hover"]))
            link.bind("<Leave>", lambda e=None, l=link: l.configure(fg=C["primary"]))

        # 元信息
        meta_frame = tk.Frame(card, bg=C["card"])
        meta_frame.pack(anchor="w")

        first_study = self.app.progress.get(str(pid), {}).get("first_study", "")
        if first_study:
            tk.Label(meta_frame, text=f"首次学习 {first_study}",
                     font=FONT["small"], fg=C["text_secondary"],
                     bg=C["card"]).pack(side="left")
        if not is_new:
            info = self.app.progress[str(pid)]
            review_count = info.get("review_count", 0)
            tk.Label(meta_frame, text=f"已复习 {review_count} 次",
                     font=FONT["small"], fg=C["text_secondary"],
                     bg=C["card"]).pack(side="left", padx=(16, 0))

        # 复习阶段进度
        stage_area = tk.Frame(card, bg=C["card"])
        stage_area.pack(anchor="w", pady=(24, 0))
        tk.Label(stage_area, text="复习阶段", font=FONT["small_bold"],
                 fg=C["text"], bg=C["card"]).pack(anchor="w", pady=(0, 10))

        stage_row = tk.Frame(stage_area, bg=C["card"])
        stage_row.pack(anchor="w")

        cur_stage = 0 if is_new else min(self.app.progress[str(pid)]["stage"], len(STAGE_LABELS) - 1)
        for i, label in enumerate(STAGE_LABELS[:-1]):
            done = i <= cur_stage
            fg = C["primary"] if done else C["text_secondary"]
            bg = C["primary_bg"] if done else C["muted_bg"]
            tk.Label(stage_row, text=f" {label} ", font=FONT["tiny"],
                     fg=fg, bg=bg, padx=6, pady=3).pack(side="left", padx=2)

        # ===== 操作按钮 =====
        btn_area = tk.Frame(self.app.main_frame, bg=C["bg"])
        btn_area.pack(fill="x", padx=48, pady=(0, 16))

        btn_row = tk.Frame(btn_area, bg=C["bg"])
        btn_row.pack(anchor="center")

        RoundedButton(btn_row, text="不会", command=lambda e=None: self._on_answer(pid, False),
                      width=170, height=48, bg_color=C["danger"],
                      font=FONT["h3"]).pack(side="left", padx=(0, 12))
        RoundedButton(btn_row, text="会了", command=lambda e=None: self._on_answer(pid, True),
                      width=170, height=48, bg_color=C["success"],
                      font=FONT["h3"]).pack(side="left", padx=(0, 12))
        RoundedButton(btn_row, text="跳过", command=lambda e=None: self._on_skip(),
                      width=110, height=48, bg_color=C["text_secondary"],
                      font=FONT["body"], style="outlined").pack(side="left")

        # 快捷键提示
        tk.Label(self.app.main_frame, text="A 不会    D / 空格 会了    S 跳过",
                 font=FONT["tiny"], fg=C["text_secondary"],
                 bg=C["bg"]).pack(pady=(0, 16))

        # 绑定键盘
        self.app.root.bind("<Key-a>", lambda e=None: self._on_answer(pid, False))
        self.app.root.bind("<Key-d>", lambda e=None: self._on_answer(pid, True))
        self.app.root.bind("<Key-s>", lambda e=None: self._on_skip())
        self.app.root.bind("<space>", lambda e=None: self._on_answer(pid, True))

    def _unbind_keys(self):
        for k in ["<Key-a>", "<Key-d>", "<Key-s>", "<space>"]:
            self.app.root.unbind(k)

    def _on_answer(self, pid, mastered):
        self._unbind_keys()
        mark_problem(pid, mastered, self.app.progress)
        self.app.current_task_index += 1
        self._show_card()

    def _on_skip(self):
        self._unbind_keys()
        self.app.current_task_index += 1
        self._show_card()

    def _show_finish_screen(self):
        self._unbind_keys()
        self.app._clear_main()

        today = get_today_str()
        f = tk.Frame(self.app.main_frame, bg=C["bg"])
        f.pack(fill="both", expand=True)

        # 居中内容
        center = tk.Frame(f, bg=C["bg"])
        center.place(relx=0.5, rely=0.45, anchor="center")

        # 统计
        all_tasks, done_tasks, pending_tasks = get_today_display_tasks(
            self.app.problems, self.app.progress, self.app.settings)

        if pending_tasks:
            title = "本轮结束"
            subtitle = f"已跳过 {len(pending_tasks)} 题，仍在今日任务中"
            title_color = C["warning"]
        else:
            title = "完成"
            subtitle = "今日任务全部完成"
            title_color = C["success"]

        tk.Label(center, text=title, font=("Microsoft YaHei UI", 40, "bold"),
                 fg=title_color, bg=C["bg"]).pack()
        tk.Label(center, text=subtitle,
                 font=FONT["h2"], fg=C["text_secondary"],
                 bg=C["bg"]).pack(pady=(8, 32))

        today_mastered = 0
        today_total = 0
        for pid in done_tasks:
            pid_str = str(pid)
            if pid_str in self.app.progress:
                info = self.app.progress[pid_str]
                if info.get("last_review") == today:
                    today_total += 1
                    if info.get("stage", 0) > 0:
                        today_mastered += 1

        accuracy = int(today_mastered / today_total * 100) if today_total > 0 else 0

        stats = tk.Frame(center, bg=C["bg"])
        stats.pack(pady=(0, 32))

        for label, value, color in [
            ("完成", str(len(done_tasks)), C["primary"]),
            ("掌握率", f"{accuracy}%", C["success"]),
        ]:
            col = tk.Frame(stats, bg=C["bg"], padx=24)
            col.pack(side="left")
            tk.Label(col, text=value, font=("Microsoft YaHei UI", 28, "bold"),
                     fg=color, bg=C["bg"]).pack()
            tk.Label(col, text=label, font=FONT["small"],
                     fg=C["text_secondary"], bg=C["bg"]).pack()

        # 按钮
        btn_area = tk.Frame(center, bg=C["bg"])
        btn_area.pack()

        remaining = get_new_candidates(self.app.problems, self.app.progress)
        if remaining:
            n = self.app.settings.get("daily_new", 2)
            RoundedButton(btn_area, text=f"继续 +{n}",
                          command=self._continue_study,
                          width=140, height=44, bg_color=C["primary"],
                          font=FONT["body_bold"]).pack(side="left", padx=(0, 12))

        RoundedButton(btn_area, text="返回概览",
                      command=lambda e=None: self.app._navigate("dashboard"),
                      width=140, height=44, bg_color=C["text_secondary"],
                      font=FONT["body_bold"], style="outlined").pack(side="left")

    def _continue_study(self):
        all_tasks, _, _ = get_today_display_tasks(
            self.app.problems, self.app.progress, self.app.settings)
        added = add_bonus_tasks(
            self.app.problems, self.app.progress, self.app.settings, all_tasks)
        if added:
            self.app.today_tasks = added
            self.app.current_task_index = 0
            self._show_card()
        else:
            messagebox.showinfo("提示", "没有更多可加的题目了")
            self.app._navigate("dashboard")

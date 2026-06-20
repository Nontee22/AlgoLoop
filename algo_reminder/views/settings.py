"""设置视图 - Apple 极简风"""

import tkinter as tk
from tkinter import ttk, messagebox

from ..models import C, FONT, INTERVALS
from ..widgets import RoundedButton
from ..data import save_settings, save_progress, save_daily_log


class SettingsView:
    def __init__(self, app):
        self.app = app

    def show(self):
        self.app._clear_main()

        # 滚动容器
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

        # 标题
        tk.Label(inner, text="设置", font=FONT["title"],
                 fg=C["text"], bg=C["bg"]).pack(padx=48, pady=(32, 32), anchor="w")

        # ===== 每日新题 =====
        card1 = tk.Frame(inner, bg=C["bg_secondary"], padx=32, pady=24,
                         highlightthickness=1, highlightbackground=C["divider"])
        card1.pack(fill="x", padx=48, pady=(0, 16))

        tk.Label(card1, text="每日新题数量", font=FONT["h2"],
                 fg=C["text"], bg=C["bg_secondary"]).pack(anchor="w")
        tk.Label(card1, text="每天分配几道新题（复习题不受此限制，完成后追加也使用此数量）",
                 font=FONT["small"], fg=C["text_secondary"],
                 bg=C["bg_secondary"]).pack(anchor="w", pady=(6, 16))

        daily_var = tk.IntVar(value=self.app.settings.get("daily_new", 2))
        opts = tk.Frame(card1, bg=C["bg_secondary"])
        opts.pack(anchor="w")

        for n in [1, 2, 3, 4, 5]:
            rb = tk.Radiobutton(opts, text=f" {n} ", variable=daily_var, value=n,
                                font=FONT["body"], bg=C["bg_secondary"],
                                fg=C["text"], selectcolor=C["bg_secondary"],
                                activebackground=C["bg_secondary"],
                                activeforeground=C["primary"],
                                indicatoron=0, padx=16, pady=6,
                                relief="flat", highlightthickness=1,
                                highlightbackground=C["divider"])
            rb.pack(side="left", padx=4)

        def save_daily():
            self.app.settings["daily_new"] = daily_var.get()
            save_settings(self.app.settings)
            messagebox.showinfo("保存成功", f"每天新学 {daily_var.get()} 题")

        btn_frame1 = tk.Frame(card1, bg=C["bg_secondary"])
        btn_frame1.pack(anchor="w", pady=(16, 0))
        RoundedButton(btn_frame1, text="保存", command=save_daily,
                      width=100, height=36, bg_color=C["primary"],
                      font=FONT["small_bold"]).pack()

        # ===== 复习规则 =====
        card2 = tk.Frame(inner, bg=C["bg_secondary"], padx=32, pady=24,
                         highlightthickness=1, highlightbackground=C["divider"])
        card2.pack(fill="x", padx=48, pady=(0, 16))

        tk.Label(card2, text="复习规则", font=FONT["h2"],
                 fg=C["text"], bg=C["bg_secondary"]).pack(anchor="w")
        tk.Label(card2, text="基于艾宾浩斯遗忘曲线的间隔复习",
                 font=FONT["small"], fg=C["text_secondary"],
                 bg=C["bg_secondary"]).pack(anchor="w", pady=(6, 16))

        # 阶段流
        flow = tk.Frame(card2, bg=C["bg_secondary"])
        flow.pack(anchor="w")
        for i, days in enumerate(INTERVALS):
            tk.Label(flow, text=f" 第{days}天 ", font=FONT["small_bold"],
                     fg="white", bg=C["primary"], padx=8, pady=4).pack(side="left", padx=2)
            if i < len(INTERVALS) - 1:
                tk.Label(flow, text="→", fg=C["text_secondary"],
                         bg=C["bg_secondary"], font=FONT["body"]).pack(side="left", padx=4)
        tk.Label(flow, text=" → 掌握", font=FONT["small_bold"],
                 fg=C["success"], bg=C["bg_secondary"]).pack(side="left", padx=(4, 0))

        rules_text = "· 会了 → 进入下一阶段\n· 不会 → 重置，明天重新复习\n· 通过全部 5 轮 → 标记已掌握"
        tk.Label(card2, text=rules_text, font=FONT["body"],
                 fg=C["text_secondary"], bg=C["bg_secondary"],
                 justify="left").pack(anchor="w", pady=(16, 0))

        # ===== 重置 =====
        card3 = tk.Frame(inner, bg=C["bg_secondary"], padx=32, pady=24,
                         highlightthickness=1, highlightbackground=C["danger"])
        card3.pack(fill="x", padx=48, pady=(16, 40))

        tk.Label(card3, text="重置进度", font=FONT["h2"],
                 fg=C["danger"], bg=C["bg_secondary"]).pack(anchor="w")
        tk.Label(card3, text="清除所有学习记录，此操作不可撤销",
                 font=FONT["small"], fg=C["text_secondary"],
                 bg=C["bg_secondary"]).pack(anchor="w", pady=(6, 16))

        def reset_all():
            if messagebox.askyesno("确认", "确定重置所有进度？此操作不可撤销。"):
                self.app.progress.clear()
                save_progress(self.app.progress)
                # 清空日志，让 dashboard 重新按 daily_new 分配新题
                from ..data import get_today_str
                new_log = {"date": get_today_str(), "tasks": [], "bonus": 0}
                save_daily_log(new_log)
                messagebox.showinfo("完成", "进度已重置，将从头开始学习")
                self.app._navigate("dashboard")

        RoundedButton(card3, text="重置", command=reset_all,
                      width=100, height=36, bg_color=C["danger"],
                      font=FONT["small_bold"]).pack(anchor="w")

        canvas.pack(side="left", fill="both", expand=True)
        scrollbar.pack(side="right", fill="y")

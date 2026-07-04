"""题目列表视图 - Apple 极简风"""

import tkinter as tk
import webbrowser
from tkinter import ttk, messagebox

from ..models import C, FONT, INTERVALS, STAGE_LABELS
from ..data import get_today_str, set_review_stage


class ProblemsView:
    def __init__(self, app):
        self.app = app

    def show(self):
        self.app._clear_main()

        today = get_today_str()

        # 顶部标题
        header = tk.Frame(self.app.main_frame, bg=C["bg"])
        header.pack(fill="x", padx=48, pady=(30, 0))
        title_row = tk.Frame(header, bg=C["bg"])
        title_row.pack(fill="x")
        tk.Label(title_row, text="题库", font=FONT["title"],
                 fg=C["text"], bg=C["bg"]).pack(side="left")
        tk.Label(title_row, text=f"共 {len(self.app.problems)} 题",
                 font=FONT["small"], fg=C["text_secondary"],
                 bg=C["bg"]).pack(side="left", padx=(12, 0), pady=(12, 0))
        selected_info = tk.Label(header, text="选择题目后可调整阶段或打开链接",
                                 font=FONT["small"], fg=C["text_secondary"],
                                 bg=C["bg"])
        selected_info.pack(anchor="w", pady=(4, 0))

        # 工具栏
        filter_area = tk.Frame(self.app.main_frame, bg=C["bg_secondary"],
                               padx=14, pady=10,
                               highlightthickness=1, highlightbackground=C["divider"])
        filter_area.pack(fill="x", padx=48, pady=(18, 14))

        # 状态筛选
        status_filter = tk.StringVar(value="全部")
        status_frame = tk.Frame(filter_area, bg=C["bg_secondary"])
        status_frame.pack(side="left")
        for s in ["全部", "未开始", "学习中", "已掌握"]:
            rb = tk.Radiobutton(status_frame, text=s, variable=status_filter, value=s,
                                font=FONT["small_bold"], bg=C["bg_secondary"],
                                fg=C["text_secondary"], selectcolor="#e8f0fe",
                                activebackground=C["bg_secondary"],
                                activeforeground=C["primary"],
                                indicatoron=0, padx=12, pady=5, relief="flat",
                                highlightthickness=0)
            rb.pack(side="left", padx=2)

        # 阶段调整
        stage_options = [(f"第{days}天", i + 1) for i, days in enumerate(INTERVALS)]
        stage_by_label = dict(stage_options)
        stage_var = tk.StringVar(value=stage_options[0][0])

        stage_area = tk.Frame(filter_area, bg=C["bg_secondary"])
        stage_area.pack(side="right")
        tk.Label(stage_area, text="阶段", font=FONT["small"],
                 fg=C["text_secondary"], bg=C["bg_secondary"]).pack(side="left", padx=(0, 8))
        stage_combo = ttk.Combobox(stage_area, textvariable=stage_var,
                                   values=[label for label, _ in stage_options],
                                   width=8, state="readonly", font=FONT["small"])
        stage_combo.pack(side="left", padx=(0, 8))
        apply_stage_btn = tk.Button(stage_area, text="确定",
                                    font=FONT["small_bold"],
                                    fg="white", bg=C["primary"],
                                    activeforeground="white",
                                    activebackground=C["primary"],
                                    relief="flat", padx=14, pady=4,
                                    cursor="hand2")
        apply_stage_btn.pack(side="left")

        # 表格区域
        table_area = tk.Frame(self.app.main_frame, bg=C["bg"],
                              highlightthickness=1, highlightbackground=C["divider"])
        table_area.pack(fill="both", expand=True, padx=48, pady=(0, 24))

        # 配置 Treeview 样式
        style = ttk.Style()
        style.configure("Custom.Treeview",
                        font=FONT["body"],
                        rowheight=38,
                        background=C["bg"],
                        fieldbackground=C["bg"],
                        foreground=C["text"])
        style.configure("Custom.Treeview.Heading",
                        font=FONT["small_bold"],
                        background=C["bg_secondary"],
                        foreground=C["text_secondary"])
        style.map("Custom.Treeview",
                  background=[("selected", "#e8f0fe")],
                  foreground=[("selected", C["primary"])])

        columns = ("id", "name", "stage", "next_review", "link")
        tree = ttk.Treeview(table_area, columns=columns, show="headings",
                            style="Custom.Treeview")

        headings = {
            "id": "#", "name": "题目",
            "stage": "阶段", "next_review": "下次",
            "link": "链接"
        }
        widths = {"id": 40, "name": 420,
                  "stage": 70, "next_review": 90,
                  "link": 60}
        for col in columns:
            tree.heading(col, text=headings[col])
            tree.column(col, width=widths[col], anchor="center" if col != "name" else "w")

        scrollbar = ttk.Scrollbar(table_area, orient="vertical", command=tree.yview)
        tree.configure(yscrollcommand=scrollbar.set)

        tree.tag_configure("mastered", foreground=C["success"])
        tree.tag_configure("not_started", foreground=C["text_secondary"])
        tree.tag_configure("due", foreground=C["primary"])

        def refresh(status="全部"):
            for item in tree.get_children():
                tree.delete(item)
            for p in self.app.problems:
                pid = str(p["id"])
                if pid in self.app.progress:
                    info = self.app.progress[pid]
                    stage_idx = info.get("stage", 0)
                    if info.get("next_review") == "mastered" or stage_idx >= len(STAGE_LABELS) - 1:
                        stage = "已掌握"
                        nr = "—"
                    else:
                        stage = STAGE_LABELS[stage_idx]
                        nr = info.get("next_review", "—")
                else:
                    stage = "未开始"
                    nr = "—"
                if status != "全部":
                    if status == "学习中" and stage in ("未开始", "已掌握"):
                        continue
                    elif status != "学习中" and stage != status:
                        continue
                tag = ""
                if stage == "已掌握":
                    tag = "mastered"
                elif stage == "未开始":
                    tag = "not_started"
                elif nr != "—" and nr <= today:
                    tag = "due"
                tree.insert("", "end", iid=pid,
                            values=(p["id"], p["name"], stage, nr,
                                    "打开" if p.get("url") else "—"),
                            tags=(tag,))

        refresh()

        def on_change(*args):
            refresh(status_filter.get())

        status_filter.trace_add("write", on_change)

        def get_selected_pid():
            selected = tree.selection()
            if not selected:
                return None
            values = tree.item(selected[0], "values")
            if not values:
                return None
            try:
                return int(values[0])
            except (ValueError, TypeError):
                return None

        def apply_stage():
            pid = get_selected_pid()
            if pid is None:
                messagebox.showinfo("提示", "请先选择一道题")
                return
            stage = stage_by_label[stage_var.get()]
            next_review = set_review_stage(pid, stage, self.app.progress)
            refresh(status_filter.get())
            item_id = str(pid)
            if tree.exists(item_id):
                tree.selection_set(item_id)
                tree.focus(item_id)
                tree.see(item_id)
            update_selected_info()
            messagebox.showinfo("已更新", f"下次复习：{next_review}")

        apply_stage_btn.configure(command=apply_stage)

        def on_tree_select(event):
            update_selected_info()
            pid = get_selected_pid()
            if pid is None:
                return
            info = self.app.progress.get(str(pid))
            stage_idx = info.get("stage", 0) if info else 0
            if 1 <= stage_idx <= len(INTERVALS):
                stage_var.set(STAGE_LABELS[stage_idx])

        def update_selected_info():
            pid = get_selected_pid()
            if pid is None:
                selected_info.configure(text="选择题目后可调整阶段或打开链接")
                return
            problem = self.app.problem_map.get(pid)
            if not problem:
                selected_info.configure(text="选择题目后可调整阶段或打开链接")
                return
            info = self.app.progress.get(str(pid), {})
            stage_idx = info.get("stage", 0)
            if info.get("next_review") == "mastered":
                stage_text = "已掌握"
                next_review = "—"
            elif stage_idx >= len(STAGE_LABELS) - 1:
                stage_text = "已掌握"
                next_review = "—"
            elif 0 <= stage_idx < len(STAGE_LABELS):
                stage_text = STAGE_LABELS[stage_idx]
                next_review = info.get("next_review", "—")
            else:
                stage_text = "未开始"
                next_review = "—"
            selected_info.configure(
                text=f"已选：{problem['name']}    阶段：{stage_text}    下次：{next_review}"
            )

        def open_problem_url(item):
            values = tree.item(item, "values")
            if not values:
                return
            try:
                pid = int(values[0])
            except (ValueError, TypeError):
                return
            problem = self.app.problem_map.get(pid)
            url = problem.get("url") if problem else ""
            if url:
                webbrowser.open(url)

        def on_tree_click(event):
            if tree.identify_region(event.x, event.y) != "cell":
                return
            if tree.identify_column(event.x) != "#5":
                return
            item = tree.identify_row(event.y)
            if item:
                open_problem_url(item)

        def on_tree_double_click(event):
            item = tree.identify_row(event.y)
            if item:
                open_problem_url(item)

        tree.bind("<Button-1>", on_tree_click)
        tree.bind("<Double-1>", on_tree_double_click)
        tree.bind("<<TreeviewSelect>>", on_tree_select)

        tree.column("id", width=52, minwidth=52, stretch=False)
        tree.column("name", width=440, minwidth=240, stretch=True)
        tree.column("stage", width=88, minwidth=80, stretch=False)
        tree.column("next_review", width=112, minwidth=96, stretch=False)
        tree.column("link", width=72, minwidth=64, stretch=False)

        tree.pack(side="left", fill="both", expand=True)
        scrollbar.pack(side="right", fill="y")

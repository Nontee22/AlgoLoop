"""题目列表视图 - Apple 极简风"""

import tkinter as tk
from tkinter import ttk

from ..models import C, FONT, STAGE_LABELS


class ProblemsView:
    def __init__(self, app):
        self.app = app

    def show(self):
        self.app._clear_main()

        # 顶部标题
        header = tk.Frame(self.app.main_frame, bg=C["bg"])
        header.pack(fill="x", padx=48, pady=(32, 0))
        tk.Label(header, text="题库", font=FONT["title"],
                 fg=C["text"], bg=C["bg"]).pack(anchor="w")
        tk.Label(header, text=f"共 {len(self.app.problems)} 题",
                 font=FONT["small"], fg=C["text_secondary"],
                 bg=C["bg"]).pack(anchor="w", pady=(4, 0))

        # 筛选栏
        filter_area = tk.Frame(self.app.main_frame, bg=C["bg"])
        filter_area.pack(fill="x", padx=48, pady=(20, 16))

        # 搜索框
        search_var = tk.StringVar()
        search_frame = tk.Frame(filter_area, bg=C["bg_secondary"],
                                highlightthickness=1, highlightbackground=C["divider"])
        search_frame.pack(side="left", padx=(0, 16))
        tk.Label(search_frame, text=" 搜索", font=FONT["small"],
                 fg=C["text_secondary"], bg=C["bg_secondary"]).pack(side="left", padx=(8, 0))
        entry = tk.Entry(search_frame, textvariable=search_var, width=18,
                         font=FONT["body"], bg=C["bg_secondary"],
                         relief="flat", highlightthickness=0)
        entry.pack(side="left", padx=8, pady=6)

        # 难度筛选
        diff_filter = tk.StringVar(value="全部")
        diff_frame = tk.Frame(filter_area, bg=C["bg"])
        diff_frame.pack(side="left", padx=(0, 16))
        for d in ["全部", "容易", "中等", "困难"]:
            rb = tk.Radiobutton(diff_frame, text=d, variable=diff_filter, value=d,
                                font=FONT["small"], bg=C["bg"],
                                fg=C["text_secondary"], selectcolor=C["bg"],
                                activebackground=C["bg"], activeforeground=C["primary"],
                                indicatoron=0, padx=10, pady=4, relief="flat",
                                highlightthickness=0)
            rb.pack(side="left", padx=2)

        # 状态筛选
        status_filter = tk.StringVar(value="全部")
        status_frame = tk.Frame(filter_area, bg=C["bg"])
        status_frame.pack(side="left")
        for s in ["全部", "未开始", "学习中", "已掌握"]:
            rb = tk.Radiobutton(status_frame, text=s, variable=status_filter, value=s,
                                font=FONT["small"], bg=C["bg"],
                                fg=C["text_secondary"], selectcolor=C["bg"],
                                activebackground=C["bg"], activeforeground=C["primary"],
                                indicatoron=0, padx=10, pady=4, relief="flat",
                                highlightthickness=0)
            rb.pack(side="left", padx=2)

        # 表格区域
        table_area = tk.Frame(self.app.main_frame, bg=C["bg"])
        table_area.pack(fill="both", expand=True, padx=48, pady=(0, 24))

        # 配置 Treeview 样式
        style = ttk.Style()
        style.configure("Custom.Treeview",
                        font=FONT["body"],
                        rowheight=36,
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

        columns = ("id", "name", "difficulty", "stage", "reviews", "next_review")
        tree = ttk.Treeview(table_area, columns=columns, show="headings",
                            style="Custom.Treeview")

        headings = {
            "id": "#", "name": "题目", "difficulty": "难度",
            "stage": "阶段", "reviews": "复习", "next_review": "下次"
        }
        widths = {"id": 40, "name": 320, "difficulty": 60,
                  "stage": 70, "reviews": 50, "next_review": 90}
        for col in columns:
            tree.heading(col, text=headings[col])
            tree.column(col, width=widths[col], anchor="center" if col != "name" else "w")

        scrollbar = ttk.Scrollbar(table_area, orient="vertical", command=tree.yview)
        tree.configure(yscrollcommand=scrollbar.set)

        tree.tag_configure("mastered", foreground=C["success"])
        tree.tag_configure("not_started", foreground=C["text_secondary"])

        def refresh(keyword="", diff="全部", status="全部"):
            for item in tree.get_children():
                tree.delete(item)
            for p in self.app.problems:
                if keyword and keyword.lower() not in p["name"].lower():
                    continue
                if diff != "全部" and p["difficulty"] != diff:
                    continue
                pid = str(p["id"])
                if pid in self.app.progress:
                    info = self.app.progress[pid]
                    if info.get("next_review") == "mastered":
                        stage = "已掌握"
                        nr = "—"
                        rc = info.get("review_count", 0)
                    else:
                        stage = STAGE_LABELS[info["stage"]]
                        nr = info["next_review"]
                        rc = info.get("review_count", 0)
                else:
                    stage = "未开始"
                    nr = "—"
                    rc = 0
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
                tree.insert("", "end",
                            values=(p["id"], p["name"], p["difficulty"], stage, rc, nr),
                            tags=(tag,))

        refresh()

        def on_change(*args):
            refresh(search_var.get(), diff_filter.get(), status_filter.get())

        search_var.trace_add("write", on_change)
        diff_filter.trace_add("write", on_change)
        status_filter.trace_add("write", on_change)

        tree.pack(side="left", fill="both", expand=True)
        scrollbar.pack(side="right", fill="y")

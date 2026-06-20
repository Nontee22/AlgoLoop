"""算法刷题间隔复习提醒系统 - 入口"""

import tkinter as tk
from .app import AlgoReminderApp


def main():
    root = tk.Tk()
    app = AlgoReminderApp(root)
    root.mainloop()


if __name__ == "__main__":
    main()

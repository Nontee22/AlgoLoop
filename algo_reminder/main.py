"""算法刷题间隔复习提醒系统 - 入口"""

import logging
import tkinter as tk
from tkinter import messagebox

from .logging_utils import LOG_FILE, setup_logging


logger = logging.getLogger(__name__)


def main():
    setup_logging()
    root = tk.Tk()

    def show_error(message):
        messagebox.showerror(
            "Algo Review 出错",
            f"{message}\n\n错误日志：{LOG_FILE}",
        )

    def report_callback_exception(exc, value, tb):
        logger.error("Tkinter 回调异常", exc_info=(exc, value, tb))
        show_error(str(value) or "界面操作发生异常")

    root.report_callback_exception = report_callback_exception

    try:
        from .app import AlgoReminderApp
        AlgoReminderApp(root)
    except Exception as e:
        logger.exception("应用启动失败")
        show_error(str(e) or "应用启动失败")
        root.destroy()
        return

    def close_app():
        root.quit()
        root.destroy()

    root.protocol("WM_DELETE_WINDOW", close_app)
    root.mainloop()


if __name__ == "__main__":
    main()

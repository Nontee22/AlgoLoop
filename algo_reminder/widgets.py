"""自定义 UI 组件 - Premium utilitarian minimalism"""

import inspect
import tkinter as tk
from .models import C, FONT


class RoundedButton(tk.Canvas):
    """低圆角按钮 - filled / outlined 风格"""

    def __init__(self, parent, text="", command=None, width=200, height=44,
                 bg_color=None, fg_color="white", radius=8,
                 font=None, style="filled", **kw):
        if bg_color is None:
            bg_color = C["primary"]
        if font is None:
            font = FONT["body_bold"]

        parent_bg = parent.cget("bg") if parent.winfo_exists() else C["bg"]
        super().__init__(parent, width=width, height=height,
                         bg=parent_bg, highlightthickness=0, **kw)
        self.command = command
        self.bg = bg_color
        self.fg = fg_color
        self.radius = radius
        self.text = text
        self.font = font
        self.style = style
        self.w = width
        self.h = height
        self._draw()
        self.bind("<Enter>", lambda e=None: self._draw(hover=True))
        self.bind("<Leave>", lambda e=None: self._draw())
        self.bind("<Button-1>", self._click)

    def _draw(self, hover=False):
        self.delete("all")
        r, w, h = self.radius, self.w, self.h

        if self.style == "filled":
            c = self._darken(self.bg, 8) if hover else self.bg
            fg = self.fg
            self._draw_shape(c)
        else:  # outlined
            c = C["bg_secondary"] if hover else C["card"]
            fg = self.bg
            self._draw_shape(c)
            self._draw_border(self.bg)

        self.create_text(w // 2, h // 2, text=self.text, fill=fg, font=self.font)

    def _draw_shape(self, fill):
        r, w, h = self.radius, self.w, self.h
        self.create_arc(0, 0, 2*r, 2*r, start=90, extent=90, fill=fill, outline="")
        self.create_arc(w-2*r, 0, w, 2*r, start=0, extent=90, fill=fill, outline="")
        self.create_arc(0, h-2*r, 2*r, h, start=180, extent=90, fill=fill, outline="")
        self.create_arc(w-2*r, h-2*r, w, h, start=270, extent=90, fill=fill, outline="")
        self.create_rectangle(r, 0, w-r, h, fill=fill, outline="")
        self.create_rectangle(0, r, w, h-r, fill=fill, outline="")

    def _draw_border(self, color):
        r, w, h = self.radius, self.w, self.h
        self.create_arc(0, 0, 2*r, 2*r, start=90, extent=90, style="arc", outline=color)
        self.create_arc(w-2*r, 0, w, 2*r, start=0, extent=90, style="arc", outline=color)
        self.create_arc(0, h-2*r, 2*r, h, start=180, extent=90, style="arc", outline=color)
        self.create_arc(w-2*r, h-2*r, w, h, start=270, extent=90, style="arc", outline=color)
        self.create_line(r, 0, w-r, 0, fill=color)
        self.create_line(r, h, w-r, h, fill=color)
        self.create_line(0, r, 0, h-r, fill=color)
        self.create_line(w, r, w, h-r, fill=color)

    def _click(self, e=None):
        self._draw(hover=True)
        self.after(100, lambda: self._draw())
        if self.command:
            self._invoke_command(e)

    def _invoke_command(self, e=None):
        """支持无参 command，也兼容误写成接收 event 的回调。"""
        try:
            inspect.signature(self.command).bind()
        except (TypeError, ValueError):
            self.command(e)
        else:
            self.command()

    def _darken(self, color, amount=15):
        try:
            r, g, b = int(color[1:3], 16), int(color[3:5], 16), int(color[5:7], 16)
            r = max(0, r - amount)
            g = max(0, g - amount)
            b = max(0, b - amount)
            return f"#{r:02x}{g:02x}{b:02x}"
        except (ValueError, IndexError):
            return color


class PillBadge(tk.Canvas):
    """胶囊形状标签"""

    def __init__(self, parent, text="", bg_color="#f0f0f0", fg_color="#333",
                 font=None, padx=16, pady=6, **kw):
        if font is None:
            font = FONT["small"]
        # 估算宽度
        char_width = 8 if "bold" not in str(font) else 9
        width = len(text) * char_width + padx * 2
        height = 24 + pady

        parent_bg = parent.cget("bg") if parent.winfo_exists() else C["bg"]
        super().__init__(parent, width=width, height=height,
                         bg=parent_bg, highlightthickness=0, **kw)
        r = height // 2
        # 绘制胶囊
        self.create_arc(0, 0, height, height, start=90, extent=180, fill=bg_color, outline="")
        self.create_arc(width - height, 0, width, height, start=270, extent=180, fill=bg_color, outline="")
        self.create_rectangle(r, 0, width - r, height, fill=bg_color, outline="")
        self.create_text(width // 2, height // 2, text=text, fill=fg_color, font=font)


def draw_rounded_rect(canvas, x, y, w, h, r, fill, outline=""):
    """在 Canvas 上绘制圆角矩形"""
    canvas.create_arc(x, y, x+2*r, y+2*r, start=90, extent=90, fill=fill, outline=outline)
    canvas.create_arc(x+w-2*r, y, x+w, y+2*r, start=0, extent=90, fill=fill, outline=outline)
    canvas.create_arc(x, y+h-2*r, x+2*r, y+h, start=180, extent=90, fill=fill, outline=outline)
    canvas.create_arc(x+w-2*r, y+h-2*r, x+w, y+h, start=270, extent=90, fill=fill, outline=outline)
    canvas.create_rectangle(x+r, y, x+w-r, y+h, fill=fill, outline="")
    canvas.create_rectangle(x, y+r, x+w, y+h-r, fill=fill, outline="")

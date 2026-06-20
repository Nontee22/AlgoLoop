"""
运行方式：python run.py
"""

import sys
import os

# 确保项目根目录在 path 中
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from algo_reminder.main import main

if __name__ == "__main__":
    main()

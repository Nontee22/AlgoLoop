"""数据管理层：JSON读写、进度计算、备份机制"""

import json
import os
import shutil
from datetime import datetime, timedelta

from .models import INTERVALS

# 数据文件路径（基于项目根目录，即 algo_reminder 的上级目录）
_BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROBLEMS_FILE = os.path.join(_BASE_DIR, "problems.json")
PROGRESS_FILE = os.path.join(_BASE_DIR, "progress.json")
SETTINGS_FILE = os.path.join(_BASE_DIR, "settings.json")
DAILY_LOG_FILE = os.path.join(_BASE_DIR, "daily_log.json")


# ========== 通用 JSON 读写（带异常处理和备份） ==========

def load_json(path, default=None):
    """安全加载 JSON 文件，文件损坏时返回默认值"""
    if not os.path.exists(path):
        return default if default is not None else {}
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except (json.JSONDecodeError, UnicodeDecodeError, IOError) as e:
        print(f"[WARNING] 加载 {path} 失败: {e}，使用默认值")
        return default if default is not None else {}


def save_json(path, data, backup=False):
    """保存 JSON 文件，可选备份旧版本"""
    if backup and os.path.exists(path):
        bak_path = path + ".bak"
        try:
            shutil.copy2(path, bak_path)
        except IOError:
            pass
    try:
        with open(path, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
    except IOError as e:
        print(f"[ERROR] 保存 {path} 失败: {e}")


# ========== 业务数据操作 ==========

def load_problems():
    return load_json(PROBLEMS_FILE, [])


def load_progress():
    return load_json(PROGRESS_FILE, {})


def save_progress(progress):
    save_json(PROGRESS_FILE, progress, backup=True)


def load_settings():
    return load_json(SETTINGS_FILE, {"daily_new": 2})


def save_settings(settings):
    save_json(SETTINGS_FILE, settings)


def load_daily_log():
    log = load_json(DAILY_LOG_FILE, {})
    today = get_today_str()
    if log.get("date") != today:
        return {"date": today, "tasks": [], "bonus": 0}
    return log


def save_daily_log(log):
    save_json(DAILY_LOG_FILE, log)


# ========== 日期和计算工具 ==========

def get_today_str():
    return datetime.now().strftime("%Y-%m-%d")


def defer_unfinished_logged_tasks(progress):
    """将旧日志中未完成的任务安排到今天，阶段保持不变。"""
    log = load_json(DAILY_LOG_FILE, {})
    log_date = log.get("date")
    today = get_today_str()
    if not log_date or log_date == today:
        return

    changed = False
    for pid in log.get("tasks", []):
        pid_str = str(pid)
        info = progress.get(pid_str)
        if info and info.get("next_review") == "mastered":
            continue
        if info and info.get("last_review", "") >= log_date:
            continue

        if not info:
            progress[pid_str] = {
                "stage": 0,
                "first_study": log_date,
                "last_review": "",
                "next_review": today,
                "review_count": 0,
            }
        else:
            info["next_review"] = today
        changed = True

    if changed:
        save_progress(progress)


def get_today_tasks(problems, progress, settings):
    """计算今天应该分配的题目（新题 + 到期复习题）"""
    today = get_today_str()
    review_tasks = []
    for pid_str, info in progress.items():
        next_review = info.get("next_review")
        if next_review == "mastered":
            continue
        if next_review and next_review <= today:
            review_tasks.append(int(pid_str))

    studied_ids = set(int(k) for k in progress.keys())
    new_candidates = [p["id"] for p in problems if p["id"] not in studied_ids]
    new_count = settings.get("daily_new", 2)
    return review_tasks + new_candidates[:new_count]


def get_today_display_tasks(problems, progress, settings):
    """获取仪表盘显示用的任务列表（包含已完成的）

    逻辑：
    - 如果日志中已有任务记录，说明今天已经分配过了，不再追加新题
    - 如果日志为空（今天第一次打开），才调用 get_today_tasks 分配新题+复习题
    - 到期复习题始终动态加入
    """
    defer_unfinished_logged_tasks(progress)
    today = get_today_str()
    log = load_daily_log()

    if log["tasks"]:
        # 今天已经分配过，只补充到期的复习题（不加新题）
        review_due = []
        for pid_str, info in progress.items():
            next_review = info.get("next_review")
            if next_review == "mastered":
                continue
            if next_review and next_review <= today:
                review_due.append(int(pid_str))
        all_ids = list(dict.fromkeys(log["tasks"] + review_due))
    else:
        # 今天第一次打开，正常分配
        planned = get_today_tasks(problems, progress, settings)
        all_ids = planned
        # 写入日志锁定
        log["tasks"] = all_ids
        save_daily_log(log)

    # 找出今天已完成的题目
    today_done = [int(pid) for pid, info in progress.items()
                  if info.get("last_review") == today]
    all_ids = list(dict.fromkeys(all_ids + today_done))

    # 分离已完成和未完成
    done = [pid for pid in all_ids
            if str(pid) in progress and progress[str(pid)].get("last_review") == today]
    pending = [pid for pid in all_ids if pid not in done]
    return all_ids, done, pending


def mark_problem(pid, mastered, progress):
    """标记题目为 会了/不会，更新复习阶段"""
    today = get_today_str()
    pid_str = str(pid)
    if pid_str not in progress:
        if mastered:
            progress[pid_str] = {
                "stage": 1,
                "first_study": today,
                "last_review": today,
                "next_review": (datetime.now() + timedelta(days=INTERVALS[0])).strftime("%Y-%m-%d"),
                "review_count": 1,
            }
        else:
            progress[pid_str] = {
                "stage": 0,
                "first_study": today,
                "last_review": today,
                "next_review": (datetime.now() + timedelta(days=1)).strftime("%Y-%m-%d"),
                "review_count": 1,
            }
    else:
        info = progress[pid_str]
        info["last_review"] = today
        info["review_count"] = info.get("review_count", 0) + 1
        if mastered:
            ns = info["stage"] + 1
            info["stage"] = ns
            if ns <= len(INTERVALS):
                info["next_review"] = (datetime.now() + timedelta(days=INTERVALS[ns - 1])).strftime("%Y-%m-%d")
            else:
                info["stage"] = len(INTERVALS) + 1
                info["next_review"] = "mastered"
        else:
            info["stage"] = 0
            info["next_review"] = (datetime.now() + timedelta(days=1)).strftime("%Y-%m-%d")
    save_progress(progress)


def set_review_stage(pid, stage, progress):
    """手动设置题目复习阶段，并按今天 + 阶段天数安排下次复习。"""
    if stage < 1 or stage > len(INTERVALS):
        raise ValueError(f"stage must be between 1 and {len(INTERVALS)}")

    today = get_today_str()
    pid_str = str(pid)
    info = progress.get(pid_str)
    next_review = (datetime.now() + timedelta(days=INTERVALS[stage - 1])).strftime("%Y-%m-%d")

    if pid_str not in progress:
        progress[pid_str] = {
            "stage": stage,
            "first_study": today,
            "last_review": "",
            "next_review": next_review,
            "review_count": 0,
        }
    else:
        info["stage"] = stage
        info.setdefault("first_study", today)
        info["next_review"] = next_review
        info["review_count"] = info.get("review_count", 0)

    save_progress(progress)
    return next_review


def get_new_candidates(problems, progress):
    """获取还没学过的新题列表"""
    studied_ids = set(int(k) for k in progress.keys())
    return [p["id"] for p in problems if p["id"] not in studied_ids]


def add_bonus_tasks(problems, progress, settings, all_current_tasks):
    """追加新题到今日任务，返回追加的题目ID列表"""
    new_count = settings.get("daily_new", 2)
    candidates = get_new_candidates(problems, progress)
    # 排除已在今日任务中的
    available = [pid for pid in candidates if pid not in all_current_tasks]
    added = available[:new_count]
    if added:
        log = load_daily_log()
        log["tasks"].extend(added)
        log["bonus"] = log.get("bonus", 0) + len(added)
        save_daily_log(log)
    return added

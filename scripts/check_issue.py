#!/usr/bin/env python3
"""Check that an issue manifest and its reading assets can travel together."""

import argparse
import json
import math
import re
from datetime import date
from pathlib import Path


def check_issue(manifest_path):
    manifest_path = manifest_path.resolve()
    with manifest_path.open(encoding="utf-8-sig") as stream:
        issue = json.load(stream)
    if not isinstance(issue, dict):
        return ["清单必须是一个 JSON 对象。"], 0

    root = manifest_path.parent
    errors = []
    media = set()

    def asset(value, label):
        if not isinstance(value, str) or not value.strip():
            errors.append(f"{label} 缺少册内文件路径。")
            return
        relative = Path(value)
        if relative.is_absolute() or ".." in relative.parts or "\\" in value or ":" in value:
            errors.append(f"{label} 必须使用册内相对路径，当前为 {value}。")
            return
        path = (root / relative).resolve()
        if root not in path.parents:
            errors.append(f"{label} 指向册外文件，当前为 {value}。")
        elif not path.is_file():
            errors.append(f"{label} 文件缺失，当前为 {value}。")
        else:
            media.add(path)

    issue_id = issue.get("id")
    if not isinstance(issue_id, str) or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", issue_id):
        errors.append("id 应使用小写字母、数字和短横线。")
    title = issue.get("title")
    if not isinstance(title, str) or not title.strip():
        errors.append("title 应写地名或活动名。")

    dates = {}
    for field in ("date_start", "date_end"):
        value = issue.get(field)
        if value:
            try:
                dates[field] = date.fromisoformat(value)
            except (TypeError, ValueError):
                errors.append(f"{field} 应使用 YYYY-MM-DD。")
    if dates.keys() == {"date_start", "date_end"} and dates["date_end"] < dates["date_start"]:
        errors.append("结束日期早于开始日期。")

    asset(issue.get("cover"), "cover")
    asset(issue.get("photo_sources"), "photo_sources")
    pages = issue.get("pages")
    if not isinstance(pages, list) or not pages:
        errors.append("pages 应至少包含一个内页对象。")
    else:
        for index, page in enumerate(pages, 1):
            if not isinstance(page, dict):
                errors.append(f"第 {index} 页必须是一个对象。")
                continue
            photos = page.get("photos", [])
            if not isinstance(photos, list):
                errors.append(f"第 {index} 页的 photos 应使用数组。")
            else:
                for photo in photos:
                    asset(photo, f"第 {index} 页的照片")

    video = issue.get("video")
    if isinstance(video, dict):
        asset(video.get("file"), "video.file")
        asset(issue.get("video_sources"), "video_sources")
        chapters = video.get("chapters", [])
        if not isinstance(chapters, list):
            errors.append("video.chapters 应使用数组。")
        else:
            previous = -1
            for index, chapter in enumerate(chapters, 1):
                start = chapter.get("start_seconds") if isinstance(chapter, dict) else None
                if type(start) not in (int, float) or not math.isfinite(start) or start < 0:
                    errors.append(f"视频章节 {index} 的 start_seconds 应为非负秒数。")
                elif start <= previous:
                    errors.append(f"视频章节 {index} 的起点应晚于前一个章节。")
                else:
                    previous = start
    elif video is not None:
        errors.append("video 应为对象或 null。")

    return errors, len(media)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path, help="本册的 issue.json")
    args = parser.parse_args()
    try:
        problems, count = check_issue(args.manifest)
    except (OSError, ValueError) as error:
        parser.exit(1, f"无法读取清单。{error}\n")
    if problems:
        parser.exit(1, "\n".join(problems) + "\n")
    print(f"清单通过。册内文件共 {count} 个。")


if __name__ == "__main__":
    main()

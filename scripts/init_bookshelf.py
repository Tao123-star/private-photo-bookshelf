#!/usr/bin/env python3
"""Create an independent empty bookshelf from the bundled runtime, without private media."""
import argparse
import json
from pathlib import Path
import shutil
import tempfile
import uuid


def initialize(destination, title="行万里路", subtitle="私人影像书架", slots=24):
    target = Path(destination).expanduser().absolute()
    if target.exists() or target.is_symlink():
        raise ValueError("目标已存在，请选择新文件夹；不会覆盖已有书架。")
    if not 4 <= slots <= 30:
        raise ValueError("书位数量应为 4–30。")
    source = Path(__file__).resolve().parents[1] / "assets" / "bookshelf-template"
    if not (source / "shelf.bundle.js").is_file():
        raise ValueError("模板缺少预构建组件，请重新获取完整 Skill 包。")
    target.parent.mkdir(parents=True, exist_ok=True)
    staging = Path(tempfile.mkdtemp(prefix=".bookshelf-", dir=target.parent))
    try:
        shutil.copytree(source, staging, dirs_exist_ok=True,
                        ignore=shutil.ignore_patterns("node_modules", "__pycache__", ".DS_Store"))
        config = {"id": "shelf-" + uuid.uuid4().hex, "title": title, "subtitle": subtitle,
                  "slots": slots, "upperSlots": (slots + 1) // 2, "volumes": []}
        (staging / "shelf-config.js").write_text(
            "window.bookshelfConfig = " + json.dumps(config, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8")
        (staging / "volumes").mkdir(exist_ok=True)
        (staging / "启动书架.command").chmod(0o755)
        staging.rename(target)
    except BaseException:
        shutil.rmtree(staging, ignore_errors=True)
        raise
    return target


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    parser.add_argument("--title", default="行万里路")
    parser.add_argument("--subtitle", default="私人影像书架")
    parser.add_argument("--slots", type=int, default=24)
    args = parser.parse_args()
    try:
        target = initialize(args.destination, args.title, args.subtitle, args.slots)
    except (OSError, ValueError) as error:
        parser.exit(1, str(error) + "\n")
    print("空白书架已生成：" + str(target))
    print("启动：python3 " + str(target / "启动书架.py"))


if __name__ == "__main__":
    main()

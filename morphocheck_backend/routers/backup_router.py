import os
import re
import sqlite3
from contextlib import closing
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from models.base import Base
from models.user import User
from routers.auth_router import get_current_superadmin
from utils.audit_helper import record_audit_log
from utils.database import engine, get_db

router = APIRouter(tags=["Zaxira (Backup)"])

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BACKUP_DIR = os.path.join(BASE_DIR, "backups")


def get_sqlite_database_path() -> str:
    if engine.dialect.name != "sqlite" or not engine.url.database or engine.url.database == ":memory:":
        raise HTTPException(status_code=501, detail="Bu endpoint faqat faylli SQLite bazasi uchun. PostgreSQL uchun pg_dump/pg_restore ishlating.")
    return os.path.abspath(engine.url.database)

# Ensure backups directory exists
os.makedirs(BACKUP_DIR, exist_ok=True)

BACKUP_FILENAME_RE = re.compile(r"^backup_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.db$")


def get_safe_backup_path(filename: str) -> str:
    if not BACKUP_FILENAME_RE.fullmatch(filename):
        raise HTTPException(status_code=400, detail="Noto'g'ri zaxira fayl nomi")
    backup_path = os.path.abspath(os.path.join(BACKUP_DIR, filename))
    backup_root = os.path.abspath(BACKUP_DIR)
    if os.path.commonpath([backup_root, backup_path]) != backup_root:
        raise HTTPException(status_code=400, detail="Noto'g'ri zaxira fayl yo'li")
    return backup_path


@router.get("/")
def list_backups(current_user: User = Depends(get_current_superadmin)):
    backups = []
    if os.path.exists(BACKUP_DIR):
        for f in os.listdir(BACKUP_DIR):
            if BACKUP_FILENAME_RE.fullmatch(f):
                path = os.path.join(BACKUP_DIR, f)
                stat = os.stat(path)
                backups.append(
                    {
                        "filename": f,
                        "size_bytes": stat.st_size,
                        "created_at": datetime.fromtimestamp(stat.st_ctime).isoformat(),
                    }
                )
    # Sort descending by created_at
    backups.sort(key=lambda x: x["created_at"], reverse=True)
    return {"items": backups}


@router.post("/create")
def create_backup(
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_superadmin),
):
    db_path = get_sqlite_database_path()
    timestamp = datetime.now().strftime("%Y-%m-%d_%H-%M-%S")
    backup_filename = f"backup_{timestamp}.db"
    backup_path = os.path.join(BACKUP_DIR, backup_filename)

    try:
        # Xavfsiz SQLite backup funksiyasi (bazani bloklamaydi)
        with closing(sqlite3.connect(db_path)) as source, closing(sqlite3.connect(backup_path)) as dest:
            with dest:
                source.backup(dest)

        stat = os.stat(backup_path)

        record_audit_log(
            db=db,
            user_id=current_user.id,
            action="CREATE",
            target_type="Backup",
            target_id=None,
            details=f"Zaxira nusxasi yaratildi: {backup_filename}",
            request=request,
        )

        return {
            "status": "success",
            "filename": backup_filename,
            "size_bytes": stat.st_size,
            "created_at": datetime.fromtimestamp(stat.st_ctime).isoformat(),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/restore/{filename}")
def restore_backup(
    filename: str,
    request: Request,
    mode: str = "replace",  # 'replace' yoki 'merge'
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_superadmin),
):
    db_path = get_sqlite_database_path()
    if mode not in {"replace", "merge"}:
        raise HTTPException(status_code=400, detail="Noto'g'ri restore rejimi")
    backup_path = get_safe_backup_path(filename)
    if not os.path.exists(backup_path):
        raise HTTPException(status_code=404, detail="Zaxira topilmadi")

    try:
        if mode == "replace":
            # Xavfsiz restore (to'liq almashtirish)
            with closing(sqlite3.connect(backup_path)) as source, closing(sqlite3.connect(db_path)) as dest:
                with dest:
                    source.backup(dest)
            details = f"Zaxira to'liq tiklandi (Almashtirish): {filename}"

        elif mode == "merge":
            # Merge: faqat yangi ma'lumotlarni qo'shish, mavjudlariga tegmaslik
            with closing(sqlite3.connect(db_path)) as dest:
                dest.execute("PRAGMA foreign_keys=ON")
                dest.execute("ATTACH DATABASE ? AS backup_db", (backup_path,))
                source_tables = {row[0] for row in dest.execute("SELECT name FROM backup_db.sqlite_master WHERE type='table'")}
                with dest:
                    dest.execute("BEGIN")
                    dest.execute("PRAGMA defer_foreign_keys=ON")
                    for table in Base.metadata.sorted_tables:
                        if table.name not in source_tables:
                            continue
                        source_columns = {row[1] for row in dest.execute(f'PRAGMA backup_db.table_info("{table.name}")')}
                        columns = [col.name for col in table.columns if col.name in source_columns]
                        column_sql = ", ".join(f'"{name}"' for name in columns)
                        dest.execute(f'INSERT OR IGNORE INTO "{table.name}" ({column_sql}) SELECT {column_sql} FROM backup_db."{table.name}"')
                dest.execute("DETACH DATABASE backup_db")
            details = f"Zaxira ma'lumotlari joriy bazaga qo'shildi (Merge): {filename}"
        else:
            raise HTTPException(status_code=400, detail="Noto'g'ri restore rejimi")

        record_audit_log(
            db=db,
            user_id=current_user.id,
            action="RESTORE",
            target_type="Backup",
            target_id=None,
            details=details,
            request=request,
        )
        db.commit()

        return {"status": "success", "message": details}
    except Exception as e:
        import traceback

        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/{filename}")
def delete_backup(
    filename: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_superadmin),
):
    backup_path = get_safe_backup_path(filename)
    if not os.path.exists(backup_path):
        raise HTTPException(status_code=404, detail="Zaxira topilmadi")

    try:
        os.remove(backup_path)
        record_audit_log(
            db=db,
            user_id=current_user.id,
            action="DELETE_HARD",
            target_type="Backup",
            target_id=None,
            details=f"Zaxira nusxasi o'chirildi: {filename}",
            request=request,
        )
        return {"status": "success"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

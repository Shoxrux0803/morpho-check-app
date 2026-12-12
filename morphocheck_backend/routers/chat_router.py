# morphocheck_backend/routers/chat_router.py

import os
import uuid
from datetime import datetime, timedelta
from pathlib import Path
from typing import Dict, List, Optional

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel, ConfigDict
from sqlalchemy import or_
from sqlalchemy.orm import Session

from models.chat import ChatMessage
from models.user import User
from routers.auth_router import get_current_user
from utils.database import get_db
from utils.security_events import record_security_event
from utils.threat_shield import scan_uploaded_file

router = APIRouter(tags=["Chat"])
ALLOWED_REACTIONS = {"👍", "❤️", "🙌", "😁", "😊"}


class ChatMessageCreate(BaseModel):
    recipient_id: Optional[int] = None
    content: str
    message_type: str = "direct"  # "direct" or "broadcast"
    reply_to_id: Optional[int] = None
    file_url: Optional[str] = None


class ChatMessageOut(BaseModel):
    id: int
    sender_id: int
    recipient_id: Optional[int]
    reply_to_id: Optional[int] = None
    content: str
    message_type: str
    is_read: bool
    created_at: datetime
    sender_name: Optional[str] = None
    reply_to_content: Optional[str] = None
    reply_to_sender: Optional[str] = None
    file_url: Optional[str] = None
    reaction: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


# Typing status storage: {user_id: {"name": str, "timestamp": datetime}}
typing_statuses: Dict[int, dict] = {}
ALLOWED_UPLOAD_EXTENSIONS = {
    ".jpg",
    ".jpeg",
    ".png",
    ".webp",
    ".pdf",
    ".doc",
    ".docx",
    ".xls",
    ".xlsx",
}
MAX_UPLOAD_BYTES = 10 * 1024 * 1024
CHAT_UPLOAD_DIR = Path("uploads") / "chat"


def _secured_chat_file_url(file_url: Optional[str]) -> Optional[str]:
    if not file_url:
        return None
    basename = os.path.basename(file_url.strip().replace("\\", "/"))
    return f"/api/chat/files/{basename}" if basename else None


def _active_user_filter():
    return User.is_deleted == 0


def _validate_chat_file_url(file_url: Optional[str]) -> Optional[str]:
    if not file_url:
        return None
    normalized = file_url.strip().replace("\\", "/")
    if not normalized.startswith(("/uploads/chat/", "/api/chat/files/")):
        raise HTTPException(status_code=400, detail="Noto'g'ri fayl manzili")
    basename = os.path.basename(normalized)
    stem, extension = os.path.splitext(basename)
    path_parts = normalized.split("/")
    try:
        uuid.UUID(stem)
    except (ValueError, AttributeError):
        raise HTTPException(status_code=400, detail="Noto'g'ri fayl manzili")
    if (
        basename != normalized.rsplit("/", 1)[-1]
        or any(part in {".", ".."} for part in path_parts)
        or extension.lower() not in ALLOWED_UPLOAD_EXTENSIONS
    ):
        raise HTTPException(status_code=400, detail="Noto'g'ri fayl manzili")
    return normalized


def _hydrate_messages(db: Session, messages: List[ChatMessage]) -> List[ChatMessageOut]:
    sender_ids = {m.sender_id for m in messages}
    reply_ids = {m.reply_to_id for m in messages if m.reply_to_id}

    parents = {}
    if reply_ids:
        parent_rows = db.query(ChatMessage).filter(ChatMessage.id.in_(reply_ids)).all()
        parents = {p.id: p for p in parent_rows}
        sender_ids.update(p.sender_id for p in parent_rows)

    users = {}
    if sender_ids:
        user_rows = db.query(User.id, User.name).filter(User.id.in_(sender_ids)).all()
        users = dict(user_rows)

    results = []
    for m in messages:
        out = ChatMessageOut.model_validate(m)
        out.sender_name = users.get(m.sender_id, "User")
        out.file_url = _secured_chat_file_url(m.file_url)

        parent = parents.get(m.reply_to_id)
        if parent:
            out.reply_to_content = parent.content
            out.reply_to_sender = users.get(parent.sender_id, "User")

        results.append(out)
    return results


@router.post("/send", response_model=ChatMessageOut)
def send_message(
    msg: ChatMessageCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    msg.content = (msg.content or "").strip()
    if not msg.content and not msg.file_url:
        raise HTTPException(status_code=400, detail="Xabar bo'sh bo'lishi mumkin emas")
    if len(msg.content) > 4000:
        raise HTTPException(status_code=400, detail="Xabar juda uzun")
    if msg.message_type not in {"direct", "broadcast"}:
        raise HTTPException(status_code=400, detail="Noto'g'ri xabar turi")
    if msg.message_type == "broadcast" and current_user.role != "superadmin":
        raise HTTPException(
            status_code=403, detail="Only Superadmin can send broadcast messages"
        )

    if msg.message_type == "broadcast":
        msg.recipient_id = None
    elif not msg.recipient_id and current_user.role != "superadmin":
        # Find first superadmin to send message to
        superadmin = (
            db.query(User)
            .filter(User.role == "superadmin", _active_user_filter())
            .first()
        )
        if superadmin:
            msg.recipient_id = superadmin.id
        else:
            # Fallback if no superadmin found (should not happen normally)
            raise HTTPException(status_code=503, detail="Super admin topilmadi")
    elif msg.recipient_id:
        recipient = (
            db.query(User)
            .filter(User.id == msg.recipient_id, _active_user_filter())
            .first()
        )
        if not recipient:
            raise HTTPException(status_code=404, detail="Qabul qiluvchi topilmadi")

        is_authorized = False
        if current_user.role == "superadmin" or recipient.role == "superadmin":
            is_authorized = True
        elif current_user.role == "admin" and recipient.role == "field_assistant" and recipient.supervisor_id == current_user.id:
            is_authorized = True
        elif current_user.role == "field_assistant" and recipient.role == "admin" and current_user.supervisor_id == recipient.id:
            is_authorized = True

        if not is_authorized:
            raise HTTPException(
                status_code=403, detail="Siz bu foydalanuvchi bilan yoza olmaysiz"
            )

    if msg.reply_to_id is not None:
        parent = db.query(ChatMessage).filter(ChatMessage.id == msg.reply_to_id).first()
        same_conversation = parent and (
            (msg.message_type == "broadcast" and parent.message_type == "broadcast")
            or (
                msg.message_type == parent.message_type == "direct"
                and {parent.sender_id, parent.recipient_id}
                == {current_user.id, msg.recipient_id}
            )
        )
        if not same_conversation:
            raise HTTPException(status_code=400, detail="Javob berilayotgan xabar bu suhbatga tegishli emas")

    new_msg = ChatMessage(
        sender_id=current_user.id,
        recipient_id=msg.recipient_id,
        content=msg.content,
        message_type=msg.message_type,
        reply_to_id=msg.reply_to_id,
        file_url=_validate_chat_file_url(msg.file_url),
    )
    db.add(new_msg)
    db.commit()
    db.refresh(new_msg)

    # Add sender name for the response
    res = ChatMessageOut.model_validate(new_msg)
    res.sender_name = current_user.name
    res.file_url = _secured_chat_file_url(new_msg.file_url)

    # If it's a reply, get original sender name and content
    if msg.reply_to_id:
        parent = db.query(ChatMessage).filter(ChatMessage.id == msg.reply_to_id).first()
        if parent:
            res.reply_to_content = parent.content
            parent_sender = db.query(User).filter(User.id == parent.sender_id).first()
            res.reply_to_sender = parent_sender.name if parent_sender else "User"

    return res


@router.get("/my-messages", response_model=List[ChatMessageOut])
def get_my_messages(
    message_type: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Get messages to me OR messages FROM me OR broadcast messages
    query = db.query(ChatMessage).filter(
        (ChatMessage.recipient_id == current_user.id)
        | (ChatMessage.sender_id == current_user.id)
        | (ChatMessage.message_type == "broadcast")
    )

    if message_type:
        query = query.filter(ChatMessage.message_type == message_type)

    messages = query.order_by(ChatMessage.created_at.desc()).limit(100).all()

    return _hydrate_messages(db, messages)


class ConversationOut(BaseModel):
    user_id: int
    user_name: str
    user_role: str
    last_message: Optional[str] = None
    last_message_time: Optional[datetime] = None
    unread_count: int
    is_last_message_mine: bool


class ChatReactionUpdate(BaseModel):
    reaction: Optional[str] = None


@router.get("/conversations", response_model=List[ConversationOut])
def get_conversations(
    current_user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    # Determine which users should be visible to current_user
    if current_user.role == "superadmin":
        # Superadmin sees active admins, researchers, and field assistants
        visible_users = (
            db.query(User)
            .filter(
                User.id != current_user.id,
                User.role.in_(["admin", "researcher", "field_assistant"]),
                _active_user_filter(),
            )
            .all()
        )
    elif current_user.role == "admin":
        # Admin sees Superadmin + their field assistants
        visible_users = (
            db.query(User)
            .filter(
                or_(
                    User.role == "superadmin",
                    (User.role == "field_assistant") & (User.supervisor_id == current_user.id)
                ),
                User.id != current_user.id,
                _active_user_filter()
            )
            .all()
        )
    elif current_user.role == "field_assistant":
        # Field Assistant sees Superadmin + their admin
        conditions = [User.role == "superadmin"]
        if current_user.supervisor_id:
            conditions.append(User.id == current_user.supervisor_id)
        visible_users = (
            db.query(User)
            .filter(
                or_(*conditions),
                User.id != current_user.id,
                _active_user_filter()
            )
            .all()
        )
    else:
        # Regular users ONLY see active Superadmins
        visible_users = (
            db.query(User)
            .filter(User.role == "superadmin", _active_user_filter())
            .all()
        )

    results = []
    for user_obj in visible_users:
        # Get last message between current_user and user_obj
        last_msg = (
            db.query(ChatMessage)
            .filter(
                (
                    (ChatMessage.sender_id == current_user.id)
                    & (ChatMessage.recipient_id == user_obj.id)
                )
                | (
                    (ChatMessage.sender_id == user_obj.id)
                    & (ChatMessage.recipient_id == current_user.id)
                )
            )
            .order_by(ChatMessage.created_at.desc())
            .first()
        )

        # Unread count (messages FROM them TO me)
        unread = (
            db.query(ChatMessage)
            .filter(
                ChatMessage.sender_id == user_obj.id,
                ChatMessage.recipient_id == current_user.id,
                ChatMessage.is_read.is_(False),
            )
            .count()
        )

        # Only show in list if either:
        # 1. They are a superadmin (everyone sees superadmins)
        # 2. CURRENT user is a superadmin (superadmin sees everyone)
        # 3. There is an existing conversation (should be covered by above but for safety)

        results.append(
            {
                "user_id": user_obj.id,
                "user_name": user_obj.name,
                "user_role": user_obj.role,
                "last_message": last_msg.content if last_msg else None,
                "last_message_time": last_msg.created_at if last_msg else None,
                "unread_count": unread,
                "is_last_message_mine": last_msg.sender_id == current_user.id
                if last_msg
                else False,
            }
        )

    # Sort by: unread count first, then last message time, then name
    # We use a custom sort key
    def sort_key(x):
        # 1. Unread messages first
        # 2. Most recent messages next
        # 3. Then by name
        unread_val = 1 if x["unread_count"] > 0 else 0
        time_val = x["last_message_time"].timestamp() if x["last_message_time"] else 0
        return (unread_val, time_val)

    results.sort(key=sort_key, reverse=True)
    return results


@router.get("/history/{user_id}", response_model=List[ChatMessageOut])
def get_chat_history(
    user_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # For superadmin, get history with user_id
    # For normal user, they can only see history with superadmin (user_id must be superadmin or self)
    target_user = (
        db.query(User).filter(User.id == user_id, _active_user_filter()).first()
    )
    if not target_user:
        raise HTTPException(status_code=404, detail="Foydalanuvchi topilmadi")
    if current_user.role == "superadmin":
        if target_user.role not in ["admin", "researcher", "field_assistant"]:
            raise HTTPException(
                status_code=403, detail="Bu foydalanuvchi chat ro'yxatida mavjud emas"
            )
    elif current_user.role == "admin":
        if target_user.role != "superadmin" and not (target_user.role == "field_assistant" and target_user.supervisor_id == current_user.id):
            raise HTTPException(status_code=403, detail="Siz bu foydalanuvchi bilan yozisha olmaysiz")
    elif current_user.role == "field_assistant":
        if target_user.role != "superadmin" and target_user.id != current_user.supervisor_id:
            raise HTTPException(status_code=403, detail="Siz bu foydalanuvchi bilan yozisha olmaysiz")
    elif target_user.role != "superadmin":
        raise HTTPException(
            status_code=403, detail="Faqat super admin bilan yozish mumkin"
        )

    messages = (
        db.query(ChatMessage)
        .filter(
            (
                (ChatMessage.sender_id == current_user.id)
                & (ChatMessage.recipient_id == user_id)
            )
            | (
                (ChatMessage.sender_id == user_id)
                & (ChatMessage.recipient_id == current_user.id)
            )
        )
        .order_by(ChatMessage.created_at.asc())
        .all()
    )

    return _hydrate_messages(db, messages)


@router.post("/mark-read/{message_id}")
def mark_as_read(
    message_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    msg = db.query(ChatMessage).filter(ChatMessage.id == message_id).first()
    if not msg:
        raise HTTPException(status_code=404, detail="Message not found")

    if msg.recipient_id == current_user.id or msg.message_type == "broadcast":
        msg.is_read = True
        db.commit()
        return {"status": "success"}

    raise HTTPException(status_code=403, detail="Not authorized")


@router.post("/mark-all-read")
def mark_all_as_read(
    current_user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    db.query(ChatMessage).filter(
        ChatMessage.recipient_id == current_user.id,
        ChatMessage.is_read.is_(False),
    ).update({"is_read": True})
    db.commit()
    return {"status": "success"}


@router.post("/mark-read/user/{user_id}")
def mark_user_messages_read(
    user_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.query(ChatMessage).filter(
        ChatMessage.recipient_id == current_user.id,
        ChatMessage.sender_id == user_id,
        ChatMessage.is_read.is_(False),
    ).update({"is_read": True})
    db.commit()
    return {"status": "success"}


@router.post("/react/{message_id}", response_model=ChatMessageOut)
def react_to_message(
    message_id: int,
    payload: ChatReactionUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    msg = db.query(ChatMessage).filter(ChatMessage.id == message_id).first()
    if not msg:
        raise HTTPException(status_code=404, detail="Message not found")

    reaction = payload.reaction
    if reaction is not None:
        reaction = reaction.strip()
        if reaction not in ALLOWED_REACTIONS:
            raise HTTPException(status_code=400, detail="Noto'g'ri reaksiya")

    is_participant = (
        msg.sender_id == current_user.id or msg.recipient_id == current_user.id
    )
    if msg.message_type == "broadcast":
        is_participant = True
    if not is_participant:
        raise HTTPException(status_code=403, detail="Not authorized")

    msg.reaction = None if msg.reaction == reaction else reaction
    db.commit()
    db.refresh(msg)

    return _hydrate_messages(db, [msg])[0]


@router.post("/upload")
async def upload_chat_file(
    request: Request,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    file_ext = os.path.splitext(file.filename or "")[1].lower()
    if file_ext not in ALLOWED_UPLOAD_EXTENSIONS:
        raise HTTPException(
            status_code=400, detail="Bu turdagi faylga ruxsat berilmagan"
        )

    content = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413, detail="Fayl hajmi 10 MB dan oshmasligi kerak"
        )
    if not content:
        raise HTTPException(status_code=400, detail="Bo'sh fayl yuklanmaydi")

    assessment = scan_uploaded_file(file.filename, content, file.content_type)
    if assessment.should_log:
        record_security_event(
            db,
            "MALICIOUS_UPLOAD_DETECTED",
            request=request,
            email=current_user.email,
            details=f"Upload blocked/flagged: {file.filename}",
            severity=assessment.severity,
            threat_type=assessment.threat_type,
            risk_score=assessment.risk_score,
            action_taken=assessment.action,
            matched_signals=assessment.signals,
        )
    if assessment.should_block:
        raise HTTPException(
            status_code=400,
            detail=f"Fayl Morpho Security Shield tomonidan bloklandi: {assessment.threat_type}",
        )

    CHAT_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

    unique_filename = f"{uuid.uuid4()}{file_ext}"
    file_path = CHAT_UPLOAD_DIR / unique_filename

    with open(file_path, "wb") as buffer:
        buffer.write(content)

    return {"file_url": f"/api/chat/files/{unique_filename}"}


@router.get("/files/{filename}")
def get_chat_file(
    filename: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Chat faylini faqat suhbat qatnashchilariga qaytaradi."""
    basename = os.path.basename(filename)
    extension = os.path.splitext(basename)[1].lower()
    try:
        uuid.UUID(os.path.splitext(basename)[0])
    except (ValueError, AttributeError):
        raise HTTPException(status_code=404, detail="Fayl topilmadi")
    if basename != filename or extension not in ALLOWED_UPLOAD_EXTENSIONS:
        raise HTTPException(status_code=404, detail="Fayl topilmadi")

    legacy_url = f"/uploads/chat/{basename}"
    secured_url = f"/api/chat/files/{basename}"
    message = (
        db.query(ChatMessage)
        .filter(ChatMessage.file_url.in_([legacy_url, secured_url]))
        .order_by(ChatMessage.id.desc())
        .first()
    )
    if not message:
        raise HTTPException(status_code=404, detail="Fayl topilmadi")

    can_read = (
        message.message_type == "broadcast"
        or current_user.role == "superadmin"
        or current_user.id in {message.sender_id, message.recipient_id}
    )
    if not can_read:
        raise HTTPException(status_code=403, detail="Faylga kirish taqiqlangan")

    file_path = CHAT_UPLOAD_DIR / basename
    if not file_path.is_file():
        raise HTTPException(status_code=404, detail="Fayl topilmadi")
    return FileResponse(file_path, filename=basename)

@router.post("/typing")
def update_typing_status(current_user: User = Depends(get_current_user)):
    typing_statuses[current_user.id] = {
        "name": current_user.name,
        "timestamp": datetime.now(),
    }
    return {"status": "ok"}


@router.get("/typing-status")
def get_typing_status(current_user: User = Depends(get_current_user)):
    # Remove expired statuses (older than 3 seconds)
    now = datetime.now()
    expired = [
        uid
        for uid, status in typing_statuses.items()
        if (now - status["timestamp"]) > timedelta(seconds=3)
    ]
    for uid in expired:
        del typing_statuses[uid]

    # Return list of typing users (excluding self)
    return [
        {"id": uid, "name": status["name"]}
        for uid, status in typing_statuses.items()
        if uid != current_user.id
    ]


class ChatMessageUpdate(BaseModel):
    content: str


@router.put("/message/{message_id}", response_model=ChatMessageOut)
def edit_message(
    message_id: int,
    payload: ChatMessageUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    msg = db.query(ChatMessage).filter(ChatMessage.id == message_id).first()
    if not msg:
        raise HTTPException(status_code=404, detail="Xabar topilmadi")
    if current_user.role != "superadmin":
        raise HTTPException(
            status_code=403, detail="Faqat superadmin xabarni tahrirlay oladi"
        )
    if msg.sender_id != current_user.id:
        raise HTTPException(
            status_code=403, detail="Faqat o'z xabaringizni tahrirlashingiz mumkin"
        )

    msg.content = payload.content
    db.commit()
    db.refresh(msg)
    return _hydrate_messages(db, [msg])[0]


@router.delete("/message/{message_id}")
def delete_message(
    message_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    msg = db.query(ChatMessage).filter(ChatMessage.id == message_id).first()
    if not msg:
        raise HTTPException(status_code=404, detail="Xabar topilmadi")
    if current_user.role != "superadmin":
        raise HTTPException(
            status_code=403, detail="Faqat superadmin xabarni o'chira oladi"
        )
    if msg.sender_id != current_user.id:
        raise HTTPException(
            status_code=403, detail="Faqat o'z xabaringizni o'chirishingiz mumkin"
        )

    db.delete(msg)
    db.commit()
    return {"status": "success"}


class MonitoringPairOut(BaseModel):
    admin_id: int
    admin_name: str
    assistant_id: int
    assistant_name: str
    last_message: Optional[str] = None
    last_message_time: Optional[datetime] = None


@router.get("/monitoring/pairs", response_model=List[MonitoringPairOut])
def get_monitoring_pairs(
    current_user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    if current_user.role != "superadmin":
        raise HTTPException(status_code=403, detail="Not authorized")

    assistants = (
        db.query(User)
        .filter(
            User.role == "field_assistant",
            User.supervisor_id.isnot(None),
            _active_user_filter(),
        )
        .all()
    )

    results = []
    for ast in assistants:
        admin = (
            db.query(User)
            .filter(User.id == ast.supervisor_id, _active_user_filter())
            .first()
        )
        if not admin:
            continue

        last_msg = (
            db.query(ChatMessage)
            .filter(
                (
                    (ChatMessage.sender_id == admin.id)
                    & (ChatMessage.recipient_id == ast.id)
                )
                | (
                    (ChatMessage.sender_id == ast.id)
                    & (ChatMessage.recipient_id == admin.id)
                )
            )
            .order_by(ChatMessage.created_at.desc())
            .first()
        )

        results.append(
            {
                "admin_id": admin.id,
                "admin_name": admin.name,
                "assistant_id": ast.id,
                "assistant_name": ast.name,
                "last_message": last_msg.content if last_msg else None,
                "last_message_time": last_msg.created_at if last_msg else None,
            }
        )

    results.sort(
        key=lambda x: x["last_message_time"].timestamp()
        if x["last_message_time"]
        else 0,
        reverse=True,
    )
    return results


@router.get("/monitoring/history/{admin_id}/{assistant_id}", response_model=List[ChatMessageOut])
def get_monitoring_history(
    admin_id: int,
    assistant_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "superadmin":
        raise HTTPException(status_code=403, detail="Not authorized")

    messages = (
        db.query(ChatMessage)
        .filter(
            (
                (ChatMessage.sender_id == admin_id)
                & (ChatMessage.recipient_id == assistant_id)
            )
            | (
                (ChatMessage.sender_id == assistant_id)
                & (ChatMessage.recipient_id == admin_id)
            )
        )
        .order_by(ChatMessage.created_at.asc())
        .all()
    )

    return _hydrate_messages(db, messages)

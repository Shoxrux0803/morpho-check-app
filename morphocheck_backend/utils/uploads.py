from io import BytesIO
from zipfile import BadZipFile, ZipFile

from fastapi import HTTPException, UploadFile

MAX_EXCEL_BYTES = 10 * 1024 * 1024
MAX_EXPANDED_BYTES = 100 * 1024 * 1024


async def read_excel_upload(file: UploadFile) -> bytes:
    if not (file.filename or "").lower().endswith(".xlsx"):
        raise HTTPException(400, "Faqat .xlsx fayl qabul qilinadi")
    content = await file.read(MAX_EXCEL_BYTES + 1)
    if len(content) > MAX_EXCEL_BYTES:
        raise HTTPException(413, "Fayl hajmi 10 MB dan oshmasligi kerak")
    if not content:
        raise HTTPException(400, "Bo'sh fayl yuklanmaydi")
    try:
        with ZipFile(BytesIO(content)) as archive:
            members = archive.infolist()
            if (
                len(members) > 10000
                or sum(item.file_size for item in members) > MAX_EXPANDED_BYTES
            ):
                raise HTTPException(413, "Excel arxivining ochilgan hajmi juda katta")
    except BadZipFile:
        raise HTTPException(400, "Excel fayl formati noto'g'ri")
    return content

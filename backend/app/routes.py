import os
import re
import shutil
from typing import List
from uuid import uuid4

import fitz
import pytesseract
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from PIL import Image
from sqlalchemy import func
from sqlalchemy.orm import Session

from . import models, schemas
from .database import get_db

router = APIRouter(prefix="/expenses", tags=["P-Card Packets"])

UPLOAD_DIR = "uploads"

ALLOWED_STATUSES = [
    "Draft",
    "Missing Docs",
    "Ready for Packet Creation",
    "Packet Created",
    "Sent to Business Office",
    "Complete",
]

ARCHIVE_STATUSES = [
    "Sent to Business Office",
    "Complete",
]

DOCUMENT_TYPES = [
    "Receipt",
    "Attendee List",
    "Invite/Event Details",
    "Approval",
    "Other",
]

ALLOWED_CONTENT_TYPES = [
    "application/pdf",
    "image/png",
    "image/jpeg",
    "image/jpg",
    "text/plain",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]


def normalize_duplicate_value(value):
    if value is None:
        return ""

    if isinstance(value, str):
        return " ".join(value.strip().lower().split())

    return value


def duplicate_key(expense: models.ExpensePacket) -> tuple:
    return (
        normalize_duplicate_value(expense.purchase_date),
        normalize_duplicate_value(expense.vendor_name),
        round(expense.amount or 0, 2),
        normalize_duplicate_value(expense.location),
        normalize_duplicate_value(expense.requester_name),
        normalize_duplicate_value(expense.cardholder_name),
        normalize_duplicate_value(expense.department),
        normalize_duplicate_value(expense.budget_code),
        normalize_duplicate_value(expense.event_name),
        normalize_duplicate_value(expense.budget_holder_information),
        normalize_duplicate_value(expense.department_approval),
        normalize_duplicate_value(expense.attendees_required),
        normalize_duplicate_value(expense.packet_notes),
    )


def duplicate_counts(expenses: list[models.ExpensePacket]) -> dict:
    counts = {}

    for expense in expenses:
        key = duplicate_key(expense)
        counts[key] = counts.get(key, 0) + 1

    return counts


def build_checklist(expense: models.ExpensePacket) -> dict:
    document_types = {document.document_type for document in expense.documents}
    attendees_not_required = expense.attendees_required == "Not Required"

    checklist_items = {
        "receipt": "Receipt" in document_types,
        "attendees_or_invite": attendees_not_required
        or "Attendee List" in document_types
        or "Invite/Event Details" in document_types,
        "event_details": "Invite/Event Details" in document_types or bool(expense.event_name),
        "approval": "Approval" in document_types or bool(expense.department_approval),
        "budget": bool(expense.budget_code and expense.budget_code.strip()),
    }

    missing_labels = {
        "receipt": "Receipt",
        "attendees_or_invite": "Attendee list or invite",
        "event_details": "Event details",
        "approval": "Department/budget approval",
        "budget": "Budget code",
    }

    missing_items = [
        label for key, label in missing_labels.items() if not checklist_items[key]
    ]

    completed_count = sum(1 for value in checklist_items.values() if value)
    completion_percent = round((completed_count / len(checklist_items)) * 100)

    return {
        **checklist_items,
        "missing_items": missing_items,
        "completion_percent": completion_percent,
    }


def packet_response(
    expense: models.ExpensePacket,
    duplicate_count: int = 1,
) -> dict:
    return {
        "id": expense.id,
        "purchase_date": expense.purchase_date,
        "vendor_name": expense.vendor_name,
        "amount": expense.amount,
        "location": expense.location,
        "requester_name": expense.requester_name,
        "cardholder_name": expense.cardholder_name,
        "department": expense.department,
        "budget_code": expense.budget_code,
        "event_name": expense.event_name,
        "budget_holder_information": expense.budget_holder_information,
        "department_approval": expense.department_approval,
        "attendees_required": expense.attendees_required,
        "packet_notes": expense.packet_notes,
        "status": expense.status,
        "created_at": expense.created_at,
        "checklist": build_checklist(expense),
        "is_duplicate": duplicate_count > 1,
        "duplicate_count": duplicate_count,
        "is_archived": expense.status in ARCHIVE_STATUSES,
    }


def packet_detail_response(expense: models.ExpensePacket) -> dict:
    response = packet_response(expense)
    response["comments"] = expense.comments
    response["status_history"] = expense.status_history
    response["documents"] = expense.documents
    return response


@router.post("/", response_model=schemas.ExpensePacketResponse)
def create_expense_packet(
    expense: schemas.ExpensePacketCreate,
    db: Session = Depends(get_db),
):
    new_expense = models.ExpensePacket(**expense.model_dump())

    db.add(new_expense)
    db.commit()
    db.refresh(new_expense)

    return packet_response(new_expense)


@router.get("/", response_model=List[schemas.ExpensePacketResponse])
def get_expense_packets(
    vendor_name: str | None = None,
    department: str | None = None,
    status: str | None = None,
    budget_code: str | None = None,
    requester_name: str | None = None,
    cardholder_name: str | None = None,
    min_amount: float | None = None,
    max_amount: float | None = None,
    include_archived: bool = False,
    db: Session = Depends(get_db),
):
    query = db.query(models.ExpensePacket)

    if include_archived:
        query = query.filter(models.ExpensePacket.status.in_(ARCHIVE_STATUSES))
    else:
        query = query.filter(models.ExpensePacket.status.notin_(ARCHIVE_STATUSES))

    if vendor_name:
        query = query.filter(models.ExpensePacket.vendor_name.ilike(f"%{vendor_name}%"))

    if department:
        query = query.filter(models.ExpensePacket.department.ilike(f"%{department}%"))

    if status:
        query = query.filter(models.ExpensePacket.status == status)

    if budget_code:
        query = query.filter(models.ExpensePacket.budget_code.ilike(f"%{budget_code}%"))

    if requester_name:
        query = query.filter(
            models.ExpensePacket.requester_name.ilike(f"%{requester_name}%")
        )

    if cardholder_name:
        query = query.filter(
            models.ExpensePacket.cardholder_name.ilike(f"%{cardholder_name}%")
        )

    if min_amount is not None:
        query = query.filter(models.ExpensePacket.amount >= min_amount)

    if max_amount is not None:
        query = query.filter(models.ExpensePacket.amount <= max_amount)

    expenses = query.order_by(models.ExpensePacket.created_at.desc()).all()
    duplicate_count_by_key = duplicate_counts(expenses)

    return [
        packet_response(
            expense,
            duplicate_count=duplicate_count_by_key[duplicate_key(expense)],
        )
        for expense in expenses
    ]


@router.get("/dashboard/summary", response_model=schemas.DashboardSummary)
def get_dashboard_summary(db: Session = Depends(get_db)):
    expenses = db.query(models.ExpensePacket).all()
    total_packets = len(expenses)
    total_spending = sum(expense.amount for expense in expenses)

    def status_count(status: str) -> int:
        return sum(1 for expense in expenses if expense.status == status)

    completion_values = [
        build_checklist(expense)["completion_percent"] for expense in expenses
    ]
    average_completion_percent = (
        round(sum(completion_values) / len(completion_values))
        if completion_values
        else 0
    )

    department_rows = (
        db.query(
            models.ExpensePacket.department,
            func.sum(models.ExpensePacket.amount).label("total_amount"),
        )
        .filter(models.ExpensePacket.department.isnot(None))
        .group_by(models.ExpensePacket.department)
        .all()
    )

    vendor_rows = (
        db.query(
            models.ExpensePacket.vendor_name,
            func.sum(models.ExpensePacket.amount).label("total_amount"),
        )
        .group_by(models.ExpensePacket.vendor_name)
        .all()
    )

    return {
        "total_packets": total_packets,
        "total_spending": total_spending,
        "draft_packets": status_count("Draft"),
        "missing_docs_packets": status_count("Missing Docs"),
        "ready_packets": status_count("Ready for Packet Creation"),
        "packet_created_packets": status_count("Packet Created"),
        "sent_to_business_office_packets": status_count("Sent to Business Office"),
        "complete_packets": status_count("Complete"),
        "average_completion_percent": average_completion_percent,
        "spending_by_department": [
            {"department": row.department, "total_amount": row.total_amount}
            for row in department_rows
        ],
        "spending_by_vendor": [
            {"vendor_name": row.vendor_name, "total_amount": row.total_amount}
            for row in vendor_rows
        ],
    }


@router.get("/{expense_id}", response_model=schemas.ExpensePacketDetailResponse)
def get_expense_packet_by_id(expense_id: int, db: Session = Depends(get_db)):
    expense = (
        db.query(models.ExpensePacket)
        .filter(models.ExpensePacket.id == expense_id)
        .first()
    )

    if not expense:
        raise HTTPException(status_code=404, detail="Expense packet not found")

    return packet_detail_response(expense)


@router.delete("/{expense_id}")
def delete_expense_packet(expense_id: int, db: Session = Depends(get_db)):
    expense = (
        db.query(models.ExpensePacket)
        .filter(models.ExpensePacket.id == expense_id)
        .first()
    )

    if not expense:
        raise HTTPException(status_code=404, detail="Expense packet not found")

    documents = (
        db.query(models.PacketDocument)
        .filter(models.PacketDocument.expense_packet_id == expense_id)
        .all()
    )

    for document in documents:
        if document.file_path and os.path.exists(document.file_path):
            os.remove(document.file_path)
        db.delete(document)

    (
        db.query(models.Comment)
        .filter(models.Comment.expense_packet_id == expense_id)
        .delete()
    )
    (
        db.query(models.StatusHistory)
        .filter(models.StatusHistory.expense_packet_id == expense_id)
        .delete()
    )

    db.delete(expense)
    db.commit()

    return {"message": "Expense packet deleted"}


@router.patch("/{expense_id}/status", response_model=schemas.ExpensePacketResponse)
def update_expense_status(
    expense_id: int,
    status_update: schemas.ExpensePacketStatusUpdate,
    db: Session = Depends(get_db),
):
    expense = (
        db.query(models.ExpensePacket)
        .filter(models.ExpensePacket.id == expense_id)
        .first()
    )

    if not expense:
        raise HTTPException(status_code=404, detail="Expense packet not found")

    if status_update.status not in ALLOWED_STATUSES:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid status. Allowed statuses: {ALLOWED_STATUSES}",
        )

    old_status = expense.status
    new_status = status_update.status

    if old_status == new_status:
        raise HTTPException(
            status_code=400,
            detail="New status is the same as the current status",
        )

    expense.status = new_status

    history_entry = models.StatusHistory(
        expense_packet_id=expense_id,
        old_status=old_status,
        new_status=new_status,
        changed_by=status_update.changed_by,
    )

    db.add(history_entry)
    db.commit()
    db.refresh(expense)

    return packet_response(expense)


@router.post("/{expense_id}/comments", response_model=schemas.CommentResponse)
def add_comment_to_expense(
    expense_id: int,
    comment: schemas.CommentCreate,
    db: Session = Depends(get_db),
):
    expense = (
        db.query(models.ExpensePacket)
        .filter(models.ExpensePacket.id == expense_id)
        .first()
    )

    if not expense:
        raise HTTPException(status_code=404, detail="Expense packet not found")

    new_comment = models.Comment(
        expense_packet_id=expense_id,
        commenter_name=comment.commenter_name,
        message=comment.message,
    )

    db.add(new_comment)
    db.commit()
    db.refresh(new_comment)

    return new_comment


@router.get("/{expense_id}/comments", response_model=List[schemas.CommentResponse])
def get_comments_for_expense(expense_id: int, db: Session = Depends(get_db)):
    expense = (
        db.query(models.ExpensePacket)
        .filter(models.ExpensePacket.id == expense_id)
        .first()
    )

    if not expense:
        raise HTTPException(status_code=404, detail="Expense packet not found")

    return (
        db.query(models.Comment)
        .filter(models.Comment.expense_packet_id == expense_id)
        .order_by(models.Comment.created_at.desc())
        .all()
    )


@router.get(
    "/{expense_id}/status-history",
    response_model=List[schemas.StatusHistoryResponse],
)
def get_status_history_for_expense(
    expense_id: int,
    db: Session = Depends(get_db),
):
    expense = (
        db.query(models.ExpensePacket)
        .filter(models.ExpensePacket.id == expense_id)
        .first()
    )

    if not expense:
        raise HTTPException(status_code=404, detail="Expense packet not found")

    return (
        db.query(models.StatusHistory)
        .filter(models.StatusHistory.expense_packet_id == expense_id)
        .order_by(models.StatusHistory.created_at.desc())
        .all()
    )


def extract_text_from_pdf(file_path: str) -> str:
    text = ""

    with fitz.open(file_path) as pdf:
        for page in pdf:
            text += page.get_text()

    return text.strip()


def extract_text_from_image(file_path: str) -> str:
    image = Image.open(file_path)
    text = pytesseract.image_to_string(image)
    return text.strip()


def extract_receipt_fields(text: str) -> dict:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    extracted_vendor = lines[0] if lines else None

    amount_patterns = [
        r"total[:\s\$]*([0-9]+(?:\.[0-9]{2})?)",
        r"amount[:\s\$]*([0-9]+(?:\.[0-9]{2})?)",
        r"\$([0-9]+(?:\.[0-9]{2})?)",
    ]

    extracted_amount = None

    for pattern in amount_patterns:
        matches = re.findall(pattern, text, flags=re.IGNORECASE)

        if matches:
            amounts = [float(match) for match in matches]
            extracted_amount = max(amounts)
            break

    date_patterns = [
        r"\b\d{2}/\d{2}/\d{4}\b",
        r"\b\d{4}-\d{2}-\d{2}\b",
        r"\b\d{2}-\d{2}-\d{4}\b",
    ]

    extracted_date = None

    for pattern in date_patterns:
        match = re.search(pattern, text)

        if match:
            extracted_date = match.group(0)
            break

    return {
        "extracted_vendor": extracted_vendor,
        "extracted_amount": extracted_amount,
        "extracted_date": extracted_date,
    }


def run_document_extraction(file_path: str, content_type: str) -> dict:
    extracted_text = ""

    try:
        if content_type == "application/pdf":
            extracted_text = extract_text_from_pdf(file_path)
        elif content_type in ["image/png", "image/jpeg", "image/jpg"]:
            extracted_text = extract_text_from_image(file_path)
    except Exception as error:
        print(f"Document extraction failed: {error}")

    extracted_fields = extract_receipt_fields(extracted_text)

    return {
        "extracted_text": extracted_text,
        **extracted_fields,
    }


@router.post("/{expense_id}/documents", response_model=schemas.PacketDocumentResponse)
def upload_packet_document(
    expense_id: int,
    document_type: str = Form(...),
    description: str | None = Form(None),
    uploaded_by: str | None = Form(None),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    expense = (
        db.query(models.ExpensePacket)
        .filter(models.ExpensePacket.id == expense_id)
        .first()
    )

    if not expense:
        raise HTTPException(status_code=404, detail="Expense packet not found")

    if document_type not in DOCUMENT_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid document type. Allowed types: {DOCUMENT_TYPES}",
        )

    if file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Unsupported file type for a packet document",
        )

    os.makedirs(UPLOAD_DIR, exist_ok=True)

    file_extension = os.path.splitext(file.filename)[1]
    stored_filename = f"{uuid4()}{file_extension}"
    file_path = os.path.join(UPLOAD_DIR, stored_filename)

    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    extraction_result = run_document_extraction(file_path, file.content_type)

    document = models.PacketDocument(
        expense_packet_id=expense_id,
        document_type=document_type,
        original_filename=file.filename,
        stored_filename=stored_filename,
        file_path=file_path,
        content_type=file.content_type,
        description=description,
        uploaded_by=uploaded_by,
        extracted_text=extraction_result["extracted_text"],
        extracted_vendor=extraction_result["extracted_vendor"],
        extracted_amount=extraction_result["extracted_amount"],
        extracted_date=extraction_result["extracted_date"],
    )

    db.add(document)
    db.commit()
    db.refresh(document)

    return document


@router.get("/{expense_id}/documents", response_model=List[schemas.PacketDocumentResponse])
def get_documents_for_expense(expense_id: int, db: Session = Depends(get_db)):
    expense = (
        db.query(models.ExpensePacket)
        .filter(models.ExpensePacket.id == expense_id)
        .first()
    )

    if not expense:
        raise HTTPException(status_code=404, detail="Expense packet not found")

    return (
        db.query(models.PacketDocument)
        .filter(models.PacketDocument.expense_packet_id == expense_id)
        .order_by(models.PacketDocument.uploaded_at.desc())
        .all()
    )

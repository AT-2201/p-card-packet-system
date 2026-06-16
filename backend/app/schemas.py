from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel


class CommentCreate(BaseModel):
    commenter_name: str
    message: str


class CommentResponse(BaseModel):
    id: int
    expense_packet_id: int
    commenter_name: str
    message: str
    created_at: datetime

    class Config:
        from_attributes = True


class StatusHistoryResponse(BaseModel):
    id: int
    expense_packet_id: int
    old_status: str
    new_status: str
    changed_by: str
    created_at: datetime

    class Config:
        from_attributes = True


class PacketDocumentResponse(BaseModel):
    id: int
    expense_packet_id: int
    document_type: str
    original_filename: str
    stored_filename: str
    file_path: str
    content_type: str | None
    description: str | None
    uploaded_by: str | None
    extracted_text: str | None
    extracted_vendor: str | None
    extracted_amount: float | None
    extracted_date: str | None
    uploaded_at: datetime

    class Config:
        from_attributes = True


class PacketChecklist(BaseModel):
    receipt: bool
    attendees_or_invite: bool
    event_details: bool
    approval: bool
    budget: bool
    missing_items: List[str]
    completion_percent: int


class ExpensePacketCreate(BaseModel):
    purchase_date: Optional[str] = None
    vendor_name: str
    amount: float
    location: Optional[str] = None
    requester_name: Optional[str] = None
    cardholder_name: Optional[str] = None
    department: Optional[str] = None
    budget_code: str
    event_name: Optional[str] = None
    budget_holder_information: Optional[str] = None
    department_approval: Optional[str] = None
    attendees_required: str = "Required"
    packet_notes: Optional[str] = None


class ExpensePacketResponse(BaseModel):
    id: int
    purchase_date: Optional[str]
    vendor_name: str
    amount: float
    location: Optional[str]
    requester_name: Optional[str]
    cardholder_name: Optional[str]
    department: Optional[str]
    budget_code: str
    event_name: Optional[str]
    budget_holder_information: Optional[str]
    department_approval: Optional[str]
    attendees_required: str
    packet_notes: Optional[str]
    status: str
    created_at: datetime
    checklist: PacketChecklist
    is_duplicate: bool
    duplicate_count: int
    is_archived: bool

    class Config:
        from_attributes = True


class ExpensePacketDetailResponse(ExpensePacketResponse):
    comments: List[CommentResponse] = []
    status_history: List[StatusHistoryResponse] = []
    documents: List[PacketDocumentResponse] = []


class ExpensePacketStatusUpdate(BaseModel):
    status: str
    changed_by: str


class SpendingByDepartment(BaseModel):
    department: str
    total_amount: float


class SpendingByVendor(BaseModel):
    vendor_name: str
    total_amount: float


class DashboardSummary(BaseModel):
    total_packets: int
    total_spending: float
    draft_packets: int
    missing_docs_packets: int
    ready_packets: int
    packet_created_packets: int
    sent_to_business_office_packets: int
    complete_packets: int
    average_completion_percent: int
    spending_by_department: List[SpendingByDepartment]
    spending_by_vendor: List[SpendingByVendor]

from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from datetime import datetime

from .database import Base


class ExpensePacket(Base):
    __tablename__ = "expense_packets"

    id = Column(Integer, primary_key=True, index=True)
    purchase_date = Column(String, nullable=True)
    vendor_name = Column(String, nullable=False)
    amount = Column(Float, nullable=False)
    location = Column(String, nullable=True)
    requester_name = Column(String, nullable=True)
    cardholder_name = Column(String, nullable=True)
    department = Column(String, nullable=True)
    budget_code = Column(String, nullable=False)
    event_name = Column(String, nullable=True)
    budget_holder_information = Column(String, nullable=True)
    department_approval = Column(String, nullable=True)
    attendees_required = Column(String, default="Required")
    packet_notes = Column(String, nullable=True)
    status = Column(String, default="Draft")
    created_at = Column(DateTime, default=datetime.utcnow)

    comments = relationship("Comment", back_populates="expense_packet")
    status_history = relationship("StatusHistory", back_populates="expense_packet")
    documents = relationship("PacketDocument", back_populates="expense_packet")


class Comment(Base):
    __tablename__ = "comments"

    id = Column(Integer, primary_key=True, index=True)
    expense_packet_id = Column(Integer, ForeignKey("expense_packets.id"), nullable=False)
    commenter_name = Column(String, nullable=False)
    message = Column(String, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    expense_packet = relationship("ExpensePacket", back_populates="comments")


class StatusHistory(Base):
    __tablename__ = "status_history"

    id = Column(Integer, primary_key=True, index=True)
    expense_packet_id = Column(Integer, ForeignKey("expense_packets.id"), nullable=False)
    old_status = Column(String, nullable=False)
    new_status = Column(String, nullable=False)
    changed_by = Column(String, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    expense_packet = relationship("ExpensePacket", back_populates="status_history")


class PacketDocument(Base):
    __tablename__ = "packet_documents"

    id = Column(Integer, primary_key=True, index=True)
    expense_packet_id = Column(Integer, ForeignKey("expense_packets.id"), nullable=False)
    document_type = Column(String, nullable=False)
    original_filename = Column(String, nullable=False)
    stored_filename = Column(String, nullable=False)
    file_path = Column(String, nullable=False)
    content_type = Column(String, nullable=True)
    description = Column(String, nullable=True)
    uploaded_by = Column(String, nullable=True)

    extracted_text = Column(String, nullable=True)
    extracted_vendor = Column(String, nullable=True)
    extracted_amount = Column(Float, nullable=True)
    extracted_date = Column(String, nullable=True)

    uploaded_at = Column(DateTime, default=datetime.utcnow)

    expense_packet = relationship("ExpensePacket", back_populates="documents")

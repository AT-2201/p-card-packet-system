# P-Card Packet System

A full-stack app for collecting P-card packet details, required supporting files, approvals, notes, and packet status in one place.

This project is based on a real office aide workflow where managers tracked purchases in Excel, then sent receipts, attendee lists, invites, event details, and approval information through email or shared Drive folders. The goal is to give the person creating P-card packets one workspace per purchase.

## What It Does

- Creates P-card packet records with purchase date, vendor, amount, location, requester, cardholder, department, budget code, event details, approval notes, and packet notes.
- Uploads categorized packet documents:
  - Receipt
  - Attendee List
  - Invite/Event Details
  - Approval
  - Other
- Tracks packet completeness automatically.
- Shows missing required items before a packet is ready.
- Separates packet work into three team workspaces: Events, Marcomm, and Career Services.
- Flags fully duplicated packet entries in the active or archived list.
- Moves packets to the team archive after they are marked Sent to Business Office or Complete.
- Deletes packets when they were created by mistake, including their uploaded files.
- Tracks statuses from draft through business office handoff.
- Stores comments and status history.
- Extracts basic receipt text from PDFs/images and attempts vendor, amount, and date detection.

## Workflow

1. A manager or office aide selects Events, Marcomm, or Career Services.
2. They create a packet with purchase details inside that team workspace.
3. Supporting files are uploaded directly to the packet.
4. The checklist shows whether receipt, attendee/invite, event details, approval, and budget information are present.
5. The packet creator moves the packet through:
   - Draft
   - Missing Docs
   - Ready for Packet Creation
   - Packet Created
   - Sent to Business Office
   - Complete
6. Sent and completed packets leave the active work queue and remain available in the team archive.

## Tech Stack

- Backend: FastAPI, SQLAlchemy, SQLite
- Frontend: React, Vite, Axios
- File/OCR support: PyMuPDF, Pillow, pytesseract

## Run Locally

Backend:

```bash
cd backend
source .venv/bin/activate
python -m uvicorn app.main:app --reload
```

Frontend:

```bash
cd frontend
npm run dev
```

Open the frontend at `http://localhost:5173`.

## Notes

- Uploaded files are stored in `backend/uploads`.
- The app uses a fresh SQLite database named `p_card_packet_system.db`.
- Tesseract must be installed on the machine for image OCR to work.

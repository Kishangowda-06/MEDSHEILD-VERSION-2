# MedShield – AI-powered secure healthcare platform

A working implementation of the MedShield project report: four separate portals (patient, doctor,
hospital/laboratory staff, administrator) with consent-based record sharing, an encrypted medical vault,
SHA-256 tamper detection, a hash-chained audit log, Isolation-Forest anomaly alerts and a multilingual
(English / हिन्दी / ಕನ್ನಡ) healthcare companion.

**There are no demo accounts and no seeded data.** The first administrator is created on first start
with a one-time setup code.

## Run it

```bash
./run.sh          # Linux / macOS            (Windows: run.bat)
```
Open http://localhost:8000. The terminal prints a **one-time setup code**. Go to
**Administrator → Create first administrator**, enter the code and make your admin account.
The setup page closes permanently once an administrator exists.

Uses a local SQLite file by default. For **PostgreSQL** (as in the report):
```bash
docker compose up --build        # app on :8000 with PostgreSQL 16
# or set DATABASE_URL=postgresql://user:pass@host:5432/db before ./run.sh
```
Dev mode with hot reload: `cd frontend && npm install && npm run dev` (port 5173, proxies `/api` to :8000).
The prebuilt frontend is already in `backend/static`; rebuild with `cd frontend && npm run build` then copy `dist/` to `backend/static/`.

## How access works
| Portal | Sign-in URL | Register |
|---|---|---|
| Patient | `/patient/login` | `/patient/register` (instant) |
| Doctor | `/doctor/login` | `/doctor/register` – name + **licence ID**, then **admin must verify** |
| Hospital / lab staff | `/staff/login` | `/staff/register` – name + **staff ID**, then **admin must verify** |
| Administrator | `/admin/login` | first admin via `/admin/setup`; more admins from inside the admin portal |

* Each login page accepts **only its own role** – a doctor's valid password is refused on the patient/admin page.
* **Unverified doctors/staff** can sign in only to a "verification required" screen. The server refuses all their actions,
  and they are **invisible to patients**. Admin sees name, licence/staff ID, specialty, hospital before approving or rejecting (reason required).
* Patients find doctors by **name, MedShield doctor ID (MS-D-…) or licence ID**. Only verified doctors are listed.
* Doctors/staff reach a patient only with the patient's **MedShield ID + full name** (both must match).
* **Doctor → records:** request (purpose, duration) → patient picks *exactly which documents* and for how long → access expires or can be revoked at once.
* **Staff → upload report:** request → patient approves → one upload within the window.
* Administrators can verify people and watch security, but **cannot read medical documents**.

## Security design (maps to the report)
* Role-based access + **zero-trust**: every call re-reads the user's role/status/session from the database; ownership/consent re-checked per document.
* Passwords: scrypt with per-user salt, 10+ chars with letters+digits, lock-out after 5 failures (15 min), logout/password change/suspension revoke all tokens.
* Documents: Fernet (AES-128-CBC + HMAC) encryption at rest; **SHA-256** of the original taken at upload and re-checked on every open; mismatch blocks release and alerts the admin. Uploads validated by extension *and* file signature, 10 MB limit.
* Audit log: append-only **hash chain**; admin can verify no row was edited. Patients see who accessed their records.
* AI monitoring: Isolation Forest over per-hour access features (accesses, distinct patients, blocked attempts, off-hours, MB). Alerts include reasons. **It never grants or blocks access.** Baseline is a *synthetic* model of normal behaviour – validate on authorised real data before real deployment (Admin → Security alerts → *Evaluate model*).
* Companion: offline glossary + app guidance in 3 languages; refuses diagnosis/dose questions and shows a safety message. "Explain terms" scans text/PDF documents you are allowed to open.

## Configuration (environment variables, all optional)
`DATABASE_URL`, `MEDSHIELD_DATA_DIR`, `MEDSHIELD_SETUP_CODE`, `MEDSHIELD_JWT_SECRET`, `MEDSHIELD_FILE_KEY`, `MEDSHIELD_TZ_OFFSET_MIN` (default 330 = IST), `MEDSHIELD_TOKEN_MINUTES`, `MEDSHIELD_MAX_UPLOAD_MB`.
Keys are generated on first start into `backend/data/keys.json`. **Back up `backend/data/` (keys + encrypted vault): without the key, stored documents cannot be decrypted.**

## Tests
`cd backend && python -m pytest -q` – 23 tests covering role-separated login, doctor verification, consent/expiry/revoke,
cross-patient isolation, tamper detection, appointment conflicts, audit-chain tampering, AI alerts, lock-out.

## Before real-world use
This is a prototype for the project. Put it behind HTTPS (reverse proxy), set your own `MEDSHIELD_FILE_KEY`/`MEDSHIELD_JWT_SECRET`, add email/SMS password reset, and complete a privacy/security review (e.g. against OWASP ASVS) before handling real patient data.

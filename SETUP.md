# Attendance check-in — setup guide

This project now has **three parts** that work together:

| File | Who uses it | Purpose |
|------|-------------|---------|
| `index.html` | Organizer (office) | Generate a QR code per customer. The QR encodes the **Bib No.** so it can be scanned at the event. Also saves the participant list to a local CSV. |
| `scanner.html` | Event staff (phones) | Scan customers' QR codes to check them in. Works offline and syncs when a connection is available. |
| `apps-script/Code.gs` | (runs in Google) | Receives scans and appends them to a Google Sheet — your shared record of who attended. |

Data flow: **Generate QR → customer keeps it → staff scan at the event → scan syncs to your Google Sheet.**

---

## Step 1 — Set up the Google Sheet backend

1. Create a new Google Sheet (this becomes your attendance record).
2. **Extensions → Apps Script**. Delete the sample code.
3. Paste the contents of [`apps-script/Code.gs`](apps-script/Code.gs).
4. Change the line `const SECRET = 'CHANGE_ME';` to your own private phrase. Remember it.
5. **Deploy → New deployment → select type "Web app"**:
   - **Execute as:** Me
   - **Who has access:** Anyone
6. Click **Deploy**, authorize when prompted, and **copy the Web app URL** (it ends in `/exec`).

> When you edit `Code.gs` later, use **Deploy → Manage deployments → Edit (pencil) → Version: New version** so the URL serves your latest code.

## Step 2 — Host the scanner (recommended)

For the phone camera and full offline support to work reliably, serve `scanner.html` over **HTTPS**. The easiest free option is **GitHub Pages**:

1. Push this repo to GitHub.
2. **Settings → Pages → Deploy from branch → `main` / root.**
3. Your scanner will be at `https://<user>.github.io/<repo>/scanner.html`.

(You *can* open `scanner.html` directly from disk on a desktop, but phone camera access generally requires HTTPS.)

## Step 3 — Configure the scanner

1. Open `scanner.html` on each staff phone.
2. Tap **Settings** and enter:
   - **Web App URL:** the `/exec` URL from Step 1.
   - **Shared secret:** the exact phrase you set as `SECRET` in `Code.gs`.
3. Tap **Save**. (These are stored on the device, so each phone is set up once.)

## Step 4 — Generate the codes

1. Open `index.html`.
2. On the **Text** tab, fill in **Bib No.**, **Name**, **Category** (Time/Description optional).
3. **Generate QR Code** → download/print it for the customer.
   - The Bib No. is encoded inside the QR; the participant list is also saved to your local CSV via **Save to file…**.

## Step 5 — At the event

1. Staff open the hosted `scanner.html`, tap **Start camera**, and scan each customer's QR.
2. Each scan shows **Checked in** (green) or **Already scanned / Already checked in** (amber for duplicates).
3. Scans queue on the phone and **sync automatically** whenever there's a connection — spotty Wi-Fi won't lose anything. The **"Waiting to sync"** counter shows the backlog; **Sync now** forces a retry.
4. Every synced scan appears as a row in your Google Sheet.

---

## How duplicates are handled
- **Same phone:** re-scanning a bib shows "Already scanned" immediately (no duplicate row).
- **Different phones:** the Apps Script rejects a Bib No. that's already in the Sheet, so a customer can't be checked in twice even across devices.

## Notes / limits
- The QR encodes `ATND1|bib|name|category|time|description`. Only the scanner app understands this; a customer scanning their own code with a generic app sees that raw text.
- The scanner needs `BarcodeDetector` (built into Chrome/Android) or falls back to the bundled **jsQR** library. Load the page once while online so jsQR is cached for offline use.
- The Apps Script deployment must be **"Who has access: Anyone"** for the scanner's requests to be accepted.

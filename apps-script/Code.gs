/**
 * Attendance check-in backend (Google Apps Script)
 * -------------------------------------------------
 * Receives scans from scanner.html and appends them to a Google Sheet,
 * rejecting duplicate Bib Nos. server-side so nobody is checked in twice
 * (even from different devices).
 *
 * SETUP (one time):
 *   1. Create a new Google Sheet. Note nothing else — the script creates
 *      the "Scans" tab automatically on first use.
 *   2. Extensions > Apps Script. Delete any sample code, paste this file.
 *   3. Change SECRET below to your own private phrase, and put the SAME
 *      phrase into the scanner app's settings.
 *   4. Deploy > New deployment > type "Web app".
 *        - Execute as: Me
 *        - Who has access: Anyone
 *      Copy the /exec Web app URL and paste it into the scanner settings.
 *   5. When you change this code later, Deploy > Manage deployments > Edit
 *      > Version: New version, so the URL serves the latest code.
 */

// CHANGE THIS to a private phrase shared only with your scanner app.
const SECRET = 'CHANGE_ME';

const SHEET_NAME = 'Scans';
const HEADERS = ['Scanned At', 'Bib No.', 'Name', 'Category', 'Device', 'Scan ID', 'Server Received'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000); // serialize writes so duplicate checks are reliable
  } catch (err) {
    return json({ ok: false, error: 'busy' });
  }
  try {
    const body = JSON.parse(e.postData.contents);
    if (body.secret !== SECRET) return json({ ok: false, error: 'unauthorized' });

    const scans = Array.isArray(body.scans) ? body.scans : [body];
    const sheet = getSheet();
    const checkedIn = getCheckedInBibs(sheet);
    const results = [];

    scans.forEach(function (s) {
      const bib = String(s.bib == null ? '' : s.bib).trim();
      const id = s.id || '';
      if (!bib) { results.push({ id: id, status: 'error', reason: 'missing bib' }); return; }
      if (checkedIn.has(bib)) { results.push({ id: id, bib: bib, status: 'duplicate' }); return; }
      sheet.appendRow([
        s.scannedAt ? new Date(s.scannedAt) : new Date(),
        bib,
        s.name || '',
        s.category || '',
        s.device || '',
        id,
        new Date()
      ]);
      checkedIn.add(bib);
      results.push({ id: id, bib: bib, status: 'ok' });
    });

    return json({ ok: true, results: results, total: checkedIn.size });
  } catch (err) {
    return json({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  // Simple health/summary endpoint. ?secret=... required to see the count.
  const sheet = getSheet();
  const count = Math.max(0, sheet.getLastRow() - 1);
  const authed = e && e.parameter && e.parameter.secret === SECRET;
  return json({ ok: true, count: authed ? count : undefined });
}

function getSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function getCheckedInBibs(sheet) {
  const last = sheet.getLastRow();
  const set = new Set();
  if (last < 2) return set;
  const bibs = sheet.getRange(2, 2, last - 1, 1).getValues(); // column B = Bib No.
  bibs.forEach(function (row) {
    const b = String(row[0]).trim();
    if (b) set.add(b);
  });
  return set;
}

function json(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

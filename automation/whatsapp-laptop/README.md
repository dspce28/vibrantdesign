# Google Sheet flag → WhatsApp from the laptop

Type `Send` in a row's **Flag** column and this program, running on a Windows
laptop, sends that row a WhatsApp message from your own linked account, then
sets Flag to `Sent` (or `Failed`).

## One-time setup

1. **Sheet** — header row needs `Name`, `Phone`, `Flag`. An optional `Message`
   column overrides the default text for that row (`{name}` is replaced).
2. **Apps Script** — in the sheet: Extensions > Apps Script, paste `Code.gs`,
   set `TOKEN` (any long random string) and `SHEET_NAME`. Then Deploy > New
   deployment > Web app, *Execute as: Me*, *Who has access: Anyone*. Copy the
   web app URL.
3. **Laptop** — install [Node.js LTS](https://nodejs.org), copy this folder to
   the laptop, copy `config.example.json` to `config.json`, and fill in the web
   app URL and the same token.
4. Double-click `start.bat`. A WhatsApp Web window opens; the first time, scan
   the QR code shown in the black window (phone: Settings > Linked devices).

## Notes

- Only works while the laptop is on and the window is open.
- Rows are checked every `pollSeconds` (default 30).
- 10-digit numbers get `defaultCountryCode` (91) prefixed.
- WhatsApp does not officially support automated sending from personal
  accounts. Keep volume low and message only people who expect to hear from you.

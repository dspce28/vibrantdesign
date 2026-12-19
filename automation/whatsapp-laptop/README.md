# Google Sheet flag → WhatsApp from the laptop

When a lead's **Status** is set to `No Response`, this program, running on a
Windows laptop, sends that lead a WhatsApp message from your own linked account
and records `Sent` or `Failed` in a **WhatsApp Status** column. The Status
column itself is never changed.

## One-time setup

1. **Sheet** — uses the existing `Name`, `Contact Number` and `Status` columns.
2. **Apps Script** — in the sheet: Extensions > Apps Script, paste `Code.gs`,
   set `TOKEN` (any long random string) and `SHEET_NAME` (the tab name).
   Run `setup` once from the editor: on an empty tab it writes the header row;
   it adds the `WhatsApp Status` column and
   marks leads that are *already* `No Response` as `Skipped`, so old leads are
   not all messaged at once. Then Deploy > New deployment > Web app,
   *Execute as: Me*, *Who has access: Anyone*. Copy the web app URL.
3. **Laptop** — install [Node.js LTS](https://nodejs.org), copy this folder to
   the laptop, copy `config.example.json` to `config.json`, and fill in the web
   app URL and the same token.
4. Double-click `start.bat`. A WhatsApp Web window opens; the first time, scan
   the QR code shown in the black window (phone: Settings > Linked devices).

## Tracking and dashboard

After a message is sent, the sender keeps checking it (every `trackSeconds`,
default 120) and writes the outcome to the **WhatsApp Delivery** column:

| Value | Meaning |
|---|---|
| Sent | One tick, too early to tell |
| Not received | Still one tick after `notReceivedAfterMinutes` (30) |
| Received | Two grey ticks, inside the waiting period |
| Read | Blue ticks, inside the waiting period |
| Ignored | Delivered or read, no reply after `ignoreAfterHours` (24) |
| Replied | The lead wrote back; their text is in **WhatsApp Reply** |

Unanswered messages are checked for `trackDays` (7). Messages sent before
tracking was added are found by phone number and tracked too. Read status
depends on the lead having read receipts switched on. Do not edit the
**WhatsApp Msg ID** column; it is how a message is matched to its row.

The **Dashboard** tab counts leads per outcome with formulas over these
columns and lists replies to follow up.

## Notes

- Uses the Chrome or Edge already installed on the laptop.
- Only works while the laptop is on and the window is open.
- Rows are checked every `pollSeconds` (default 30).
- To message a skipped or failed lead, clear its `WhatsApp Status` cell.
- 10-digit numbers get `defaultCountryCode` (91) prefixed.
- WhatsApp does not officially support automated sending from personal
  accounts. Keep volume low and message only people who expect to hear from you.

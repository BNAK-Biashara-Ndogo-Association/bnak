# Add Daraja M-Pesa payments

## What changes
- Add **Pay with M-Pesa** to the existing membership registration and paid-event registration flows.
- Send an STK Push to the applicant’s phone for the exact server-selected membership package or event category fee.
- Keep applications and registrations pending until a real Daraja result confirms payment; free events remain unchanged.
- Show clear pending, paid, cancelled and failed states without exposing payment records publicly.
- Record successful M-Pesa receipt references in the existing administration records.

## Technical work
- Add a private payment table linked to membership applications or event registrations, with owner/admin-only read access and service-only writes.
- Add authenticated membership-payment and validated public event-payment server functions; all amounts and target records are read server-side.
- Add a protected Daraja callback endpoint using a per-payment callback token, payload validation and Daraja transaction verification before marking anything paid.
- Store Daraja credentials only in server secrets. Support sandbox first using the confirmed Paybill `CustomerPayBillOnline` transaction type.
- Add focused tests for fee selection, callback validation, payment transitions and duplicate callbacks; run the existing suite and preview checks.

## Activation boundary
Live STK Push requires the Daraja consumer key, consumer secret, passkey, shortcode and environment. Until those are supplied, the existing no-payment confirmation remains and no successful payment is simulated.

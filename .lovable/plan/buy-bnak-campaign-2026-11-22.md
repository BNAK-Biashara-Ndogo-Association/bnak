# BUY BNAK campaign

## What members and visitors will see
- A welcoming BUY BNAK – SUPPORT LOCAL, GROW KENYA campaign section and public information page for members and non-members, with no business directory.
- A BUY BNAK link in the existing signed-in account dashboard.
- A protected member poster studio that automatically uses the saved registration’s business name and BNAK-M number. As confirmed by the user, every submitted registration can generate posters immediately; this does not imply payment, verification or activation.
- Automatic poster preview with the existing BNAK seal, blue/green/red branding, all requested campaign wording, business name and a unique QR code.
- Print-ready A4 and square window-sticker PDFs, a downloadable PNG, WhatsApp sharing and native sharing to other available platforms.
- An individual public member campaign profile reached only by its QR/member-number link, showing campaign-safe business details only; no search, directory or verification claim.

## Technical approach
- Reuse the existing account, membership, layout and design tokens.
- Add authenticated server reads limited to the signed-in owner’s saved membership registration.
- Add a narrowly scoped public profile function returning only business name and member number for a saved registration; never expose contact, KYC or document fields.
- Generate high-resolution images and PDFs in the browser from the returned member data, with no manual editing and no new payment or messaging integration.
- Add focused tests for owner-only access, safe business-name fallback, campaign URLs and downloads; then verify generation, preview, PDF/PNG downloads, QR destination, sharing controls and mobile layout in a real browser with a registered test member.

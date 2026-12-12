# Chrome Web Store Listing — Thumbnail Studio for YouTube

> Last Updated: 2026-12-12

## Store Listing

**Extension Name** [REQUIRED]
Thumbnail Studio for YouTube

*(Vietnamese locale: Thumbnail Studio cho YouTube)*

**Short Description** [REQUIRED]
Edit and bulk-update video thumbnails right inside YouTube Studio with custom text, episode badges, templates, and live previews.

*(128 characters — within 132-character limit)*

*(Vietnamese short description — 126 characters)*
Chỉnh sửa & cập nhật hàng loạt thumbnail ngay trên YouTube Studio với chữ tiếng Việt, số tập, template và xem trước trực tiếp.

**Detailed Description** [REQUIRED]
Design, customize, and update YouTube video thumbnails directly inside YouTube Studio without switching to external design apps or setting up API keys.

Key Features:
- Edit directly inside YouTube Studio: Click the Edit button on any video row in Channel Content or on the Video Details page to open a full 1280×720 thumbnail editor right where you work.
- Bulk update entire video series: Select multiple videos in Channel Content to apply one shared template across your playlist or course. Automatically fill each video's title, trimmed short title, series name, and auto-incrementing episode numbers (01, 02, 03...), with full per-video text overrides and order reversal.
- Flexible backgrounds and layers: Start from your video's existing thumbnail or switch to a custom uploaded image, solid color, or gradient with an adjustable dark overlay. Add bold headlines, episode pill badges, accent shapes, and logos (upload or paste directly from your clipboard).
- Live YouTube feed previews and timestamp safe-zone: Check text readability at real Desktop Feed and Mobile sizes, and toggle the bottom-right timestamp guide so video durations never cover your text.
- Reusable templates and editable history: Save your own custom templates, back them up or share them via JSON export/import, and reopen previously edited videos with all text and badge layers preserved for quick fixes.
- Ready to use immediately: Works directly with your signed-in YouTube Studio session—no account registration, no Google Cloud setup, and no API quotas. Available in both English and Vietnamese.

How to Use:
1. Open YouTube Studio and go to your Channel Content video list.
2. Click Edit on any video thumbnail to customize a single video, or check multiple videos and click Bulk Edit Thumbnails at the bottom of the screen.
3. Add text, episode badges, shapes, or logos, preview how it looks in YouTube Desktop and Mobile feeds, and click Save to YouTube (or Download to save a 1280×720 image to your computer).

Privacy First:
All thumbnail editing, templates, and saved layer designs stay completely on your device. This extension collects no personal data, includes no analytics or tracking, and never transmits your content to external third-party servers.

Support & Creator:
Created by Đỗ Tấn Thành (Lập trình FullStack) — https://www.youtube.com/@laptrinhfullstack

**Category** [REQUIRED]
Productivity

**Single Purpose** [REQUIRED]
Design, customize, and update video thumbnails directly inside YouTube Studio for single videos or selected batches.

**Primary Language** [REQUIRED]
English (with full Vietnamese localization included)

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon [REQUIRED] | 128×128 PNG | ✅ Ready | `public/icons/icon-128.png` |
| Screenshot 1 [REQUIRED] | 1280×800 or 640×400 | ⬜ Not created | `store-assets/screenshot-1-editor.png` |
| Screenshot 2 [RECOMMENDED] | 1280×800 or 640×400 | ⬜ Not created | `store-assets/screenshot-2-studio-integration.png` |
| Screenshot 3 [RECOMMENDED] | 1280×800 or 640×400 | ⬜ Not created | `store-assets/screenshot-3-bulk-mode.png` |
| Screenshot 4 | 1280×800 or 640×400 | ⬜ Not created | `store-assets/screenshot-4-templates.png` |
| Small Promo Tile [RECOMMENDED] | 440×280 | ⬜ Not created | `store-assets/promo-small-440x280.png` |

### Screenshot Notes
- **Screenshot 1 (1280×800)**: Full editor open over YouTube Studio showing a video thumbnail with bold title text, episode badge, timestamp safe-zone overlay, and live Desktop + Mobile previews at the bottom.
- **Screenshot 2 (1280×800)**: YouTube Studio Channel Content video list showing the inline Edit buttons on video thumbnails and the bottom Bulk Edit Thumbnails bar when multiple videos are checked.
- **Screenshot 3 (1280×800)**: Bulk Edit mode displaying multiple videos in a series with auto-incrementing episode badges (`#01`, `#02`, `#03`) and per-video text override panel.
- **Screenshot 4 (1280×800)**: Template Library modal showing saved custom templates and JSON export/import controls.

## Permissions Justification

| Permission | Type | Justification |
|------------|------|---------------|
| `storage` | permissions | Stores the user's selected interface language (English or Vietnamese) locally on their device so the preference persists across sessions. |
| `unlimitedStorage` | permissions | Allows users to save reusable thumbnail templates, embedded custom logos/backgrounds, and per-video editable layer designs locally in the browser without hitting default storage caps. |
| `https://studio.youtube.com/*` | host_permissions | Adds thumbnail edit buttons on YouTube Studio video lists and video detail pages, opens the in-page thumbnail editor overlay, and uploads the user's finished thumbnail directly to YouTube Studio when the user clicks Save to YouTube. |
| `https://i.ytimg.com/*` | host_permissions | Fetches the user's existing YouTube video thumbnail image cleanly into the editor canvas so they can edit on top of their current thumbnail without cross-origin restrictions. |
| `https://i9.ytimg.com/*` | host_permissions | Fetches existing video thumbnails served from YouTube's secondary thumbnail CDN (`i9.ytimg.com`) for newly uploaded or unlisted videos. |

## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** No

| Data Type | Collected? | Transmitted Off-Device? | Purpose | Shared with Third Parties? |
|-----------|-----------|------------------------|---------|---------------------------|
| Personally identifiable info | No | No | N/A | No |
| Health info | No | No | N/A | No |
| Financial info | No | No | N/A | No |
| Authentication info | No | No | N/A | No |
| Personal communications | No | No | N/A | No |
| Location | No | No | N/A | No |
| Web history | No | No | N/A | No |
| User activity | No | No | N/A | No |
| Website content | No | No | N/A | No |

### Data Use Certification
- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

## Privacy Policy

**Privacy Policy URL** [REQUIRED]
`https://<your-github-username>.github.io/<your-repo-name>/privacy-policy.html`

*(Ready-to-publish standalone Privacy Policy file created at `docs/privacy-policy.html` — enable GitHub Pages on `/docs` folder and paste the live URL into Chrome Web Store Developer Dashboard before submitting.)*

## Distribution

**Visibility**: Public
**Regions**: All regions

## Developer Info

**Publisher Name** [REQUIRED]
Đỗ Tấn Thành (Lập trình FullStack)

**Contact Email** [REQUIRED]
`dotanthanhvlog@gmail.com` *(verify & update if you prefer a different public support email)*

**Support URL / Email** [RECOMMENDED]
`https://www.youtube.com/@laptrinhfullstack`

**Homepage URL** [RECOMMENDED]
`https://www.youtube.com/@laptrinhfullstack`

## Version History

| Version | Date | Changes | Status |
|---------|------|---------|--------|
| 1.0.0 | 2026-12-12 | Initial public Chrome Web Store release: zero-OAuth YouTube Studio session uploader, single & bulk thumbnail editor, EN/VI bilingual interface, live YouTube previews, timestamp safe-zone, and local template library. | Draft |

## Review Notes

### Known Issues / Limitations
- Custom thumbnails require the creator's YouTube channel to have phone verification enabled in YouTube Studio (standard YouTube requirement).
- Updating thumbnails in Bulk Mode opens each selected video's YouTube Studio edit page sequentially in a background tab and closes it automatically once YouTube Studio finishes saving.
- All JavaScript and fonts are bundled locally inside the extension package—zero remotely hosted code is executed.

### Rejection History
*(None yet)*

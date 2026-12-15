# Workplace photographs for empty / waiting / success screens

Checked: 2026-12-14 (all page reads and HTTP checks on this date).

## Question

Which 14 to 16 high-resolution, freely licensed, contemporary professional photographs (African / Kenyan workplaces first,
neutral modern offices second) can be used for the empty, waiting and success screens of "Wazo", across six themes:
team celebrating, planning at whiteboard/sticky notes, engineers on a construction site, laptop with dashboard, workshop /
meeting around a table, handshake / partnership?

## Short answer

16 photographs are listed below (plus alternates), all verified on 2026-12-14 to return `HTTP/1.1 200 OK` with
`Content-Type: image/jpeg` for the direct URL given, at a long edge of at least 2400 px (the served pixel size was read
from the JPEG header). 14 are on Pexels (Pexels Licence), 2 on Unsplash (Unsplash Licence). Wikimedia Commons was
searched but yielded nothing better (see caveats). No Kenyan-office photographs of team scenes were found; the
Kenyan-origin items are the Nairobi construction scaffolding photo (Pexels) and two Nairobi handshake photos by Cytonn
Photography (Unsplash). Most "African workplace" photos are Nigerian (Lagos). Nothing was downloaded into the repo; no
git command was run.

Download URL patterns that were verified:
- Pexels: `https://images.pexels.com/photos/<ID>/pexels-photo-<ID>.jpeg?auto=compress&w=2400`
- Unsplash: `https://images.unsplash.com/photo-<ID>?w=2400`

## Photo table

"Size (page)" is the original pixel size stated on the Pexels photo page. Unsplash pages do not state pixel dimensions;
the size shown is what the CDN served for `w=2400` (the CDN also served `w=8000`, so the true original is at least 2400
wide, but the page does not state it). Licence for every Pexels row: Pexels Licence (https://www.pexels.com/license/).
Licence for the Unsplash rows: Unsplash Licence (https://unsplash.com/license).

| # | Slug | Theme | Direct URL | Source page | Author | Title (as on page) | Size (page) | Scene (plain description) |
|---|---|---|---|---|---|---|---|---|
| 1 | `celebrate-lagos-high-five` | 1 celebrate | https://images.pexels.com/photos/30688597/pexels-photo-30688597.jpeg?auto=compress&w=2400 | https://www.pexels.com/photo/collaborative-office-team-high-fiving-in-lagos-30688597/ | Ninthgrid | Collaborative Office Team High-Fiving in Lagos | 4080x2720 | Two people high-five while a third holds a laptop, in a bright office. |
| 2 | `celebrate-office-huddle` | 1 celebrate | https://images.pexels.com/photos/9489089/pexels-photo-9489089.jpeg?auto=compress&w=2400 | https://www.pexels.com/photo/coworkers-having-a-huddle-9489089/ | Monstera Production | Coworkers having a Huddle | 5556x3704 | Four colleagues at a meeting table join in a group high-five. |
| 3 | `planning-sticky-notes-glass-wall` | 2 planning | https://images.pexels.com/photos/9301872/pexels-photo-9301872.jpeg?auto=compress&w=2400 | https://www.pexels.com/photo/colleagues-looking-at-sticky-notes-9301872/ | Mikhail Nilov | Colleagues Looking at Sticky Notes | 5667x3778 | A mixed group discusses sticky notes on a glass wall in an office. |
| 4 | `planning-whiteboard-kanban` | 2 planning (portrait) | https://images.pexels.com/photos/7710088/pexels-photo-7710088.jpeg?auto=compress&w=2400 | https://www.pexels.com/photo/man-in-a-blue-shirt-pointing-to-a-whiteboard-with-sticky-notes-7710088/ | Alena Darmel | Man in a Blue Shirt Pointing to a Whiteboard with Sticky Notes | 3126x4689 | A man places yellow and green sticky notes on a flip-chart board headed "Marketing". |
| 5 | `site-blueprints-safety-vests` | 3 site | https://images.pexels.com/photos/41353498/pexels-photo-41353498.jpeg?auto=compress&w=2400 | https://www.pexels.com/photo/construction-team-reviewing-blueprints-on-site-41353498/ | Taiwo Samson | Construction team reviewing blueprints on site | 9504x5344 | Four workers in hard hats and hi-vis vests look at plans at a building under construction. |
| 6 | `site-nairobi-scaffolding` | 3 site | https://images.pexels.com/photos/30661413/pexels-photo-30661413.jpeg?auto=compress&w=2400 | https://www.pexels.com/photo/construction-workers-on-scaffolding-in-nairobi-30661413/ | MC G'Zay | Construction Workers on Scaffolding in Nairobi | 6000x4000 | Workers in helmets on timber scaffolding against a clear sky (Nairobi, Kenya per page). Not a plan-review scene. |
| 7 | `site-engineer-plans-field` | 3 site (portrait) | https://images.pexels.com/photos/11174191/pexels-photo-11174191.jpeg?auto=compress&w=2400 | https://www.pexels.com/photo/woman-wearing-a-hardhat-looking-at-a-map-11174191/ | TUBARONES PHOTOGRAPHY | Woman Wearing a Hardhat Looking at a Map | 3648x5472 | A woman in a white hard hat studies an unfolded plan in an open field (Angola per page). |
| 8 | `dashboard-two-colleagues-screen` | 4 dashboard | https://images.pexels.com/photos/9301287/pexels-photo-9301287.jpeg?auto=compress&w=2400 | https://www.pexels.com/photo/a-man-and-a-woman-looking-at-a-laptop-9301287/ | Mikhail Nilov | A Man and a Woman Looking at a Laptop | 5550x3700 | A man at a laptop and a woman beside him, with a wall screen showing green charts. |
| 9 | `dashboard-team-laptop-charts` | 4 dashboard (portrait) | https://images.pexels.com/photos/7108819/pexels-photo-7108819.jpeg?auto=compress&w=2400 | https://www.pexels.com/photo/a-group-of-people-having-a-meeting-in-the-office-7108819/ | Tiger Lily | A Group of People Having a Meeting in the Office | 3507x5260 | Colleagues around a table with a laptop showing a green trading-style chart and printed statistics. |
| 10 | `dashboard-profit-chart` | 4 dashboard (portrait) | https://images.pexels.com/photos/7172783/pexels-photo-7172783.jpeg?auto=compress&w=2400 | https://www.pexels.com/photo/woman-in-a-green-top-pointing-at-a-laptop-7172783/ | Nataliya Vaitkevich | Woman in a Green Top Pointing at a Laptop | 4160x6240 | A woman points at a laptop whose screen reads "PROFIT", a line chart on the wall behind her. Posed, serious expression. |
| 11 | `meeting-lagos-boardroom` | 5 meeting | https://images.pexels.com/photos/30677714/pexels-photo-30677714.jpeg?auto=compress&w=2400 | https://www.pexels.com/photo/diverse-team-in-business-meeting-at-lagos-office-30677714/ | Ninthgrid | Diverse Team in Business Meeting at Lagos Office | 5472x3648 | Five people around a white table with laptops and water bottles in a bright meeting room (Lagos per page). |
| 12 | `meeting-three-women-table` | 5 meeting | https://images.pexels.com/photos/1181422/pexels-photo-1181422.jpeg?auto=compress&w=2400 | https://www.pexels.com/photo/smiling-woman-leaning-on-table-1181422/ | Christina Morillo | Smiling Woman Leaning on Table | 6016x4016 | Three women smile and talk at a wooden office table. (Page title and image content differ in wording; image was viewed.) |
| 13 | `meeting-lagos-standing-chat` | 5 meeting | https://images.pexels.com/photos/30688593/pexels-photo-30688593.jpeg?auto=compress&w=2400 | https://www.pexels.com/photo/casual-office-meeting-in-lagos-nigeria-30688593/ | Ninthgrid | Casual Office Meeting in Lagos, Nigeria | 4080x2720 | Four professionals stand talking around a high table in a cafe-style office. Small "Cafe One" fridge sign at left edge. |
| 14 | `handshake-nairobi-office` | 6 handshake | https://images.unsplash.com/photo-1521790797524-b2497295b8a0?w=2400 | https://unsplash.com/photos/two-person-handshaking-vWchRczcQwM | Cytonn Photography (@cytonn_photography) | two person handshaking | 2400x1602 served (original not stated on page) | Close-up of two people shaking hands across a table in an office; location tag Nairobi, Kenya. |
| 15 | `handshake-nairobi-office-b` | 6 handshake | https://images.unsplash.com/photo-1521791136064-7986c2920216?w=2400 | https://unsplash.com/photos/two-people-shaking-hands-n95VMLxqM2I | Cytonn Photography (@cytonn_photography) | two people shaking hands | 2400x1602 served (original not stated on page) | Close-up of a handshake with an office interior blurred behind; location tag Nairobi, Kenya. |
| 16 | `handshake-lusaka-outdoors` | 6 handshake | https://images.pexels.com/photos/13116381/pexels-photo-13116381.jpeg?auto=compress&w=2400 | https://www.pexels.com/photo/close-up-photo-of-men-shaking-hands-13116381/ | Robert Simukonda | Close Up Photo of Men Shaking Hands | 4048x2733 | Two men, faces out of frame, shake hands on a path (Lusaka, Zambia per page). |

### Alternates (verified the same way, not in the 16)

| Slug | Direct URL | Source page | Author | Size (page) | Why an alternate |
|---|---|---|---|---|---|
| `celebrate-lagos-high-five-b` | https://images.pexels.com/photos/30688588/pexels-photo-30688588.jpeg?auto=compress&w=2400 | https://www.pexels.com/photo/team-celebrating-together-with-high-five-30688588/ | Ninthgrid | 4080x2720 | Same shoot and framing as #1. |
| `planning-african-businessman-glass-wall` | https://images.pexels.com/photos/6285112/pexels-photo-6285112.jpeg?auto=compress&w=2400 | https://www.pexels.com/photo/man-in-a-suit-writing-on-sticky-notes-and-putting-them-on-a-glass-wall-6285112/ | Gustavo Fring | 3840x5760 | Portrait; image content not viewed. |
| `laptop-woman-lilac-suit` | https://images.pexels.com/photos/8872698/pexels-photo-8872698.jpeg?auto=compress&w=2400 | https://www.pexels.com/photo/a-woman-standing-using-laptop-8872698/ | Mikhail Nilov | 3228x4835 | Portrait; image content not viewed; no dashboard visible per alt text. |
| `handshake-lagos-cafe` | https://images.pexels.com/photos/30677598/pexels-photo-30677598.jpeg?auto=compress&w=2400 | https://www.pexels.com/photo/business-team-meeting-with-handshakes-in-lagos-cafe-30677598/ | Ninthgrid | 4080x2720 | Four people shaking hands; "Cafe One" sign is more visible than in #13. |
| `site-two-engineers-documents` | https://images.pexels.com/photos/8487398/pexels-photo-8487398.jpeg?auto=compress&w=2400 | https://www.pexels.com/photo/engineers-looking-on-documents-8487398/ | Kindel Media | 5184x3888 | Two engineers in hard hats review plans, but a Milwaukee brand patch and glove logos are visible. |
| `laptop-nairobi-typing` | https://images.unsplash.com/photo-1521790945508-bf2a36314e85?w=2400 | https://unsplash.com/photos/man-sits-typing-on-macbook-air-on-table-l3MMvRYdPhc | Cytonn Photography | 2400x1346 served | Nairobi, but shows no dashboard; visible Apple logo on laptop. |

## Evidence table

| Claim | Quote | URL | Date read |
|---|---|---|---|
| Pexels licence permits free use and modification, no attribution needed | "All photos and videos on Pexels are free to use." / "You can modify the photos and videos from Pexels." / "Attribution is not required." (paraphrased by the fetch tool, not the original wording; the prohibitions listed are: showing identifiable people in a bad or offensive light, selling unaltered copies, implying endorsement by people or brands, redistributing on other stock platforms, use as a trademark or business name) | https://www.pexels.com/license/ | 2026-12-14 |
| Unsplash Licence permits free commercial use without attribution | "irrevocable, nonexclusive, worldwide copyright license to download, copy, modify, distribute" ... "for free, including for commercial purposes, without permission from or attributing the photographer or Unsplash"; restrictions: images "cannot be sold without significant modification" and no compiling to replicate a competing service | https://unsplash.com/license | 2026-12-14 |
| Unsplash photos #14, #15 are on the free Unsplash Licence (not Unsplash+), by Cytonn Photography, Nairobi | "Free to use under the Unsplash License" | https://unsplash.com/photos/two-person-handshaking-vWchRczcQwM and https://unsplash.com/photos/two-people-shaking-hands-n95VMLxqM2I | 2026-12-14 |
| Pexels photo pages show licence "Free" and the stated dimensions, photographer and location in the table | License: "Free" on each page (links to https://www.pexels.com/license/); dimensions as in table | each Source page URL in the table | 2026-12-14 |
| Direct image URLs return 200 and an image | `curl -I` with a browser User-Agent returned `HTTP/1.1 200 OK` and `Content-Type: image/jpeg` for all 16 table URLs and all alternates; pixel size read from the JPEG header of the downloaded `w=2400` file: 2400 wide for all (heights 1346 to 3600) | the Direct URL column | 2026-12-14 |
| Unsplash+ items are NOT free and were excluded | "Licensed under the Unsplash+ License" on e.g. https://unsplash.com/photos/a-man-and-woman-wearing-hard-hats-looking-at-a-wall-xtGTZXeDM8Q (served from plus.unsplash.com); also flagged Unsplash+ in a Nairobi search: https://unsplash.com/photos/a-group-of-people-sitting-around-a-laptop-computer-fCkpkEZzoaw | those URLs | 2026-12-14 |

## Implications for the REQ-IDs

No REQ-ID text was read for this task, so no specific REQ-ID mapping is asserted. Practical implications for whoever uses the table:
- Licence tracking: keep slug, source page URL, author and licence name in a manifest next to the images, even though neither licence requires attribution (both say attribution is appreciated, not required). Pexels forbids showing identifiable people in a bad or offensive light and implying endorsement, which matters for error/failed states: use these photos on success, empty and waiting screens only.
- Self-host copies rather than hotlinking the CDN URLs (the URLs above are for one-off download; their long-term stability is not documented).
- Portrait originals (#4, #7, #9, #10) need cropping for wide empty-state slots.

## Not verified / caveats

- Kenyan coverage is thin: only #6 (Nairobi scaffolding, workers' faces mostly small) and #14, #15 (Nairobi handshake close-ups, faces not shown) carry a Kenya location. Team scenes are Lagos (#1, #11, #13), unspecified-location Black-professional scenes (#2, #8, #9, #10, #12) or neutral. I could not confirm where #2, #3, #4, #8, #9, #10, #12 were shot; the pages do not state a location.
- Brand marks: Apple laptop logo is visible on the laptop in #1 (small); #13 has a "Cafe One" fridge/sign at the left edge; #5 hard hats carry a small sticker; #4 no logo seen. The alternate `site-two-engineers-documents` has a visible Milwaukee patch. "No prominent third-party logo" was judged by viewing a 400-500 px preview of each image only; check at full size.
- #10 shows the word "PROFIT" on a laptop screen and a stern expression; #9 shows a trading-style chart with some printed text. Neither is a real product dashboard.
- Unsplash pages do not state original pixel dimensions; only that a 2400-wide rendition is served. The tool-summarised page text (not raw HTML) was the source for author/licence/title; the Unsplash and Pexels search pages and photo pages were read via a summarising fetch tool, so author names, titles and dimensions were not independently confirmed from raw HTML. Only the image HTTP status, content-type and JPEG dimensions were checked directly.
- Pexels exposes no per-photo licence text beyond "Free"; the Pexels licence page has no "last updated" date (footer: 2026).
- Direct Pexels/Unsplash search pages return 403 or 307 to `curl`; only the summarising fetch tool could read them. Image CDN URLs work with curl.
- Photo #12's page title ("Smiling Woman Leaning on Table") differs from its page description; the viewed image matches the description in the table.
- Model releases / people identities: not stated on any page; no claim is made about who the people are. Minors: none seen in the viewed previews.
- Wikimedia Commons: category listing worked, but full-text search was often busy or irrelevant. Checked categories (High fives, Handshakes, Whiteboards, Hard hats, Offices in Kenya, Construction in Kenya) gave mostly military/government/event photos. Possible Commons leads not taken up: Zuraj studio "Ak52-Conversation.jpg", "Ak54-Office.jpg" (CC BY-SA 4.0, 5616x3744 and 5274x3732, https://commons.wikimedia.org/wiki/Category:Offices_in_Kenya; content not viewed), "Tower crane at a construction site in Nairobi CBD.jpg" (CC0, 6960x4640, Samuel Kiongo, in Category:Construction_in_Kenya; a crane, no people), "Business agreement handshake at coffee shop.jpg" (CC0, 6000x4015, rawpixel.com, Category:Handshakes). These were not viewed or licence-checked on the file pages.
- Flickr (World Bank, USAID, UNDP, GIZ): not searched; no time spent. Not documented here.
- Date-sensitive: Pexels/Unsplash photos can be removed by their authors; re-check the source page before shipping.

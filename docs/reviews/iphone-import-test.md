# iPhone test: loading your full data into Studio

Studio on a phone can load a full export: **More → Import a file...** (the same menu item as on the laptop). This test measures how long it
takes. It cannot change the laptop's data: each device keeps its own copy, and nothing is sent between them.

1. **Get the file onto the iPhone.** Put your export (`latesttttORN-demo-dataset-2026-12-07.orn.json`, or a newer one) in iCloud Drive or
   OneDrive from the laptop, then check that you can see it in the iPhone's **Files** app.
2. **Open Studio** in Safari (not a Private tab): https://reaction-navigator-studio.organic-reaction-navigator.workers.dev and sign in as you
   do on the laptop.
3. **Choose the file.** Tap **More** (the three dots) → under File, **Import a file...** (on the first screen the button says
   **Import a file**) → pick the export.
4. **Time it.** Start a stopwatch (another watch or phone) as you tap the file. On "Import summary", tap the Import button straight away.
   Stop when you see "Imported … records from …". Keep Safari open and the screen on. If it stops, closes or says anything else, write down
   the words and take a screenshot.
5. **Note** the time, the number of records in that message, and your iPhone model.
6. **Delete the data afterwards.** iPhone **Settings → Apps → Safari → Advanced → Website Data**, search for `workers`, swipe the
   `organic-reaction-navigator` entry left and **Delete** (this also signs you out). Then delete the copy of the file in **Files**.

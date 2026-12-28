# Mission 2027: Blueprint Lab (Multi-Subject Edition)

Mobile-first **16:9 Full-Screen** interactive web app for Bihar Board Class 12th **2-Mark & 5-Mark Subjective Questions, Labeled Diagrams, Proof Sequencer & Formula Revision**.

## Folder Structure
```text
mission2027-blueprint-lab/
├── index.html              # App shell (Subject Hub, Study/Lab Mode, Formula Modal, Settings)
├── style.css               # Dark tactical 16:9 UI + GPU-smooth animations
├── app.js                  # Engine, state, Proof Sequencer, smooth hi-IN voice, localStorage
├── subjects/
│   ├── registry.js         # List of all subjects & chapters (add new chapters here!)
│   ├── physics-ch1.js      # Pre-loaded Physics Chapter 1 (Q1–Q15 + SVG diagrams + formulas)
│   └── template.js         # Ready template to add any new subject/chapter
└── README.md               # This guide
```

## How to Upload to GitHub Pages
1. Extract `mission2027-blueprint-lab.zip`.
2. Open your GitHub repo -> **Add file** -> **Upload files**.
3. Upload all files (including the `subjects/` folder) into the root directory and click **Commit changes**.
4. In **Settings -> Pages**, keep **Deploy from a branch**, **main**, `/ (root)`.

## How to Add a New Chapter / Subject
1. Copy `subjects/template.js` and rename it (e.g., `subjects/chemistry-ch1.js`).
2. Add your questions, notes, SVG diagrams, proof steps, and formulas inside it.
3. Load that `<script src="subjects/chemistry-ch1.js"></script>` in `index.html` right after `subjects/physics-ch1.js`.

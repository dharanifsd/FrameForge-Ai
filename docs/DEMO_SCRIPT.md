# FrameForge AI — Hackathon Demo Script (3–5 Minutes)

**Target Duration:** 4 minutes  
**Setup Checklist Before Presenting:**
1. Verify `.env.local` has a working `GEMINI_API_KEY`, `GEMINI_MODEL` (and optional `GEMINI_FALLBACK_MODEL`).
2. Start the production or dev server (`npm run build && npm run start` or `npm run dev`) at `http://localhost:3000`.
3. Keep ready for upload:
   - Canonical portrait reference for **ARJUN**
   - Environment reference board for **INT. OLD HOUSE** (optional visual grounding)
   - An intentionally mismatched generated frame (e.g., Arjun wearing a **red shirt and gold wristwatch** instead of his canonical blue cotton button-down shirt and silver wristwatch).

---

## Walkthrough Flow

### [0:00 – 0:40] 1. Hook & Screenplay Intelligence (`/`)
- **Navigate to:** `http://localhost:3000`
- **Action:** Point out the clean pre-production workspace (`Screenplay Input` + `Production Intelligence`). Enter or paste the short two-scene script (*Arjun enters the old house carrying a small travel bag; Meera waits inside; later Arjun stands outside in the evening rain*) — or click **Load Sample** (`Platform Four`) — and click **Analyze with AI**.
- **Narration:**  
  *"AI filmmakers spend hours re-explaining characters across prompts—and characters still drift between shots. FrameForge AI starts directly from your script. Notice how Gemini extracts structured scenes, shot ideas, locations, and character traits—while marking anything omitted in the script as 'Not specified' instead of hallucinating details."*

### [0:40 – 1:30] 2. Character Intelligence & Canonical Ground Truth (`/characters`)
- **Navigate to:** **Characters** tab -> open **ARJUN** and **MEERA**.
- **Action:** Show Arjun's confirmed canonical profile (short wavy dark hair, light stubble, blue cotton button-down shirt with rolled sleeves, brown trousers, white low-top sneakers, silver wristwatch) alongside Meera's confirmed profile and the **Script-vs-Reference Reconciliation** panel.
- **Narration:**  
  *"In Character Intelligence, we upload a visual reference sheet and let Gemini Vision extract observable traits—hair, clothing, accessories, and silhouette—without guessing hidden details. FrameForge reconciles the reference against the screenplay and locks it as a 'Confirmed' canonical identity."*

### [1:30 – 2:30] 3. Cinematic Storyboard Engine (`/storyboard`)
- **Navigate to:** **Storyboard** tab -> select **Scene 1: INT. OLD HOUSE - MORNING** (with **Project Visual Style** and **INT. OLD HOUSE** environment active).
- **Action:** Show the generated shots (or click **Generate Storyboard**). Expand Shot 1 (`Wide shot — Arjun entering`) to highlight:
  - Coherent `Start Frame` and `End Frame` compositions.
  - Auto-injected canonical clothing, wristwatch, and environment details inside `Image Prompt` and `Video Prompt`.
  - `Continuity Notes` separating screenplay facts from cinematographic choices.
  - Edit one word in a prompt, save it, and point out the `Manually Edited` lock badge protecting user edits from accidental overwrites.
- **Narration:**  
  *"When we move to Storyboard, every shot pulls directly from our confirmed character identities and environment plates. If a director customizes a prompt, FrameForge marks it manually edited and blocks accidental overwrite unless confirmed."*

### [2:30 – 3:45] 4. Continuity Guardian Audit (`/continuity`)
- **Navigate to:** **Continuity Guardian** tab.
- **Action:**
  1. Select **Scene 1**, **Shot 1**, and **ARJUN** so the Canonical Character Reference and `INT. OLD HOUSE` Environment Reference appear on the left.
  2. Upload the intentionally mismatched generated frame (e.g., Arjun in a **red shirt** with a **gold wristwatch**, keeping everything else consistent) into **Generated Cinematic Frame** and click **Analyze Continuity**.
  3. While or right after it finishes, scroll through the report:
     - **Status Banner:** `FAIL — Continuity Mismatches Detected`.
     - **Attribute-Level Report:** Show `Character Appearance`, `Environment`, `Lighting`, `Shot Continuity`, `Trousers`, and `Footwear` marked **Consistent**, while **Shirt color** (`High`) and **Wristwatch** (`Medium`) are flagged **Mismatch** with evidence.
     - **A. Correction-Only Prompt:** Show how FrameForge instructs fixing **only** the shirt and wristwatch while explicitly preserving Arjun's face, wavy dark hair, trousers, sneakers, travel bag, old house pillars/flooring, and composition.
- **Narration:**  
  *"Now suppose our external image generator drifts—giving Arjun a red shirt and a gold watch. Continuity Guardian compares the generated frame against Arjun's canonical identity and environment plate, breaks down every attribute, catches the two mismatches with zero false alarms on consistent traits, and writes a surgical Correction-Only Prompt so we fix only what broke."*

### [3:45 – 4:15] 5. Occlusion Safety & Persistent Audit History
- **Action:** Click an earlier entry in **Audit History (left rail)**—specifically the **Occlusion** audit (chest-up shot where Arjun's wristwatch is out of frame)—to show `Wristwatch` cleanly marked **`Not Assessable`** (`0` discrepancies, `Warning` instead of a false `Fail`), then mention browser refresh persistence.
- **Closing Line:**  
  *"Notice also that if a shot crops out Arjun's wrist, Continuity Guardian marks the watch 'Not Assessable' instead of hallucinating a failure—and every audit snapshot and prompt remains persisted across browser reloads. That is FrameForge AI: structured pre-production to visual quality control in one loop."*

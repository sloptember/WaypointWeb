<h1 align="center">Waypoint</h1>

<p align="center">
  <b>Build daily habits. Plan what you're learning. One calm page, in whatever colours suit you.</b><br>
  No account, no install, no server. Everything you enter stays in your own browser.
</p>

<p align="center">
  <a href="https://sloptember.github.io/WaypointWeb/">Open the app</a>
</p>

*Made by Qasim Tariq and Abdul Rauf, with Claude. See [Credits](#11-credits-and-license).*

> **Waypoint is a working name.** See [Renaming the app](#renaming-the-app) if you want to change it.

---

## Contents

1. [What is this?](#1-what-is-this)
2. [Quick start (2 minutes)](#2-quick-start-2-minutes)
3. [Habits: the full guide](#3-habits-the-full-guide)
4. [Roadmaps: the full guide](#4-roadmaps-the-full-guide)
5. [Things both apps share](#5-things-both-apps-share)
6. [Your data: where it lives and how to keep it safe](#6-your-data-where-it-lives-and-how-to-keep-it-safe)
7. [Keyboard shortcuts](#7-keyboard-shortcuts)
8. [Troubleshooting and FAQ](#8-troubleshooting-and-faq)
9. [What's in each file](#9-whats-in-each-file)
10. [For developers: run, test, deploy](#10-for-developers-run-test-deploy)
11. [Credits and license](#11-credits-and-license)

---

## 1. What is this?

Waypoint is eight small apps inside one page. Switch between them with the tabs at the top (on a phone, the bar at the bottom).

**Too many?** Open **Apps** (next to Themes, or the last button of the phone's bar) and switch off the ones you don't use. They leave the menu and nothing else: their data stays, and you can still open them from the Apps page.

| Tab | Use it for | In one sentence |
|---|---|---|
| **Habits** | Things you want to do every day | Tick a habit each day, build streaks, earn points, level up and watch your charts grow. |
| **Roadmaps** | Things you want to learn or finish | Lay out topics as a map, give each one a checklist and daily habits, and see progress fill in. |
| **Atlas** | Pictures that inspire or explain a project | Collect pictures from the web on boards (like PureRef): note cards, titled frames and connecting lines. |
| **Coffer** | Money in, money out and what is left | Keep sheets of entries, add things that repeat (weekly, monthly, yearly…), and compare months and years with graphs. |
| **Folio** | Scripts, scenes and storyboards | Write a script with Tab and Enter, plan it on a beat board, sketch a storyboard and share it all as a PDF. Starters for short films, YouTube videos, documentaries and more. |
| **Fuel** | Planning what you eat in a day | Put meals on a timeline, see the energy, carbs, protein and micros in each, and find out where carbs can go and where they can stay. |
| **Hunt** | Applying for jobs | Keep a ticket per application, log replies and interview rounds, and see in a funnel how many turn into interviews and offers. |
| **Plans** | Planning a year by quarter | Set initiatives with the outcome you want, place their tasks in quarters, and review what moves on when a quarter ends. |

All the apps use the same look: a black background, white text and **one accent colour** (with lighter and darker shades of it). You pick the colour once and the whole page follows. Each roadmap can also get a colour of its own (see [section 4.6](#46-descriptions-labels-colours-and-images)).

**Good to know before you start**

- It works offline once loaded, because there is nothing to talk to. There is no server and no login.
- Your data is saved **in this browser on this device**. That makes it private, but it also means you should make backups (see [section 6](#6-your-data-where-it-lives-and-how-to-keep-it-safe)).
- It works best on a computer. The layout fits one screen with no page scrolling.

**Atlas in a few lines**

- You can have as many boards as you like. **New board** asks for a name; with none yet, the page says "No boards". **Rename** and **Delete board** do what they say.
- **Add image link…** takes the web address of a picture (one per line). You can also paste a link with **Ctrl+V** or drag a picture in from another page. The picture itself is not copied: the board keeps the link, so a picture that is later removed from its website disappears from the board too. The desktop app instead copies pictures from your computer.
- Scroll (or pinch) to zoom, drag the background to pan, drag a picture to move it, drag the square corner handle to resize, double-click a picture for a caption.
- **Pick several:** hold **Shift** and drag on empty space to draw a selection box (or click **Select** and just drag; click it again to go back to panning). **Shift+click** adds or removes one item. Drag any picked item and they all move together.
- **Compact** packs the picked items (two or more), or every picture when fewer are picked, as tightly as it can with no overlaps and without changing any size. **Ctrl+Z** puts them back.
- **+ Note** adds a text card, **+ Frame** a titled box that carries what is inside when moved (8 colours for both). Select anything and drag its round handle onto another item to connect them with an arrow; double-click the line to label it.
- Boards are saved in this browser, like everything else. **Backup** (right end of the toolbar) downloads every board as one `.json` file (`atlas-backup-<date>.json`); **Import** adds the boards from such a file next to the ones you have, and never replaces anything (a repeated name gets "(imported)"). A backup from the desktop app brings its boards in without the pictures that only exist as files on that computer.

**Coffer in a few lines**

- You can have as many sheets as you like (Home, Shop, Savings…). **New sheet** asks for a name, a currency label (PKR by default) and an optional opening balance. Sheets are never converted between currencies.
- **+ Money in** and **+ Money out** open a small form: amount, date, what it was for, and an optional category. Click any row in the list to change or delete it.
- The three cards show **Money in**, **Money out** and **Total money** (opening balance plus everything in minus everything out) for the month, the year or all time, with the change from the month or year before.
- **Recurring** adds things that come round on a schedule (rent, bills, subscriptions, a salary). Pick *every* 1 to 99 **weeks**, **months** or **years**, so weekly, monthly, yearly, every 2, 5 or 10 years are all possible, plus a start date and an optional end date. Each one adds a real entry on every date it falls on, including past dates since its start (the form says how many before you save). Delete one entry and that date is skipped; stop a recurring item and what it already made stays. A 31st, or 29 February, lands on the last day of shorter months and years.
- Four graphs: **Trend** (12 months of in, out and net), **Compare** (this month against last month and the same month last year, or this year against the two before), **Year vs year** (a line per year, for in, out or net) and **Categories** (where the money went or came from).
- **Backup** downloads every sheet as one `.json` file (`coffer-backup-<date>.json`); **Import** adds the sheets from such a file next to yours and never replaces any.

**Folio in a few lines**

- **New** opens the guided starters: short film, feature film, TV episode, animated short, YouTube video, documentary, commercial / ad, music video, podcast / audio drama, game cutscene / trailer, or a blank script. Each one gives the right script format, a ready outline on the beat board, a few sample scenes to overwrite, characters, locations and short tips.
- **Write** is a script page that formats as you type. Screenplays and audio dramas use scene headings, action, character, parenthetical, dialogue, transition (or sound) and notes; **Tab** changes the kind of a line, **Enter** starts the next one (a character is followed by dialogue, a scene heading by action), and typing `INT.` or `EXT.` at the start of an action line makes it a scene heading. Alt+1 to 7 pick a kind directly, Alt+Up/Down moves a line, Alt+Z undoes. YouTube, documentary, ad and music video starters use a **two-column** page (Visual | Audio) with sections and rows. The scene list on the left jumps around and moves or deletes whole scenes. Page numbers, page count and an estimated running time come from the same layout the PDF uses (about a page a minute).
- **Beats** is a board of cards in columns (acts, sequences, anything): drag a card by its handle or use the arrows, colour it, tick it done. **Storyboard** has panels with a **sketch pad** (pen, eraser, colours, undo), a picture from your computer or a picture link, shot size, angle, movement, seconds, what happens, sound and notes; **Make panels from scenes** adds one panel per scene. **World** keeps characters and locations (and adds the ones your script uses). **Stats** shows pages, words, running time, who speaks most, where it happens, inside or outside and time of day. **Versions** saves copies of the script, shows what changed since a copy, and goes back to one (the script as it was is kept first).
- **Export PDF** makes a **Script** (title page, page numbers, optional scene numbers and watermark; A4 or US Letter), a **Storyboard** (six panels to a landscape page), a **Beat board and outline** (beats, scenes with their page numbers, characters, locations) or a **Full package** of all three. The PDF is made on your device and never uploaded. **Fountain** saves a screenplay as plain text that other script programs open; **Import script** reads a Fountain or plain text file.
- **Backup** downloads every project, with its versions and storyboard pictures, as one `.json` file (`Folio backup <date>.json`); **Import** adds the projects from such a file next to yours and never replaces any.

**Fuel in a few lines**

- A **plan** is one day of eating. Make one for each kind of day (run day, rest day…) with optional targets for energy, carbs, protein and fat. **Edit plan** also copies or deletes it.
- The **timeline** on the left has a node per meal: breakfast, lunch, dinner, snack, pre-run, post-run, pre-workout, post-workout or other. Click a **+** on the line to add a meal at that time. Each meal has a pie of where its energy comes from and a small ring per micronutrient, full at the Daily Value. Tick **Detailed** in the top bar to list every food with its numbers, change amounts and untick foods.
- The right side adds up the **whole day**: against your targets, how much is eaten around training and how much in the rest of the day, and which foods bring the most carbs (or protein, fat or energy).
- With **Detailed** on, **untick** a food or a whole meal to see the day without it. It stays in the plan, and the page shows what you saved.
- **Foods & meals** is where foods and saved meals are added, changed and removed. **Add common foods** puts in 26 staples with typical values; check them against your own labels. A value you don't know can stay empty: totals then show a **+**, because the real number may be higher.
- **Export** saves or copies everything, or one plan, as JSON. **Import** takes a file or pasted text and adds it next to what you have; a taken name gets "(imported)".

**Hunt in a few lines**

- **+ Job** (or **N**) adds an application: title, company, date, link, where you found it and a description (links, `**bold**`, `# headings` and `- lists` work). Clear the date for a job you haven't applied for yet.
- The table shows **active** applications. Offers, idle, rejected and withdrawn ones are hidden until you switch on their button above it. Click a heading to sort.
- Click a job to open its **ticket**. Everything in it can be edited and saves by itself. The buttons at the top (and the **Update** menu in the table) log the next step: a reply, an interview, an offer, a rejection with a reason, withdrawing or a note. Add as many interview rounds as there are; each one is waiting, passed or not passed. Every step is kept in the **Journey**, where its date and details can be changed.
- The **world map** over the table counts the jobs the filters and the search let through, per country. Click a country, on the map or in the list next to it, to show only its jobs. Drag to move; zoom with the wheel or the buttons (**My jobs** zooms to your countries). **Map** (or **M**) hides it.
- **City** and **Country** are columns you can sort by. *usa*, *UK* or *Holland* become the full country name. A country that isn't on the map is kept as you typed it and counted under *No country on the map*. Jobs from before these fields get them from the old location if it named a country.
- An application with no reply for **60 days** goes **idle** by itself (change the number in the top bar). Your own notes don't count as a reply. **Set active again** brings back an idle, rejected or withdrawn job and starts the count over.
- Not passing a round marks the job as rejected. Deleting and every other step can be undone from the message at the bottom.
- **Funnel** shows applied → interview landed → interview passed → job offer, with counts and percentages, why the others stopped at each stage, how each interview round went, and which sources bring interviews. *Passed* means every round so far was passed; one still waiting doesn't count yet. An offer always counts as passed.
- **Backup** downloads every job as one `.json` file (`hunt-backup-<date>.json`); **Import** adds the jobs from such a file next to yours and never replaces any.

**Plans in a few lines**

- A plan is a **year**. It holds **initiatives** (big things you want), each with an **expected outcome** and, if you like, a number to reach. **+ Initiative** (or **I**) adds one; click its name to edit it.
- **+ Task** (or **N**) adds the work for an initiative to **Q1–Q4** or to **Later** (no date yet), with an optional month. Drag tasks between quarters and initiatives, or click one to change it; on a phone, click it. The circle marks it done.
- **Quarter** shows one quarter as a board, by status (To do, Doing, Done) or by month.
- **Limit per quarter** marks quarters that hold more tasks than you think you can do.
- **Start** a quarter to keep its plan as it is that day. Anything added later is then marked as such in the review.
- When a quarter is over, **Review** asks what happens to each unfinished task: move it to the next quarter, split it (*partly done*), put it in Later, drop it, or mark it done after all. **Nothing moves by itself.** Unfinished work from Q4 goes to Q1 of the next year, with its initiative.
- **Result** keeps what was planned, added, done, moved and dropped, with your reasons and what you learned, whatever happens to the tasks later.
- A task shows how often it was **moved** after its quarter had begun. Moving tasks between quarters still ahead doesn't count.
- **Backup** downloads every year as one file (`plans-backup-<date>.json`); **Import** adds its initiatives next to yours. Every change can be undone from the message at the bottom.

### Fuel's JSON

Made to be written by hand or by an AI. Foods are matched by name, and can be ones already in the app.

```json
{
  "app": "fuel",
  "foods": [
    { "name": "Oats", "per": 100, "unit": "g", "kcal": 379, "carbs": 67.7, "protein": 13.2, "fat": 6.5, "fibre": 10.1, "iron": 4.3 },
    { "name": "Egg", "per": 1, "unit": "egg", "carbs": 0.4, "protein": 6.3, "fat": 4.8 }
  ],
  "savedMeals": [],
  "plans": [
    {
      "name": "Run day",
      "targets": { "kcal": 2400, "carbs": 250, "protein": 150, "fat": 70 },
      "meals": [
        { "type": "pre-run", "time": "06:30", "name": "Small bowl", "note": "", "items": [{ "food": "Oats", "amount": 40 }] },
        { "type": "breakfast", "time": "08:30", "items": [{ "food": "Egg", "amount": 3 }, { "food": "Oats", "amount": 60, "off": true }] }
      ]
    }
  ]
}
```

- `type`: `breakfast`, `lunch`, `dinner`, `snack`, `pre-run`, `post-run`, `pre-workout`, `post-workout` or `other`.
- A food's numbers are for `per` of its `unit`, and `amount` in a meal is in that same unit.
- Grams: `carbs`, `protein`, `fat`, `fibre`, `sugar`, `satfat`. Milligrams: `sodium`, `potassium`, `calcium`, `iron`, `magnesium`, `zinc`, `vitC`. Micrograms: `vitA`, `vitD`, `vitB12`, `folate`. Leave out what you don't know; don't write 0. Without `kcal` it is worked out from the macros.
- `"off": true` on a meal or an item keeps it in the plan but out of the totals.

---

## 2. Quick start (2 minutes)

**Your first habit**

1. Open the **Habits** tab.
2. Click the box that says **Add a habit**, type something small (for example *Drink water*) and press **Enter**.
3. Click the **round circle** on the left of the card. It fills with your accent colour: you've done it today.
4. Look at the right side. Your streak, points and charts have started.

**Your first roadmap**

1. Open the **Roadmaps** tab and click **New roadmap** (or press **N**).
2. Give it a title, for example *Learn Spanish*, and click **Create**.
3. Click **Node** (or press **N**) and add your first topic, for example *Greetings*.
4. Click the node to open its page, type a task such as *Learn 10 greetings* and press **Enter**.
5. Tick the task. The node and the roadmap show their progress.

That's the whole idea. The rest of this guide explains every control.

**Install it as an app (optional)**

Waypoint can open in its own window with its own icon on the taskbar, Start menu or home screen, like any other app.

- **Windows / Mac (Chrome or Edge):** click **Install** in the header, or the install icon at the right of the address bar. On Windows, right-click its taskbar icon and choose **Pin to taskbar**. Right-clicking the icon also lists every app (Habits, Roadmaps, …) to open it straight there.
- **Android (Chrome):** menu **⋮ → Install app** (or **Add to Home screen**).
- **iPhone / iPad (Safari):** **Share → Add to Home Screen**.

It's the same site with the same data: installing doesn't copy or move anything. Each app you've opened once also opens without a connection. To remove it, uninstall it like any app; your data stays in the browser.

---

## 3. Habits: the full guide

### 3.1 The screen

The screen has two halves.

- **Left side: your habits.** The date and a row of small buttons at the top, a progress bar for today, the **Add a habit** box, and then one card per habit.
- **Right side: your numbers.** A habit picker and time-range tabs at the top, then four panels: **Overview**, **Completion** graph, **Comparison** graph and **Heatmap**.

### 3.2 Adding and managing habits

| I want to... | Do this |
|---|---|
| Add a habit | Type a name in **Add a habit** and press **Enter**. Names can be up to 60 characters. |
| Choose its importance when adding | Click one of the four small coloured dots next to the box *before* pressing Enter: **Main**, **High**, **Med** or **Low**. |
| Mark it done today | Click the round circle on the card. You can also focus the card and press **Space** or **Enter**. |
| Mark or un-mark a past day | Each card shows the last 7 days as small squares. Click a square to flip that day. Today has a ring around it. |
| Rename it | Double-click the name, or focus the card and press **F2**. Press **Enter** to save or **Esc** to cancel. |
| Change its priority later | Click the little label on the card (for example *High · 30*). Each click moves to the next priority. |
| Reorder habits | Drag a card by its grip (the dotted handle), or focus a card and press **Alt + Up / Down**. The small arrow buttons do the same. |
| Archive a habit | Click the archive button on the card. It stops counting from today but its history is kept. |
| Bring an archived habit back | Turn on **Show archived habits** in the toolbar, then click the restore button on its card. |
| Delete a habit | Click the **x** on the card, or focus it and press **Delete**. This removes its history too, so use Archive if you might want it later. |

> **Why can't I tick days before a habit existed?** Tracking starts on the day you create the habit, and this start date is locked on purpose. Days before it (and days while a habit was archived) are greyed out. This keeps your streaks and totals honest.

### 3.3 The toolbar (top of the left side)

From left to right:

| Button | What it does |
|---|---|
| **Accent colour** | Pick a colour swatch or choose a **Custom colour**. The whole site, including Roadmaps and the header, changes with it. |
| **Sound** | Turns the little chimes on or off for both apps. Shortcut: **Ctrl + M**. |
| **Hide completed** | Hides cards you've already done today so you only see what's left. |
| **Show archived** | Shows or hides archived habits at the bottom of the list. |
| **Sort** | Sorts by Priority, Most done, Least done, Oldest habit or Newest habit. |

### 3.4 Priorities, points, streaks and levels

Every habit has a priority. It decides how many points a completed day is worth.

| Priority | Points per day |
|---|---|
| **Main** | 50 |
| **High** | 30 |
| **Med** | 20 |
| **Low** | 10 |

- **Only one habit can be Main at a time.** If you make another habit Main, the old one steps down to its previous priority (you get an Undo button). Days you earned while a habit was Main keep their 50 points even after you move Main to something else.
- **Streak bonus.** Each day in a row adds **+10%** to that habit's points, up to **double** (x2.0) after ten days in a row.
- **Perfect Day bonus.** If you finish *every* active habit on a day, that day gets **+25%** extra.
- **Levels.** Points add up to your level. Level 2 needs 300 points, level 3 needs 900, level 4 needs 1,800, and the gaps keep growing. The ten level names are: Seed, Sprout, Seedling, Sapling, Shrub, Young Tree, Tree, Grove, Forest and Ancient Forest.
- Everything is **calculated from your tick history every time**. Nothing is stored as a "score", so changing a past day updates all your numbers correctly.

**A card glows softly** as a streak grows. It's just a visual reward: the longer the streak, the brighter the thin edge.

### 3.5 The right side: reading your numbers

**The picker and range tabs (top).** The drop-down chooses **All habits** or one habit. The tabs **30D, 90D, 1Y, 5Y, All** set the time range. Both control all four panels.

**Overview.** Current streak, best streak and completion rate, then points for **Today**, **This month** and **This year**, your **Level**, and an XP bar showing progress to the next level.

**Completion graph.** Your completion over the chosen range. Use the small switcher above the chart to change the chart type. Hover the chart to see the exact values for a day.

**Comparison graph.** Compares **this month vs last month** or **this year vs last year**, with the difference shown next to the legend.

**Heatmap.** One square per day of the year. Brighter squares mean more done. Use the arrows next to the year to look at other years. It also shows *Tracking since* with the date your tracking began.

### 3.6 Rearranging the panels

- **Drag a panel by its grip** onto another panel to swap places. With keyboard focus on a grip, press the **arrow keys** to move it one slot.
- **Click a panel's title** to collapse or expand it.
- Your arrangement is saved. **Reset layout** (bottom of the page) puts everything back, and you get an Undo.

### 3.7 Backups (Habits)

At the bottom of the right side:

- **Export backup** downloads a `.json` file with all your habits and history.
- **Import backup** replaces *everything* in Habits with the contents of a backup file. It asks you to confirm first and keeps a copy of your current data in the browser before replacing it.
- *Open data folder* only exists in the desktop version and is hidden on the web.

---

## 4. Roadmaps: the full guide

### 4.1 The idea

A **roadmap** is a plan for one big goal. It's made of **nodes** (topics), and each node holds **tasks**. You can link nodes together to show what leads to what.

```
Roadmap  (for example "Learn Spanish")
 ├─ Node: Greetings            <- a topic, drawn as a box on the map
 │   ├─ Check: Learn 10 greetings        <- a task you do once
 │   └─ Pulse: Speak for 10 minutes      <- a task you repeat every day
 ├─ Node: Numbers  (linked after Greetings)
 └─ Node: Food     (linked after Numbers)
```

### 4.2 The two kinds of task

| Kind | Meaning | How it works |
|---|---|---|
| **Check** | Something you do **once**. | Tick it when it's done. |
| **Pulse** | A **daily habit** inside a topic. | You mark each day you did it. It is judged over a recent window of days. |

**How a Pulse is judged.** A Pulse has two settings:

- **Window**: how many recent days to look at (default **30**, up to **365**).
- **Target**: what percentage of those days you aim to do it (default **80%**).

You are **on track** when the days you marked, divided by the window length, reach the target. For example, with a 30-day window and an 80% target you need at least 24 marked days. Today only counts once you've marked it. In the node's progress, a Pulse counts as a *fraction* (days done out of the window) and turns fully complete when you're on track.

> Pulses are for habits where one missed day shouldn't ruin everything, like "No sugar" or "Practise guitar". A Check is for finish-once things, like "Read chapter 3".

### 4.3 The home screen

The home screen lists all your roadmaps as cards.

- **Search box.** Press **/** to jump to it. It matches roadmap titles and descriptions.
- **Today.** If any of your nodes have Pulses, a **Today** section collects every daily Pulse from *all* roadmaps in one list, so you can tick them in one place. Each row links to its node.
- **Each card** shows the title, a short description, how many tasks and nodes it has, and a progress bar. Cards with progress get a soft glow. The **...** menu on a card has **Open, Edit, Duplicate, Export as JSON** and **Delete roadmap**.
- **New roadmap** creates one (shortcut **N**). The dashed *New roadmap* card does the same.

### 4.4 The map (graph) screen

Open a roadmap to see its nodes as boxes on a map.

| I want to... | Do this |
|---|---|
| Add a node | Click **Node** or press **N**. Or right-click empty space and choose **Add node here**. |
| Open a node's page | Click the node, or press **Enter** on a focused node, or use the right-click menu. |
| Peek inside a node | Click the small **arrow** at the top right of the node. It opens up and lists the node's tasks. Click the arrow again to close it. |
| Tick tasks from the map | In an opened node, click the circle next to a task. A Check is ticked; a daily Pulse is marked for today. |
| Move a node | Drag it. Its position is remembered. Use **Back to automatic position** in its menu to undo that. |
| Link two nodes | Drag from the small **handle** on a node and drop it **onto another node**. |
| Create a new next step quickly | Drag the handle onto **empty space**. A new linked node appears there. |
| Remove a link | Right-click the link line and choose **Remove link**. |
| Tidy everything | Use the **...** menu and choose **Auto layout**. |
| Zoom | Use the **+ / −** buttons, the keys **+** and **−**, or the mouse wheel. Press **0** to reset the zoom. |
| See the whole map | Click **Fit to screen** or press **F**. |
| Go back to the home screen | Click **Roadmaps** or press **Esc**. |

Each node shows its title, a progress bar and its state. A node is in one of four states, shown with shades of the roadmap's colour:

- **Empty**: no tasks yet.
- **Not started**: it has tasks but no progress.
- **In progress**: some progress.
- **Complete**: everything is done (and every Pulse is on track).

**About opened nodes.** An opened node shows its first **six** tasks, a small **daily** tag on Pulses, and a line such as *+ 2 more tasks* when there are more (open the node's page to see them all). It **floats above the map**: it covers the nodes underneath it and nothing moves, so your layout is never changed. Close it with its arrow to reach what's underneath. Nodes you opened stay open while you work, but they all start closed again when you reload the page.

### 4.5 The node page

The node page is where you work day to day.

- **Add a task.** Choose **Check** or **Pulse**, type the task, press **Enter**. For a Pulse you can set its window and target before adding it.
- **Tick a task** with the round circle.
- **Open a task** (click it) to edit its title, notes, image link and labels. An open Pulse also shows a grid of its recent days, where you can fill in days you forgot to mark, and under it how many days you've done: all time, the last 90 and 30 days, last year and this year. Below that, a chart shows your **moving average** over the past year: choose 7, 30 or 90 days, and point at the line to read a day.
- **Reorder tasks** by dragging the grip on the left.
- **+ Next step** adds a new node that follows this one.
- Press **N** to jump into the add-task box, and **Esc** to go back to the map.
- The bin button deletes the node. If the node has tasks you're asked to confirm, and afterwards you get an **Undo**.

### 4.6 Descriptions, labels, colours and images

Nodes and tasks can each have a **description**, **colour labels** and an **image**. A roadmap itself has a title, a description and a **colour** (no image or labels of its own).

**Colour.** In the roadmap's dialog (**New roadmap** or **Edit**) pick a swatch. The first swatch is the *site colour*, then come some presets, and the **+** swatch opens a custom colour. The roadmap's card, its Today items and every screen inside it use that colour, with the same lighter and darker shading as the accent. The home page and the rest of the site keep the shared accent.

**Descriptions** support simple Markdown:

```text
**bold**   - bullet list   [link title](https://example.com)
```

**Labels** are colours, not words: red, orange, yellow, green, teal, blue, purple and pink.

- In a node's or task's dialog click a colour to switch it on or off. Each colour can be used once per item.
- They show as small coloured dots on the node, the task and its page.
- **Click a dot to filter**: on a node page it filters the checklist to the tasks with that colour.
- Saves and files from older versions that had text labels are converted automatically: the same word always becomes the same colour.

**Images** are **links only**. Paste the web address of an image (it must start with `http://` or `https://`) and a live preview appears.

- A node's image is a thumbnail on the map and a banner on its page.
- A task's image is a thumbnail, and shows full-size when you open the task.
- If a link is broken the picture is simply hidden. Nothing else breaks.
- On the website you can't upload files: host the image somewhere and paste the link. The Windows desktop app adds a **Choose from this computer…** button that copies a picture in.

### 4.7 Backing up, importing and sharing roadmaps

- **Backup** (home screen) downloads *all* your roadmaps as one file.
- **Export as JSON** (card menu or map menu) downloads just *one* roadmap, which is handy for sharing.
- **Import** reads either kind of file. You get an **Undo** after importing.
- Exported files include your image links and labels (pictures chosen from a computer in the desktop app are not inside the file). Files **without** them still import fine, and files from the desktop Roadmaps app work too.

---

## 5. Things both apps share

### Themes (the look of the whole site)

Click **Themes** in the header (top right). A panel opens with **74 ready-made looks**, in four groups. Click one and the header, Habits and Roadmaps all change at once, and your choice is remembered in this browser.

| Group | What is in it |
|---|---|
| **Classic** | Dark (the original), Light, Onyx, Aqua, Midnight, Forest, Sunset, Ocean, Lavender, Rose, Mocha, Slate, Nord, Dracula, Tokyo Night, Mauve Mocha, Gruvbox, Solar Dark and Light, Paper, Mint Light, Blush Light |
| **Social-inspired** | Colour moods borrowed from Discord, Reddit, X, Bluesky (dark and light), Facebook (dark and light), Instagram, Telegram, WhatsApp, YouTube, Twitch, Spotify, LinkedIn, Snapchat, Pinterest, TikTok, Tumblr, Slack, Mastodon, Threads, Steam, GitHub (dark and light) and Notion |
| **Games and retro** | PlayStation, PS5 White, Xbox, Switch Red, Switch Blue, Switch Light, Neo Geo, Game Boy (dark and classic green), SNES, NES, Genesis, Commodore 64, Arcade Neon, Terminal Green |
| **Accessibility** | High contrast (dark, light and amber), colour-blind safe (dark and light), Tritanopia safe, Low light (warm and dim), Dyslexia-friendly (cream, soft blue and dark; these also use a plainer font with wider spacing), Greyscale (dark and light) |

The "inspired" themes only borrow a general colour mood. They use no logos, and they are not official or connected to those companies.

**Search and groups.** Type in the search box (for example `discord`, `aqua` or `contrast`) or tap a group name to narrow the list.

**Customise any theme.** Open **Customise colours** at the bottom of the panel to change the background, panels, cards, borders, text, muted text and the accent colour. You see the change straight away. As soon as anything differs from the preset, the panel shows the theme as **Custom** and tells you which preset it is based on. Press **Reset to (preset)** to go back to the preset's own colours. Picking another preset also clears your changes. The panel also warns you if a colour combination would be hard to read.

**Accessibility, honestly.** The accessibility presets are built from well-known guidelines (strong contrast, colour pairs that stay apart for common types of colour blindness, a calmer warm palette for bright-light sensitivity, a cream background and wider spacing for dyslexia). Every preset is checked by the tests for readable text contrast. But everyone's eyes are different, so please try them and use **Customise colours** to tune what works for you. Tell us what to change and we will adjust the presets.

### Accent colour, sound and tabs

**One accent colour.** Change it in **Habits → Accent colour** (or in the Themes panel). Each theme comes with its own accent, and changing the accent yourself makes the theme show as Custom. The header, the Roadmaps home page and every roadmap that uses the *site colour* recolour live, even if Roadmaps is already open. (A roadmap with its own colour keeps it.)

**One sound switch.** The chimes are generated by your browser (there are no audio files). Switch them in Habits (**Ctrl + M** or the speaker button) or in Roadmaps (the speaker button in the header). It is the *same* site-wide setting, so muting in one mutes the other.

| Moment | Sound |
|---|---|
| Tick a habit or task | A soft chime |
| Un-tick | A lower "undo" tone |
| Add a habit, task, node or roadmap | A short "add" sound |
| Finish everything for the day in Habits, or finish a whole node in Roadmaps | A bigger chime |
| Level up in Habits, or finish a whole roadmap | The biggest chime |

**Tabs.** Click a tab or press **Left / Right arrow** while a tab is focused. The web address ends in `#habits` or `#roadmaps`, so you can bookmark either one directly.

---

## 6. Your data: where it lives and how to keep it safe

Waypoint has **no server**. It saves into your browser's *local storage* for the website address you opened. Each app keeps its data in its own **namespace**, so one app can't overwrite the other's:

| Key starts with | What it holds |
|---|---|
| `waypoint/habits/` | Habits' data |
| `waypoint/roadmaps/` | Roadmaps' data |
| `waypoint/fuel/` | Fuel's foods, saved meals and plans |
| `waypoint/hunt/` | Hunt's job applications |
| `waypoint/plans/` | Plans' years, initiatives, tasks and reviews |
| `waypoint/site/` | Settings every app shares: the accent colour, the sound switch and which apps are switched off |

All sites published under the same `github.io` account share one browser storage area, so the `waypoint/` prefix also keeps Waypoint apart from other sites, such as the stand-alone [roadmap_web](https://github.com/sloptember/roadmap_web). The first time you open this version it **copies** data from the older keys (`habit-tracker-v1` and `roadmaps-web/v1`) into the new places and leaves the old keys untouched.

**What that means in practice**

- Nothing is uploaded anywhere. Nobody else can see your data.
- A **different browser, a different device or a private window** starts empty.
- **Clearing your browser's site data deletes your habits and roadmaps.**
- If your browser's storage is full or blocked, the app shows a message telling you to make a backup.

**A simple backup habit**

1. Once a week (or after a big change), open **Habits** and click **Export backup**.
2. Open **Roadmaps** and click **Backup**.
3. Keep both files somewhere safe, like a cloud folder.

**Moving to another device or browser:** export on the old one, open the app on the new one and use **Import**.

> Remember that *Import backup* in Habits **replaces** all Habits data. Roadmaps import **adds** the roadmaps in the file to what you already have.

---

## 7. Keyboard shortcuts

**Anywhere in Habits**

| Keys | Action |
|---|---|
| **Ctrl + N** | Jump to the *Add a habit* box |
| **Ctrl + M** | Sound on / off |

**With a habit card focused** (click it or move to it with Tab)

| Keys | Action |
|---|---|
| **Up / Down** | Move focus to the previous or next card |
| **Space** or **Enter** | Tick or un-tick today |
| **Alt + Up / Down** | Move the card up or down |
| **F2** | Rename |
| **Delete** | Delete the habit |

**Roadmaps home**

| Keys | Action |
|---|---|
| **N** | New roadmap |
| **/** | Focus the search box |

**Roadmaps map**

| Keys | Action |
|---|---|
| **N** | Add a node |
| **F** | Fit the whole map on screen |
| **+** / **-** | Zoom in / out |
| **0** | Reset zoom |
| **Esc** | Back to the home screen |
| **Enter** or **Space** | Open the focused node's page (a plain click opens it too) |
| **Tab**, then **Enter** on the arrow | Open or close a node's task list |
| **Menu key** or **Shift + F10** | Open the focused node's menu |

**Roadmaps node page**

| Keys | Action |
|---|---|
| **N** | Jump to the add-task box |
| **Esc** | Back to the map |
| **Enter** | Add the typed task |
| **Ctrl + Enter** | Save in the edit dialogs |

---

## 8. Troubleshooting and FAQ

**My habits or roadmaps disappeared.**
You are probably in a different browser, a private window, or the site data was cleared. Open the app in the browser you normally use. If you have a backup file, use **Import**.

**I can't tick a day.**
The day is before the habit was created, or the habit was archived on that day. Those days are locked on purpose.

**I made the wrong habit Main.**
Use the **Undo** button on the message that appears, or just set the right habit as Main. Only one Main exists at a time.

**Roadmaps didn't change colour when I picked a new accent.**
The accent is picked in **Habits**. A roadmap that has *its own colour* keeps it on purpose. Edit the roadmap and choose the first swatch (*Site colour*) to make it follow the accent again. If something still looks stale, reload the page.

**There is no sound.**
Check the speaker button is on (not crossed out). Browsers only allow sound after you've clicked something on the page, so click once, then try again. Also check your device volume.

**My image doesn't show.**
The link must start with `http://` or `https://` and point straight at an image. Some sites block other sites from showing their images. Try an image hosted somewhere else.

**I get a "not a valid backup" message.**
You picked the wrong file. Habits backups come from *Export backup* in Habits, and Roadmaps files come from *Backup* or *Export as JSON* in Roadmaps. They are not interchangeable.

**Is my data private?**
Yes. It is stored only in your browser. Whoever has access to your browser profile could see it, so back up and treat it like any other personal file.

**Does it work on a phone?**
Yes. On a phone the tabs move to a bottom bar (your apps, and **Apps**, which also has Themes) and Habits becomes one column. Your data lives in each browser, so use Export/Import (or Backup) to move it to your phone.

**Can several people share one set of data?**
No. There is no account or sync. Share a single roadmap by sending its exported file.

**Is there a light theme?**
No. The site is dark only, to keep one consistent look.

**How do I see what's inside a node without opening it?**
Click the small arrow at the top right of the node on the map. See [section 4.4](#44-the-map-graph-screen).

---

## 9. What's in each file

If you're curious (or want to change something), this is the whole project.

```
index.html                  The page you open: a header with the two tabs.
css/shell.css               Styles for that header, the tabs and the Themes panel.
js/shell.js                 Switches tabs, remembers the tab in the address (#habits / #roadmaps), and runs the Apps page (#apps).
js/themes-ui.js             The Themes button and panel: presets, search, groups, Customise colours, Reset.
js/pwa.js                   Install as an app: registers sw.js and shows the Install button when the browser offers it.
manifest.webmanifest        The app's name, icons, window style and the per-app shortcuts (taskbar right-click menu).
sw.js                       The service worker: always fetches fresh when online, keeps a copy so opened apps work offline.
icons/                      App icons (192, 512, a maskable one for Android, and the iPhone one). Made from the header logo.

shared/store.js             Saved data: gives each app its own namespace, holds the shared site settings, and moves old data over once.
shared/accent.js            The site accent colour (and per-roadmap colours) as shades for every part of the site.
shared/sound.js             The chimes used by Roadmaps, and the one site-wide sound switch.
shared/themes.js            The list of built-in themes (seven colours each). Add a theme by adding one line.
shared/theme.js             The theme engine: applies a theme to every page, works out the other shades, detects Custom, resets.
shared/theme.css            Extras a theme can switch on (the dyslexia-friendly font and spacing).

habits/                     The Habit Tracker.
  index.html                Its page: the layout of the cards and the four panels.
  styles.css                Its look.
  web.css                   Small web-only tweaks (hides the desktop drag strip).
  js/web-api.js             Replaces the desktop app's file access with its browser storage namespace and file downloads.
  js/state.js               The single "state" object: loads, cleans and saves your data.
  js/actions.js             Everything that changes data: add, tick, rename, archive, priority, sort.
  js/score.js               Points, streak bonus, Perfect Day bonus and levels.
  js/stats.js               Streaks, completion rates and the card glow.
  js/render-cards.js        Draws the habit cards on the left.
  js/render-panel.js        Draws the Overview and fills the right-hand panels.
  js/charts.js              Draws the completion graph and heatmap.
  js/compare.js             Draws the month / year comparison.
  js/layout.js              Movable and collapsible panels.
  js/theme.js               The accent colour picker and colour shades.
  js/sound.js               The chimes used inside Habits.
  js/toast.js               The little "Undo" messages.
  js/helpers.js             Dates, icons and small utilities.
  js/app.js                 Starts everything and handles keyboard shortcuts.

roadmaps/                   The Roadmaps app.
  index.html                Its page.
  css/style.css             The original layout styles.
  css/habit-theme.css       The Habit look: colours, cards, labels, images, glow, opened nodes.
  js/core.js                The data: roadmaps, nodes, tasks, Pulse scoring, map layout, what an opened node shows, import and export.
  js/app.js                 Every screen: home, map, node page, dialogs, menus, sounds.

coffer/                     The Coffer money app (ledger.js has the rules, coffer.js the screen).

folio/                      The Folio script app.
  index.html                Its page.
  folio.css                 Its look.
  script.js                 The script rules: kinds of line, Tab / Enter, paging, runtime, Fountain (no screen, so it is tested).
  templates.js              The eleven guided starters.
  model.js                  Projects, beats, panels, saved versions, backups and cleaning of anything loaded.
  pdf.js                    A small PDF writer (Courier and Helvetica, lines, JPEG pictures, slanted watermark).
  exportpdf.js              The script, storyboard, outline and full-package PDFs.
  folio.js                  Saved data, the header, the starter chooser, export, backup and import.
  write.js                  The script page and the scene list.
  views.js                  Beats, Storyboard (with the sketch pad), World, Stats and Versions.
  start.js                  Draws the page once everything has loaded.

fuel/                       The Fuel meal planner (nutrition.js has the rules and the JSON format, fuel.js the screen).

hunt/                       The Hunt job application tracker (jobs.js has the rules and the funnel, hunt.js the screen, map.js the world map,
                            places.js the country names, world-shapes.js the country shapes: Natural Earth, public domain,
                            made by tools/make-world.py).

plans/                      The Plans year and quarter planner (plan.js has the rules and the review, plans.js the screen).

tests/                      Automatic checks (habits, roadmaps, sound, storage, themes, Atlas, Coffer, Folio, Fuel, Hunt, Plans).
tools/serve.js              A tiny local web server for trying the site on your computer.
.github/workflows/pages.yml Runs the tests, then publishes the site to GitHub Pages.
package.json                Project info and the `npm start` / `npm test` commands.
LICENSE                     MIT license and credits.
```

**Why are the two apps in separate frames?** Both were written as plain scripts that share one global scope and have generic CSS. Running each in its own frame stops them overwriting each other, and keeps the Habit Tracker's code exactly as it is on the desktop.

**Why no framework or build step?** So that anyone can open the files, read them and change them. There is nothing to install except the test tool.

---

## 10. For developers: run, test, deploy

### Run it on your computer

You need [Node.js](https://nodejs.org/) installed.

```bash
npm start
```

Then open <http://localhost:8080>. You can change the port with `PORT=3000 npm start`. Any static server also works, for example `python -m http.server 8000`.

> Opening `index.html` straight from disk won't work in every browser, because the two apps load in frames.

### Run the tests

```bash
npm install
npm test
```

This runs five test files: the Habit Tracker tests, the storage tests, the Roadmaps tests (including images, labels and opened nodes), the sound tests and the theme tests (every preset's contrast, choosing, Custom and Reset). They must stay green. When you change behaviour, add a test for it. The tests also run automatically on every pull request.

### Publish with GitHub Pages

This repository already has the workflow (`.github/workflows/pages.yml`). It runs the tests and, if they pass, publishes the site.

1. In the repository go to **Settings → Pages → Build and deployment → Source: GitHub Actions** (one time only).
2. Push to `main`. After about a minute the site is live at `https://<owner>.github.io/<repo>/`.

On GitHub's free plan, Pages only works for **public** repositories. If a deploy fails with a one-off artifact error, open the run in the **Actions** tab and choose **Re-run all jobs**.

### Renaming the app

"Waypoint" is a working name. Change it in:

- `index.html` (the page title and header),
- `js/shell.js` (the tab titles) and the Apps page in `index.html`,
- `package.json` (the `name`),
- this README.

### Notes for contributors

- Keep the style: black background, white text, **one accent colour with shades** (`--acc`, `--mn`, `--hi`, `--md`, `--lo`). A roadmap's own colour is shaded the same way.
- Apps never call `localStorage` directly. Open your own namespace with `Store.app('name')` (see `shared/store.js`). Reading another app's data needs an explicit, read-only `Store.peek('name')`.
- Roadmaps image links must stay `http` or `https` only.
- Sound ramps must never target a value of zero or below.
- Habits' start date is locked to the day a habit is created. Don't add a way to edit it.

---

## 11. Credits and license

Waypoint is made by **Qasim Tariq** and **Abdul Rauf**, as equal partners, with help from **Claude**.

| Who | What they made |
|---|---|
| **Qasim Tariq** | The **Habit Tracker**: habits, points, streaks, levels, charts and the heatmap. The look of the whole site. The idea of putting both apps together as Waypoint. |
| **Abdul Rauf** | The **Roadmaps** app (originally [roadmap_web](https://github.com/sloptember/roadmap_web)): roadmaps, nodes, Check and Pulse tasks, the map and import/export. The separate storage for each app (`shared/store.js`), per-roadmap colours and the tests that go with them. |
| **Claude** (an AI assistant made by [Anthropic](https://www.anthropic.com/)) | Worked with both of them to turn the apps into one web app: restyled Roadmaps to match Habits, and added images, labels, sound, the Habit card look, expandable map nodes and this guide. |

### Who owns it, and how you can use it

Waypoint is owned by **Qasim Tariq** and **Abdul Rauf**, equally. **Everyone is free to use it, copy it, change it and share it**, for any purpose. The rules are in the MIT licence in [`LICENSE`](LICENSE), which only asks that its copyright notice stays with the code.

**Claude was used to build this project.** Claude, an AI assistant made by Anthropic, helped write much of the code, the tests and this guide, working with Qasim and Abdul, who directed the work and made the decisions. If you share or build on Waypoint, please keep this note so people know how it was made.

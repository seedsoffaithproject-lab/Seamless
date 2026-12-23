import type {
  CoachDepth,
  CoachSession,
  CoachStep,
  OfflinePlaybook,
  ProjectCategory,
} from '../types/project';

export type OfflineTimeframe = 'week' | 'two_weeks' | 'month' | 'flexible';

export const OFFLINE_PLAYBOOKS: OfflinePlaybook[] = [
  {
    id: 'pb-workshop-meetup',
    title: 'Host a Workshop or Meetup',
    category: 'Event',
    description: 'Take an in-person or virtual session from rough concept to smooth run-of-show and post-event follow-up.',
    timeframeLabel: '3–4 weeks',
    keywords: ['workshop', 'meetup', 'event', 'seminar', 'webinar', 'class', 'session', 'training'],
    summary:
      'Successful workshops lock in one clear learning outcome early, confirm venue/AV logistics well ahead of RSVPs, and send attendees home with a practical takeaway.',
    keyTakeaways: [
      'Design the outcome first, then trim the agenda to fit 70% talking/demo and 30% hands-on time.',
      'Send two reminders (3 days before and morning-of) with exact access/arrival instructions.',
      'Always test audio, screen sharing, and lighting 24 hours in advance.',
    ],
    watchOuts: [
      'Packing too many slides or topics leaves zero time for Q&A or real practice.',
      'Waiting until the week of the event to collect headcount leads to catering or seating mismatches.',
    ],
    steps: [
      {
        title: 'Define audience, outcome & format',
        phase: 'Scope',
        summary: 'Write a single sentence describing who the session is for and the exact skill or decision they will leave with.',
        checklist: [
          'Pick in-person, virtual, or hybrid format',
          'Set ideal group size and session length',
          'Write 3 bullet learning objectives',
        ],
        proTip: 'A narrower topic fills seats faster than a broad "everything about X" session.',
        pitfall: 'Trying to serve total beginners and experts in the same 60-minute slot.',
        estimatedTime: '45m',
        priority: 'High',
        suggestedDueDays: 1,
      },
      {
        title: 'Lock date, venue/link & budget ceiling',
        phase: 'Logistics',
        summary: 'Reserve the room or video meeting link, check calendar conflicts, and confirm any food, printing, or equipment costs.',
        checklist: [
          'Compare 2–3 date/time options for target attendees',
          'Book room or configure webinar registration link',
          'List max spend for catering, supplies, or software',
        ],
        proTip: 'Build a 15% buffer into event budgets for last-minute signage, cables, or extra guests.',
        estimatedTime: '1.5h',
        priority: 'High',
        suggestedDueDays: 3,
      },
      {
        title: 'Open registration & publish invite copy',
        phase: 'Promote',
        summary: 'Create a clean RSVP page with the what, who, when, where, and what to bring. Share it across your core channels.',
        checklist: [
          'Draft concise title, agenda bullets, and FAQ',
          'Enable confirmation email with calendar invite',
          'Post invite and send personal notes to 5–10 key people',
        ],
        proTip: 'Personal 1-on-1 invites usually convert 4–5x better than a single group announcement.',
        estimatedTime: '1.5h',
        priority: 'High',
        suggestedDueDays: 6,
      },
      {
        title: 'Build run-of-show & hands-on materials',
        phase: 'Prepare',
        summary: 'Map every 10–15 minute block with owners, transitions, slides, and a simple worksheet or prompt.',
        checklist: [
          'Draft minute-by-minute run-of-show table',
          'Create slides or visual prompts (keep text light)',
          'Prepare one-page attendee takeaway or template',
        ],
        proTip: 'Time yourself speaking one section out loud—real pacing is almost always 20% slower than expected.',
        estimatedTime: '2.5h',
        priority: 'Medium',
        suggestedDueDays: 12,
      },
      {
        title: 'Run tech check & attendee reminders',
        phase: 'Rehearse',
        summary: 'Verify microphones, slide clicker, Wi-Fi, backups, and signage. Send reminder emails with parking or join links.',
        checklist: [
          'Export slides offline as PDF backup',
          'Test mics, cameras, and screen-sharing',
          'Send 48-hour reminder with arrival/join details',
        ],
        proTip: 'Keep a water bottle, printed run-of-show, and a backup phone hotspot within reach.',
        estimatedTime: '1h',
        priority: 'High',
        suggestedDueDays: 18,
      },
      {
        title: 'Host & send post-event recap',
        phase: 'Follow-Up',
        summary: 'Arrive 30 minutes early to greet people warmly. Within 24 hours, email slides, resources, and a 2-question feedback form.',
        checklist: [
          'Collect attendee feedback right at the end while energy is high',
          'Send recap email with links/slides within 24 hours',
          'Log 3 wins and 2 changes for next time',
        ],
        proTip: 'Share a QR code to the feedback form on the closing slide—response rates jump dramatically.',
        estimatedTime: '1h',
        priority: 'Medium',
        suggestedDueDays: 21,
      },
    ],
  },
  {
    id: 'pb-dinner-gathering',
    title: 'Plan a Dinner or Celebration',
    category: 'Event',
    description: 'Stress-free hosting blueprint covering guest list, dietary checks, menu pacing, prep timeline, and day-of flow.',
    timeframeLabel: '2 weeks',
    keywords: ['dinner', 'party', 'birthday', 'celebration', 'gathering', 'hosting', 'wedding', 'anniversary'],
    summary:
      'Great hosts do 80% of the work the day before so they can actually enjoy their own event instead of spending the evening in the kitchen.',
    keyTakeaways: [
      'Gather dietary restrictions inside the RSVP so you never scramble last minute.',
      'Choose dishes that hold well at room temperature or reheat smoothly.',
      'Create a backward-scheduled cooking/setup sheet starting from guest arrival time.',
    ],
    watchOuts: [
      'Testing 4 complicated brand-new recipes on the same night.',
      'Forgetting ice, serving spoons, coats space, or trash bags.',
    ],
    steps: [
      {
        title: 'Set guest list, date & atmosphere',
        phase: 'Plan',
        summary: 'Decide on seating capacity, vibe, budget, and send a quick invite asking about allergies or dietary preferences.',
        checklist: ['Finalize headcount', 'Send invites with RSVP deadline', 'Note allergies/dietary needs'],
        proTip: 'Keep the RSVP deadline 5 days prior to give yourself calm shopping time.',
        estimatedTime: '30m',
        priority: 'High',
        suggestedDueDays: 1,
      },
      {
        title: 'Finalize menu & shopping list',
        phase: 'Design',
        summary: 'Pick one crowd-pleasing main, two easy sides, one make-ahead dessert, plus drinks and a non-alcoholic option.',
        checklist: ['Balance hot dishes with make-ahead cold items', 'Group grocery list by store aisle', 'Check serving dishes and glassware'],
        proTip: 'Pair one showstopper homemade dish with 1–2 high-quality store-bought items.',
        estimatedTime: '45m',
        priority: 'Medium',
        suggestedDueDays: 5,
      },
      {
        title: 'Shop & prep ingredients a day ahead',
        phase: 'Prep',
        summary: 'Buy non-perishables early and chop vegetables, chill drinks, set the table, and make dessert 24 hours ahead.',
        checklist: ['Shop groceries and ice', 'Chop and label ingredients', 'Chill beverages and tidy guest bathroom'],
        proTip: 'Run and empty the dishwasher right before guests arrive so cleanup takes half the time.',
        estimatedTime: '2.5h',
        priority: 'High',
        suggestedDueDays: 10,
      },
      {
        title: 'Day-of setup & host flow',
        phase: 'Host',
        summary: 'Queue a low-key playlist, light candles, plate easy starters before guests knock, and keep a simple cleanup station ready.',
        checklist: ['Set lighting & background playlist', 'Put out drinks & appetizer board', 'Clear coat space & set trash/recycling bin'],
        proTip: 'Have guests help themselves to drinks at a designated corner so you are freed up to welcome arrivals.',
        estimatedTime: '2h',
        priority: 'High',
        suggestedDueDays: 12,
      },
    ],
  },
  {
    id: 'pb-podcast-youtube-launch',
    title: 'Launch a Podcast or Video Series',
    category: 'Creative',
    description: 'Plan positioning, batch-record your first episodes, build a repeatable editing pipeline, and ship on schedule.',
    timeframeLabel: '3–4 weeks',
    keywords: ['podcast', 'youtube', 'video', 'channel', 'content', 'creator', 'newsletter', 'series', 'launch'],
    summary:
      'Consistency beats perfection on launch day. Batching your first 3 episodes before publishing gives you breathing room and lets you polish your workflow.',
    keyTakeaways: [
      'Record 3 episodes in advance before announcing publicly.',
      'Invest time in clean audio first—viewers forgive average lighting far more than bad sound.',
      'Build a reusable episode template (hook, main beats, CTA, show notes, thumbnail/cover).',
    ],
    watchOuts: [
      'Over-spending on gear before proving you enjoy publishing weekly.',
      'Skipping a simple checklist for uploading, captions, and cross-promotion.',
    ],
    steps: [
      {
        title: 'Clarify premise, audience & cadence',
        phase: 'Concept',
        summary: 'Define who listens/watches, the problem or curiosity you solve, episode length, and a publishing schedule you can sustain for 12 weeks.',
        checklist: [
          'Write a 1-sentence show promise',
          'Pick realistic cadence (weekly, biweekly, or mini-season)',
          'Brainstorm 10 starter episode topics',
        ],
        proTip: 'Start with a 6-episode "Season 1" to lower pressure and create a clear finish line.',
        estimatedTime: '1h',
        priority: 'High',
        suggestedDueDays: 2,
      },
      {
        title: 'Design visual identity & simple studio setup',
        phase: 'Setup',
        summary: 'Create clean cover art/thumbnail style, test your mic in a soft-furnished room, and pick one lightweight recording/editing tool.',
        checklist: [
          'Design cover art & title template (legible at small sizes)',
          'Run a 60-second audio/lighting test recording',
          'Set up folder template: Raw / Edit / Final / Clips',
        ],
        proTip: 'A blanket or curtains behind your mic makes a bigger audio upgrade than a pricier microphone.',
        estimatedTime: '2h',
        priority: 'Medium',
        suggestedDueDays: 6,
      },
      {
        title: 'Outline & batch-record first 3 episodes',
        phase: 'Produce',
        summary: 'Use loose bullet outlines instead of rigid word-for-word scripts so your delivery feels natural and energetic.',
        checklist: [
          'Outline strong 15-second hook for each episode',
          'Record pilot + episodes 2 and 3',
          'Capture 1–2 short vertical clip timestamps while recording',
        ],
        proTip: 'Clap once loudly at the start if recording separate audio/video tracks to make syncing effortless.',
        estimatedTime: '4h',
        priority: 'High',
        suggestedDueDays: 12,
      },
      {
        title: 'Edit, caption & write crisp packaging',
        phase: 'Polish',
        summary: 'Trim dead air, normalize loudness, add captions/chapters, and craft curiosity-driven titles and short show notes.',
        checklist: [
          'Tighten intro so value starts inside the first 20 seconds',
          'Add accurate captions/transcript and chapter markers',
          'Draft 3 title options and pick the clearest one',
        ],
        proTip: 'Cut tangents ruthlessly—a crisp 18-minute episode beats a rambling 40-minute one.',
        estimatedTime: '3h',
        priority: 'High',
        suggestedDueDays: 18,
      },
      {
        title: 'Publish, distribute & gather early feedback',
        phase: 'Launch',
        summary: 'Schedule episodes, publish 1–2 short teaser clips, and message 10 ideal listeners asking what resonated or felt unclear.',
        checklist: [
          'Double-check links, cover art, and RSS/platform metadata',
          'Share launch post plus 2 bite-sized clips',
          'Log feedback for episode 4+',
        ],
        proTip: 'Repurpose the strongest 60-second moment into a social clip, newsletter blurb, and discussion question.',
        estimatedTime: '1.5h',
        priority: 'Medium',
        suggestedDueDays: 24,
      },
    ],
  },
  {
    id: 'pb-creative-brief',
    title: 'Design & Ship a Creative Piece',
    category: 'Creative',
    description: 'Move cleanly from blank canvas to approved final export for campaigns, essays, decks, or brand design.',
    timeframeLabel: '1–2 weeks',
    keywords: ['design', 'brand', 'logo', 'portfolio', 'writing', 'article', 'essay', 'deck', 'campaign', 'music', 'art'],
    summary:
      'Separating rough exploration from polishing stops endless tweaking. Gather references, lock a clear direction early, and get feedback at the sketch stage.',
    keyTakeaways: [
      'Review rough drafts early—structural feedback hurts less before you polish details.',
      'Limit your reference mood board to 5–8 strong examples so your style stays cohesive.',
      'Always check final deliverables on the real screen/size where people will see them.',
    ],
    watchOuts: [
      'Jumping straight into fine details before agreeing on core structure or message.',
      'Forgetting required export formats, safe margins, or mobile dimensions.',
    ],
    steps: [
      {
        title: 'Write a 5-line creative brief',
        phase: 'Align',
        summary: 'Lock audience, core message, tone keywords, dimensions/specs, and the hard publishing date.',
        checklist: ['Define single takeaway for the viewer', 'List required formats & aspect ratios', 'Collect 5–8 reference inspirations'],
        proTip: 'Include 1 "what this is NOT" line to prevent drifting into the wrong aesthetic.',
        estimatedTime: '30m',
        priority: 'High',
        suggestedDueDays: 1,
      },
      {
        title: 'Explore 2–3 rough directions',
        phase: 'Draft',
        summary: 'Create quick, messy sketches or rough outlines for distinct approaches before investing polish time.',
        checklist: ['Draft 3 fast options (under 20 min each)', 'Pick the clearest direction', 'Park unused ideas in a scratch folder'],
        proTip: 'Give yourself a timer during drafting—speed sparks fresher ideas than perfectionism.',
        estimatedTime: '1.5h',
        priority: 'Medium',
        suggestedDueDays: 3,
      },
      {
        title: 'Build complete draft & seek targeted feedback',
        phase: 'Iterate',
        summary: 'Flesh out the winning direction end-to-end and share it with 1–2 trusted reviewers asking specific questions.',
        checklist: ['Complete full draft without micro-polishing', 'Ask reviewers what confused them first', 'Consolidate feedback into 1 short edit list'],
        proTip: 'Ask "What felt unclear or slow?" instead of "Do you like it?" for genuinely useful notes.',
        estimatedTime: '2.5h',
        priority: 'High',
        suggestedDueDays: 6,
      },
      {
        title: 'Polish, proof & export deliverables',
        phase: 'Ship',
        summary: 'Refine typography/pacing/mix, double-check spelling and contrast, export cleanly named files, and publish.',
        checklist: ['Review on phone + desktop sizes', 'Proofread all text aloud', 'Export master + compressed web versions'],
        proTip: 'Take a 2-hour break (or sleep on it) before your final pass—fresh eyes spot flaws immediately.',
        estimatedTime: '1.5h',
        priority: 'High',
        suggestedDueDays: 9,
      },
    ],
  },
  {
    id: 'pb-website-app-launch',
    title: 'Launch a Website, Feature, or Product',
    category: 'Project',
    description: 'End-to-end shipping playbook from crisp MVP scope and QA checks to rollout, analytics, and post-launch fixes.',
    timeframeLabel: '2–3 weeks',
    keywords: ['website', 'app', 'product', 'feature', 'launch', 'software', 'saas', 'build', 'mvp', 'sprint'],
    summary:
      'Strong launches protect scope ruthlessly, test the core user path on real devices, and reserve a calm window right after release for fast fixes.',
    keyTakeaways: [
      'Define "must-have for v1" vs "nice-to-have for v2" before writing code or building assets.',
      'Walk through the exact first-time user journey on both desktop and mobile.',
      'Prepare a simple rollback plan and feedback channel before flipping the switch.',
    ],
    watchOuts: [
      'Scope creep pushing the launch back weeks for edge cases few users hit.',
      'Skipping mobile, empty-state, and error-message checks.',
    ],
    steps: [
      {
        title: 'Lock v1 scope & success metric',
        phase: 'Scope',
        summary: 'Write the one user problem v1 solves, pick 1 primary success metric, and explicitly list what is deferred to v2.',
        checklist: ['Define 3–5 core must-have flows', 'Move extra ideas to a "v2 Parking Lot"', 'Set realistic launch date'],
        proTip: 'If a feature does not block the core happy path, ship it a week later once real feedback arrives.',
        estimatedTime: '1h',
        priority: 'High',
        suggestedDueDays: 1,
      },
      {
        title: 'Build core workflow & draft user copy',
        phase: 'Build',
        summary: 'Complete the main end-to-end path early using real headlines, clear buttons, and honest empty/error states.',
        checklist: ['Connect main end-to-end flow first', 'Write clear onboarding/headline copy', 'Handle loading and error states cleanly'],
        proTip: 'Real copy reveals layout problems instantly—avoid placeholder text.',
        estimatedTime: '4h',
        priority: 'High',
        suggestedDueDays: 6,
      },
      {
        title: 'QA walkthrough on desktop & mobile',
        phase: 'Test',
        summary: 'Run a fresh-eyes test script covering every primary button, form, link, mobile screen width, and dark/light state.',
        checklist: ['Test every primary flow on phone + laptop', 'Have 2 outside testers try it without instructions', 'Fix critical bugs only; log polish items'],
        proTip: 'Watch someone use it quietly without helping—every pause shows you what to simplify.',
        estimatedTime: '2h',
        priority: 'Urgent',
        suggestedDueDays: 11,
      },
      {
        title: 'Prepare launch announcement & checklist',
        phase: 'Ready',
        summary: 'Verify page titles, social preview image, backup/rollback steps, and write a short announcement focused on the user benefit.',
        checklist: ['Check title, favicon & share metadata', 'Draft concise launch note/post with screenshot', 'Confirm how users can report bugs or feedback'],
        proTip: 'Show a 15-second demo or crisp screenshot above the fold instead of a long feature list.',
        estimatedTime: '1.5h',
        priority: 'Medium',
        suggestedDueDays: 13,
      },
      {
        title: 'Ship, monitor & capture early wins',
        phase: 'Launch',
        summary: 'Deploy calmly early in the day, watch initial feedback closely, ship fast fixes for rough edges, and thank early users.',
        checklist: ['Publish & smoke-test live URL immediately', 'Send launch announcement', 'Triage first 48h feedback into quick wins vs backlog'],
        proTip: 'Never launch late on a Friday evening—give yourself a calm weekday morning for quick tweaks.',
        estimatedTime: '1.5h',
        priority: 'High',
        suggestedDueDays: 15,
      },
    ],
  },
  {
    id: 'pb-procrastinated-task',
    title: 'Break Through a Stuck Task',
    category: 'Task',
    description: 'Practical momentum method to turn an overwhelming or avoided task into tiny, finishable sprints.',
    timeframeLabel: '1–3 days',
    keywords: ['stuck', 'procrastinate', 'taxes', 'paperwork', 'report', 'email', 'overwhelmed', 'clean', 'admin', 'focus'],
    summary:
      'People rarely stall because a task is too hard—they stall because the very first physical action feels vague or oversized. Shrinking step one breaks the freeze.',
    keyTakeaways: [
      'Make the first step absurdly small (under 5 minutes) to lower friction.',
      'Separate gathering info from making decisions or writing final output.',
      'Use a visible 25-minute timer with notifications muted.',
    ],
    watchOuts: [
      'Waiting to "feel motivated" before starting.',
      'Switching back and forth between inbox, chat, and the task.',
    ],
    steps: [
      {
        title: 'Define "good enough to be done"',
        phase: 'Clarify',
        summary: 'Write a single sentence describing what finished actually looks like—not the idealized version.',
        checklist: ['Identify the exact deliverable or decision needed', 'Remove non-essential perfectionist extras', 'Pick a realistic finish window'],
        proTip: 'Ask yourself: "If I only had 45 minutes to hand this in, what would matter most?"',
        estimatedTime: '10m',
        priority: 'High',
        suggestedDueDays: 1,
      },
      {
        title: 'Gather all inputs in one place',
        phase: 'Stage',
        summary: 'Open only the tabs, files, receipts, or references you need and close everything unrelated.',
        checklist: ['Collect links/docs/passwords needed', 'Silence notifications for 45 minutes', 'Write down 1 tiny first action'],
        proTip: 'Finding missing info is often half the hidden anxiety—stage it once before working.',
        estimatedTime: '15m',
        priority: 'High',
        suggestedDueDays: 1,
      },
      {
        title: 'Run a 25-minute ugly-draft sprint',
        phase: 'Sprint',
        summary: 'Set a timer and push out the rough version without stopping to edit, judge, or double-check trivia.',
        checklist: ['Start timer for 25 minutes', 'Leave placeholders like [CHECK #] instead of stopping', 'Stand up for a 3-minute break after timer'],
        proTip: 'Momentum turns on around minute 7—you only have to convince yourself to begin for 5 minutes.',
        estimatedTime: '30m',
        priority: 'High',
        suggestedDueDays: 1,
      },
      {
        title: 'Quick review, send & close the loop',
        phase: 'Finish',
        summary: 'Fill any placeholders, double-check names/numbers/attachments, hit send or save, and immediately mark it complete.',
        checklist: ['Verify key details & attachments', 'Submit/send/file final output', 'Note any follow-up reminder date'],
        proTip: 'Archive or close the leftover tabs as soon as you finish—it gives your brain a real sense of closure.',
        estimatedTime: '20m',
        priority: 'Medium',
        suggestedDueDays: 2,
      },
    ],
  },
  {
    id: 'pb-learn-new-skill',
    title: 'Learn a New Skill in 30 Days',
    category: 'Other',
    description: 'Structured deliberate-practice plan built around tiny daily reps, one real mini-project, and feedback.',
    timeframeLabel: '4 weeks',
    keywords: ['learn', 'study', 'skill', 'language', 'coding', 'guitar', 'course', 'exam', 'certification', 'habit'],
    summary:
      'Active practice beats passive watching by a mile. Pick one concrete mini-project early so every lesson immediately connects to something real you build or perform.',
    keyTakeaways: [
      'Aim for 25 focused minutes daily rather than one 3-hour weekend binge.',
      'Limit yourself to 1–2 trusted resources instead of collecting 20 tutorials.',
      'Track practice streaks and test yourself out loud or from memory weekly.',
    ],
    watchOuts: [
      'Getting trapped in "tutorial hell"—consuming videos without producing anything.',
      'Setting an unrealistic 2-hour daily goal that collapses by week 2.',
    ],
    steps: [
      {
        title: 'Pick target outcome & 1 mini-project',
        phase: 'Focus',
        summary: 'Define a concrete Day-30 milestone (e.g., hold a 5-minute conversation, build 1 app, play 2 songs cleanly).',
        checklist: ['Write your Day-30 concrete test', 'Choose 1 primary book/course/guide', 'Block a repeatable daily 25-minute slot'],
        proTip: 'Pair your practice slot right after an existing habit (morning coffee, lunch, or dinner).',
        estimatedTime: '30m',
        priority: 'High',
        suggestedDueDays: 1,
      },
      {
        title: 'Master the core 20% fundamentals',
        phase: 'Foundations',
        summary: 'Spend Week 1 focusing strictly on the high-frequency basics that unlock most everyday use.',
        checklist: ['List top 5 core concepts or techniques', 'Practice actively with notes closed', 'Log sticking points in a short list'],
        proTip: 'End every session by writing down tomorrow’s exact starting exercise.',
        estimatedTime: '3h',
        priority: 'Medium',
        suggestedDueDays: 7,
      },
      {
        title: 'Build your mini-project in public or privately',
        phase: 'Apply',
        summary: 'Start applying fundamentals directly to your mini-project. Look things up only when you hit a real blocker.',
        checklist: ['Complete rough version of mini-project', 'Practice weak spots deliberately', 'Keep sessions short and consistent'],
        proTip: 'Struggling for 5 minutes before checking the answer cements memory far better than instant lookup.',
        estimatedTime: '4h',
        priority: 'High',
        suggestedDueDays: 18,
      },
      {
        title: 'Get feedback & run a Day-30 test',
        phase: 'Review',
        summary: 'Share your work with a mentor, peer, or community for 2 concrete critiques, repeat the weak drill, and reflect on next steps.',
        checklist: ['Complete your Day-30 milestone test', 'Collect 2 actionable feedback notes', 'Decide: deepen, maintain, or pick next goal'],
        proTip: 'Record yourself on Day 3 and Day 30—seeing your own progress is unbeatable motivation.',
        estimatedTime: '1.5h',
        priority: 'Medium',
        suggestedDueDays: 30,
      },
    ],
  },
  {
    id: 'pb-move-home-reset',
    title: 'Move, Renovate, or Organize a Space',
    category: 'Other',
    description: 'Room-by-room system to declutter, pack or reset efficiently, coordinate logistics, and settle in calmly.',
    timeframeLabel: '3 weeks',
    keywords: ['move', 'moving', 'apartment', 'house', 'organize', 'declutter', 'renovate', 'room', 'clean', 'home'],
    summary:
      'Decluttering before you move or reorganize cuts packing time and expense dramatically. Handle one small zone at a time and pack an "Open First" essentials kit.',
    keyTakeaways: [
      'Always sort into 4 fast piles: Keep, Donate, Sell, Trash—decide once.',
      'Label every box on two sides (not just the top) with the destination room and contents.',
      'Keep toiletries, chargers, sheets, basic tools, and snacks in one personal bag.',
    ],
    watchOuts: [
      'Packing junk just to deal with it in the new space.',
      'Waiting too late to update address, utilities, or internet installation.',
    ],
    steps: [
      {
        title: 'Book logistics & utilities early',
        phase: 'Logistics',
        summary: 'Confirm move/contractor dates, parking access, elevator reservations, and schedule internet/power transfers.',
        checklist: ['Reserve movers, truck, or helpers', 'Schedule utility & internet switch', 'Start address change checklist'],
        proTip: 'Confirm arrival windows 48 hours ahead in writing.',
        estimatedTime: '1h',
        priority: 'High',
        suggestedDueDays: 2,
      },
      {
        title: 'Declutter least-used areas first',
        phase: 'Sort',
        summary: 'Clear closets, storage bins, and guest zones first so your everyday living spaces stay functional.',
        checklist: ['Use Keep / Donate / Sell / Trash boxes', 'Schedule donation pickup or drop-off', 'Photograph cables/mounts before unplugging'],
        proTip: 'Set a strict 1-week deadline on "sell" items—anything unsold gets donated.',
        estimatedTime: '3h',
        priority: 'Medium',
        suggestedDueDays: 8,
      },
      {
        title: 'Pack systematically & build Essentials Bag',
        phase: 'Pack',
        summary: 'Pack room by room, keep heavy items in small boxes, and label clearly on two sides.',
        checklist: ['Gather sturdy boxes, tape & markers', 'Pack non-essentials with room + item labels', 'Pack 48-hour Essentials Bag separately'],
        proTip: 'Use towels, blankets, and sweaters to wrap fragile dishes instead of buying extra bubble wrap.',
        estimatedTime: '4h',
        priority: 'High',
        suggestedDueDays: 16,
      },
      {
        title: 'Reset, unpack essentials & final walkthrough',
        phase: 'Settle',
        summary: 'Take quick move-out photos for records, set up bed/kitchen/bathroom first on day one, and unpack 2 boxes daily.',
        checklist: ['Photograph empty old space & meter readings', 'Assemble bed & unpack Essentials Bag first', 'Break down boxes right after unpacking'],
        proTip: 'Prioritize sleeping well and making coffee the next morning—everything else can wait until day 2.',
        estimatedTime: '3h',
        priority: 'Medium',
        suggestedDueDays: 21,
      },
    ],
  },
];

export function matchPlaybooks(query: string, category?: ProjectCategory | 'All'): OfflinePlaybook[] {
  const q = query.trim().toLowerCase();
  return OFFLINE_PLAYBOOKS.filter((pb) => {
    if (category && category !== 'All' && pb.category !== category) return false;
    if (!q) return true;
    const haystack = [
      pb.title,
      pb.description,
      pb.category,
      ...pb.keywords,
      pb.summary,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function createSessionFromPlaybook(
  playbook: OfflinePlaybook,
  customGoal?: string,
  linkedProjectId?: string,
): CoachSession {
  const nowIso = new Date().toISOString();
  const goal = (customGoal && customGoal.trim()) || playbook.title;
  return {
    id: `coach-pb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    mode: 'offline',
    goal,
    category: playbook.category,
    playbookTitle: playbook.title,
    summary: playbook.summary,
    keyTakeaways: [...playbook.keyTakeaways],
    watchOuts: [...playbook.watchOuts],
    steps: playbook.steps.map((s, idx) => ({
      id: `coach-step-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      title: s.title,
      phase: s.phase,
      summary: s.summary,
      checklist: [...s.checklist],
      checkedItems: [],
      proTip: s.proTip,
      pitfall: s.pitfall,
      estimatedTime: s.estimatedTime,
      priority: s.priority,
      suggestedDueDays: s.suggestedDueDays,
      completed: false,
      followUps: [],
    })),
    sources: [],
    searchQueries: [],
    currentStepIndex: 0,
    linkedProjectId,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function buildGuidedOfflineSession(params: {
  goal: string;
  category: ProjectCategory;
  timeframe: OfflineTimeframe;
  depth: CoachDepth;
  linkedProjectId?: string;
}): CoachSession {
  const { goal, category, timeframe, depth, linkedProjectId } = params;
  const trimmedGoal = goal.trim();

  const totalDays =
    timeframe === 'week' ? 7 : timeframe === 'two_weeks' ? 14 : timeframe === 'month' ? 30 : 21;

  // Check if a curated playbook strongly matches first keywords
  const queryWords = trimmedGoal
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 3);
  const scored = OFFLINE_PLAYBOOKS.map((pb) => {
    let score = pb.category === category ? 2 : 0;
    for (const w of queryWords) {
      if (pb.keywords.some((k) => k.includes(w) || w.includes(k))) score += 3;
      if (pb.title.toLowerCase().includes(w)) score += 2;
    }
    return { pb, score };
  }).sort((a, b) => b.score - a.score);

  if (scored[0] && scored[0].score >= 5) {
    const matched = scored[0].pb;
    const rawCount = matched.steps.length;
    const selectedSteps =
      depth === 'quick' ? matched.steps.slice(0, Math.min(4, rawCount)) : matched.steps;
    const scaled = createSessionFromPlaybook(
      {
        ...matched,
        steps: selectedSteps.map((s, idx) => ({
          ...s,
          suggestedDueDays: Math.max(
            1,
            Math.round(((idx + 1) / selectedSteps.length) * totalDays),
          ),
        })),
      },
      trimmedGoal,
      linkedProjectId,
    );
    return scaled;
  }

  const nowIso = new Date().toISOString();
  const baseSteps: Record<
    ProjectCategory,
    Array<{
      title: string;
      phase: string;
      summary: string;
      checklist: string[];
      proTip: string;
      pitfall?: string;
      estimatedTime: string;
      priority: 'Low' | 'Medium' | 'High' | 'Urgent';
    }>
  > = {
    Event: [
      {
        title: `Clarify purpose, audience & success criteria for "${trimmedGoal}"`,
        phase: 'Clarify',
        summary: 'Define who is coming, the core outcome or vibe, headcount target, and hard budget cap.',
        checklist: ['Write a 1-sentence goal', 'Estimate guest count', 'Set date window & max spend'],
        proTip: 'Confirm non-negotiables (date, venue, budget) before picking nice-to-have details.',
        pitfall: 'Inviting people before key timing and venue details are locked.',
        estimatedTime: '45m',
        priority: 'High',
      },
      {
        title: 'Secure venue/format, schedule & key helpers',
        phase: 'Logistics',
        summary: 'Book the location or online link, verify AV/supplies, and assign owners for setup and greeting.',
        checklist: ['Lock space or platform link', 'Confirm vendor/supplier quotes', 'Build simple contact list'],
        proTip: 'Send calendar holds to all helpers/speakers the same day you confirm.',
        pitfall: 'Assuming equipment or Wi-Fi will work without a quick test.',
        estimatedTime: '1.5h',
        priority: 'High',
      },
      {
        title: 'Send invites & gather RSVPs/requirements',
        phase: 'Invite',
        summary: 'Publish a crisp invitation with date, time, location, what to expect, and an RSVP deadline.',
        checklist: ['Draft clear invite copy', 'Add dietary/accessibility question', 'Schedule 48-hour reminder'],
        proTip: 'A short personal nudge doubles RSVP speed.',
        pitfall: 'Forgetting to send arrival/parking or join instructions before event day.',
        estimatedTime: '1h',
        priority: 'Medium',
      },
      {
        title: 'Run-of-show prep & backup check',
        phase: 'Prepare',
        summary: 'Map the event timeline in 15-minute increments and pack a small backup kit.',
        checklist: ['Draft run-of-show sheet', 'Test audio/slides/materials', 'Prepare backup plan for delays'],
        proTip: 'Build 10 minutes of buffer before major transitions.',
        pitfall: 'Leaving setup until guests begin arriving.',
        estimatedTime: '2h',
        priority: 'High',
      },
      {
        title: 'Host smoothly & send quick follow-up',
        phase: 'Follow-Up',
        summary: 'Deliver the event, then send a warm thank-you note with any links, photos, or next steps within 24 hours.',
        checklist: ['Capture quick feedback', 'Send thank-you & recap', 'Note 3 lessons for next time'],
        proTip: 'Capture notes right after cleanup while details are fresh.',
        pitfall: 'Letting momentum fade by waiting a week to follow up.',
        estimatedTime: '1h',
        priority: 'Medium',
      },
    ],
    Creative: [
      {
        title: `Write a crisp brief for "${trimmedGoal}"`,
        phase: 'Brief',
        summary: 'Pin down your audience, single core message, tone/aesthetic direction, format specs, and deadline.',
        checklist: ['Define 1-sentence takeaway', 'Gather 5 reference examples', 'List exact export/dimension specs'],
        proTip: 'Write down 2 things this piece should NOT feel like.',
        pitfall: 'Starting production before agreeing on scope and tone.',
        estimatedTime: '40m',
        priority: 'High',
      },
      {
        title: 'Sketch 2–3 rough concepts fast',
        phase: 'Explore',
        summary: 'Test multiple angles lightly before committing hours to polish.',
        checklist: ['Draft 3 rough directions', 'Pick the strongest concept', 'Outline beats or layout structure'],
        proTip: 'Quantity at the sketch stage unlocks stronger quality later.',
        pitfall: 'Tweaking fonts or fine transitions on draft zero.',
        estimatedTime: '1.5h',
        priority: 'Medium',
      },
      {
        title: 'Create the full first draft',
        phase: 'Create',
        summary: 'Work through the entire piece start-to-finish to establish real pacing and flow.',
        checklist: ['Build complete draft end-to-end', 'Mark spots needing facts/polish', 'Save versioned backup'],
        proTip: 'Turn off notifications and sprint in focused 45-minute blocks.',
        pitfall: 'Looping endlessly on the opening section before finishing the ending.',
        estimatedTime: '3h',
        priority: 'High',
      },
      {
        title: 'Gather specific feedback & revise once',
        phase: 'Refine',
        summary: 'Share with 1–2 trusted eyes for targeted feedback on clarity and impact, then complete one focused revision pass.',
        checklist: ['Ask 2 specific review questions', 'Triage feedback into must-fix vs skip', 'Complete clean edit pass'],
        proTip: 'Read or watch your draft from the perspective of a distracted first-time viewer.',
        pitfall: 'Collecting opinions from too many people with conflicting tastes.',
        estimatedTime: '2h',
        priority: 'Medium',
      },
      {
        title: 'Final QA, export & publish',
        phase: 'Publish',
        summary: 'Check formatting, spelling, contrast, audio levels, and mobile preview, then publish and share.',
        checklist: ['Verify final specs & preview', 'Proofread headline/caption', 'Publish & archive source files'],
        proTip: 'Rest your eyes for an hour before the final pass.',
        pitfall: 'Skipping final mobile preview checks.',
        estimatedTime: '1h',
        priority: 'High',
      },
    ],
    Project: [
      {
        title: `Define scope, owner & win metric for "${trimmedGoal}"`,
        phase: 'Scope',
        summary: 'Agree on what done looks like, choose one primary success measure, and park out-of-scope ideas.',
        checklist: ['Write clear objective statement', 'Pick 1–2 measurable outcomes', 'List explicit non-goals'],
        proTip: 'Cutting 20% of lower-value scope early protects quality on the core 80%.',
        pitfall: 'Leaving goals open-ended so milestones keep drifting.',
        estimatedTime: '45m',
        priority: 'High',
      },
      {
        title: 'Break work into milestones & dependencies',
        phase: 'Plan',
        summary: 'Sequence the critical path, spot external blockers early, and attach realistic target dates.',
        checklist: ['Order steps chronologically', 'Flag dependencies/approvals', 'Assign realistic time estimates'],
        proTip: 'Front-load the riskiest or least certain decision in the first 25% of your timeline.',
        pitfall: 'Saving hard decisions for the final week.',
        estimatedTime: '1h',
        priority: 'High',
      },
      {
        title: 'Build & deliver the first working milestone',
        phase: 'Execute',
        summary: 'Complete a tangible slice end-to-end early so you can validate progress and catch surprises fast.',
        checklist: ['Complete core deliverable slice', 'Document blockers immediately', 'Share quick status check-in'],
        proTip: 'Progress becomes energizing once something real exists to look at.',
        pitfall: 'Working silently for weeks without showing early progress.',
        estimatedTime: '3h',
        priority: 'High',
      },
      {
        title: 'Review, test & de-risk remaining gaps',
        phase: 'Verify',
        summary: 'Audit details against your original goal, fix high-impact gaps, and confirm stakeholders are aligned.',
        checklist: ['Check against success criteria', 'Resolve high-priority issues', 'Verify handover/documentation'],
        proTip: 'Ask "What could break in the first 48 hours after completion?" and fix just those.',
        estimatedTime: '2h',
        priority: 'Urgent',
      },
      {
        title: 'Complete launch/handover & retrospective',
        phase: 'Close',
        summary: 'Ship or hand off cleanly, confirm recipients have what they need, and record lessons learned.',
        checklist: ['Share final deliverable/link', 'Archive working drafts', 'Write 3 short retrospective notes'],
        proTip: 'Save your working checklist as a Template in seamless for next time.',
        estimatedTime: '1h',
        priority: 'Medium',
      },
    ],
    Task: [
      {
        title: `Pin down "done" for "${trimmedGoal}"`,
        phase: 'Start',
        summary: 'Define the smallest acceptable finished outcome so perfectionism cannot stall you.',
        checklist: ['Write exact finished output', 'Pick a focused 30–60m window', 'List any prerequisite info'],
        proTip: 'If you feel stuck, shrink step one to something that takes 5 minutes.',
        pitfall: 'Starting without deciding what "good enough" looks like.',
        estimatedTime: '15m',
        priority: 'High',
      },
      {
        title: 'Gather needed files, info & silence distractions',
        phase: 'Stage',
        summary: 'Pull up every doc/link you need into one view and mute notifications temporarily.',
        checklist: ['Open required files/tabs', 'Close unrelated inbox/chat', 'Set a countdown timer'],
        proTip: 'Working with one clear screen reduces mental drag immediately.',
        pitfall: 'Half-working while checking messages every 5 minutes.',
        estimatedTime: '15m',
        priority: 'Medium',
      },
      {
        title: 'Complete focused draft sprint',
        phase: 'Do',
        summary: 'Work straight through the core action without stopping to over-polish minor details.',
        checklist: ['Complete rough version', 'Use [TBD] markers for unknowns', 'Take a quick 3-minute stretch'],
        proTip: 'Action creates motivation—not the other way around.',
        pitfall: 'Over-researching instead of producing output.',
        estimatedTime: '45m',
        priority: 'High',
      },
      {
        title: 'Verify details, finish & mark complete',
        phase: 'Finish',
        summary: 'Resolve remaining placeholders, double-check details, send/save, and close open tabs.',
        checklist: ['Confirm key numbers/dates/links', 'Deliver or file final item', 'Record follow-up date if needed'],
        proTip: 'Close the loop right away so it stops living in the back of your mind.',
        estimatedTime: '20m',
        priority: 'Medium',
      },
    ],
    Other: [
      {
        title: `Clarify what success looks like for "${trimmedGoal}"`,
        phase: 'Clarify',
        summary: 'Write your goal in plain language, why it matters right now, and how you will know it is complete.',
        checklist: ['Define 1 clear outcome', 'Identify 1–2 constraints (time/budget)', 'Choose your target date'],
        proTip: 'Clear goals make saying "no" to distractions effortless.',
        pitfall: 'Keeping a goal too broad to turn into concrete weekly actions.',
        estimatedTime: '30m',
        priority: 'High',
      },
      {
        title: 'Research constraints & map simple milestones',
        phase: 'Map',
        summary: 'List the 3–5 major chunks of work in order, plus any tools, people, or facts you still need.',
        checklist: ['Group work into clear chunks', 'Identify unknown questions', 'Pick your very first quick win'],
        proTip: 'Want live web research on best practices for this step? Switch to AI Coach anytime.',
        pitfall: 'Planning every tiny detail weeks out before starting step one.',
        estimatedTime: '45m',
        priority: 'Medium',
      },
      {
        title: 'Complete first concrete milestone',
        phase: 'Act',
        summary: 'Protect one focused session to produce visible momentum and test your assumptions early.',
        checklist: ['Block calendar time', 'Finish first milestone piece', 'Adjust remaining plan based on reality'],
        proTip: 'Momentum builds confidence faster than reading more guides.',
        pitfall: 'Waiting for a completely empty day to begin.',
        estimatedTime: '2h',
        priority: 'High',
      },
      {
        title: 'Push through middle stretch & adjust blockers',
        phase: 'Build',
        summary: 'Review halfway progress, trim unnecessary extras, and tackle the hardest remaining item first.',
        checklist: ['Check progress vs target date', 'Clear top blocker immediately', 'Keep scope realistic'],
        proTip: 'Cut friction by batching similar errands or messages together.',
        estimatedTime: '2h',
        priority: 'Medium',
      },
      {
        title: 'Wrap up, verify & note takeaways',
        phase: 'Complete',
        summary: 'Double-check loose ends, confirm everything is delivered or stored cleanly, and celebrate finishing.',
        checklist: ['Confirm final outcome meets goal', 'Tidy files/notes/follow-ups', 'Save key lessons if repeatable'],
        proTip: 'Capture what worked so future goals start twice as fast.',
        estimatedTime: '45m',
        priority: 'Medium',
      },
    ],
  };

  let stepsPool = baseSteps[category];
  if (depth === 'quick' && stepsPool.length > 4) {
    stepsPool = [stepsPool[0], stepsPool[1], stepsPool[2], stepsPool[stepsPool.length - 1]];
  }
  if (depth === 'deep' && stepsPool.length < 6) {
    stepsPool = [
      ...stepsPool.slice(0, -1),
      {
        title: 'Mid-point quality & blind-spot check',
        phase: 'Audit',
        summary: 'Pause for 20 minutes to review progress against your original intent and catch anything overlooked.',
        checklist: [
          'Compare current work with your original goal',
          'Identify 1 hidden risk or dependency',
          'Confirm dates and owners are still realistic',
        ],
        proTip: 'A brief pause halfway saves hours of rework at the end.',
        pitfall: 'Rushing straight into finish mode while missing an obvious gap.',
        estimatedTime: '30m',
        priority: 'Medium',
      },
      stepsPool[stepsPool.length - 1],
    ];
  }

  const steps: CoachStep[] = stepsPool.map((s, idx) => ({
    id: `coach-step-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
    title: s.title,
    phase: s.phase,
    summary: s.summary,
    checklist: s.checklist,
    checkedItems: [],
    proTip: s.proTip,
    pitfall: s.pitfall,
    estimatedTime: s.estimatedTime,
    priority: s.priority,
    suggestedDueDays: Math.max(1, Math.round(((idx + 1) / stepsPool.length) * totalDays)),
    completed: false,
    followUps: [],
  }));

  return {
    id: `coach-wiz-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    mode: 'offline',
    goal: trimmedGoal,
    category,
    playbookTitle: `${category} Guided Plan`,
    summary: `Offline guided walkthrough tailored for "${trimmedGoal}" over a ${
      timeframe === 'week'
        ? '1-week'
        : timeframe === 'two_weeks'
          ? '2-week'
          : timeframe === 'month'
            ? '30-day'
            : 'flexible 3-week'
    } horizon (${depth} depth). Works completely without AI or internet.`,
    keyTakeaways: [
      'Lock a clear definition of "done" before diving into details.',
      'Front-load key risks and decisions in the first quarter of your timeline.',
      'Check off micro-items inside each step to track real momentum.',
    ],
    watchOuts: [
      'Trying to do every step at once instead of focusing on the current phase.',
      'Leaving testing, review, or follow-up to the last minute.',
    ],
    steps,
    sources: [],
    searchQueries: [],
    currentStepIndex: 0,
    linkedProjectId,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function saveSessionAsPlaybook(session: CoachSession): OfflinePlaybook {
  const maxDay = Math.max(1, ...session.steps.map((s) => s.suggestedDueDays || 7));
  return {
    id: `pb-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: session.goal.slice(0, 60),
    category: session.category,
    description: `Saved offline from your ${session.mode === 'ai' ? 'AI Coach research' : 'Standard Coach'} session (${session.steps.length} steps).`,
    timeframeLabel: maxDay <= 7 ? '1 week' : maxDay <= 15 ? '2 weeks' : `~${Math.ceil(maxDay / 7)} weeks`,
    keywords: session.goal.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2),
    summary: session.summary,
    keyTakeaways: [...session.keyTakeaways],
    watchOuts: [...session.watchOuts],
    steps: session.steps.map((s, idx) => ({
      title: s.title,
      phase: s.phase,
      summary: s.summary,
      checklist: [...s.checklist],
      proTip: s.proTip,
      pitfall: s.pitfall,
      estimatedTime: s.estimatedTime,
      priority: s.priority,
      suggestedDueDays: s.suggestedDueDays || (idx + 1) * 2,
    })),
    isCustom: true,
  };
}

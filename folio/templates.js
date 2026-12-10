'use strict';
/* Folio's guided starters: one for each kind of project. Each gives the right script format, a ready outline (the beat
   board), a few sample scenes to overwrite, characters and places, and short tips. Pure data, so it can be tested.
   Blocks are written as [type, text] (screenplay and audio) or ['sect', title] / ['row', visual, audio] (two-column). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Templates = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const T = [];
  const add = (t) => { T.push(t); };

  add({
    id: 'short', name: 'Short film', fmt: 'screenplay', aspect: '16:9', length: '5 to 15 pages (about 5 to 15 minutes)',
    blurb: 'One idea, a few scenes, a clear change. The classic first project.',
    lanes: ['Setup', 'Confrontation', 'Resolution'],
    beats: [[0, 'Opening image', 'Who is our person, and what is their normal? One picture that says it.'], [0, 'The disruption', 'Something happens that they cannot ignore.'],
      [1, 'The attempt', 'They try to fix it, and it gets harder.'], [1, 'The low point', 'The plan fails. What does this cost them?'],
      [2, 'The choice', 'They act, and show who they really are.'], [2, 'Closing image', 'The same place as the opening, but changed.']],
    blocks: [['scene', 'INT. KITCHEN - EARLY MORNING'], ['action', 'Grey light. MARA (30s) stands at the sink and watches the kettle, not the clock. A second cup waits on the counter, unused.'],
      ['char', 'MARA'], ['paren', 'to herself'], ['dial', 'Seven minutes. He said seven minutes.'], ['action', 'The kettle clicks off. She does not move.'],
      ['scene', 'EXT. STREET - CONTINUOUS'], ['action', 'Rain on an empty road. A car slows, then drives on.'], ['trans', 'CUT TO:'],
      ['scene', 'INT. KITCHEN - LATER'], ['action', 'The tea is cold. Mara pours it out, and pours a fresh one for two.']],
    chars: [['MARA', 'Lead', 'Waiting for someone. Stubborn, quiet, funnier than she lets on.'], ['DANI', 'The one who is late', 'Only seen or heard at the very end?']],
    places: [['KITCHEN', 'Small and bright; where the story starts and ends.'], ['STREET', 'Wet road outside the window.']],
    tips: ['Keep it to one problem. A short film is a moment, not a life story.', 'Start as late as you can: cut the hello, begin in the middle of the trouble.',
      'Press Tab to change what a line is (action, character, dialogue). Press Enter for a new line.', 'Aim for one page a minute, and see Stats for the count.'],
  });

  add({
    id: 'feature', name: 'Feature film', fmt: 'screenplay', aspect: '2.39:1', length: '90 to 120 pages',
    blurb: 'Three acts, with the beats that most feature scripts hit, ready to fill in.',
    lanes: ['Act 1', 'Act 2, first half', 'Act 2, second half', 'Act 3'],
    beats: [[0, 'Opening image', 'The world before the story.'], [0, 'Setup', 'Who they are, what they want, what is missing.'], [0, 'The catalyst', 'Life changes. Around page 12.'],
      [0, 'Into Act 2', 'They choose to go after it. Around page 25.'], [1, 'Fun and games', 'The promise of the idea: why people came to see this.'],
      [1, 'The midpoint', 'A win or a defeat that raises the stakes. Around page 55.'], [2, 'Everything closes in', 'The opposition wins ground; the team splits.'],
      [2, 'All is lost', 'The lowest point. Around page 75.'], [2, 'Dark night', 'What do they believe now?'], [3, 'Into Act 3', 'A new idea; the plan is made.'],
      [3, 'The finale', 'The plan, and what it costs.'], [3, 'Closing image', 'The opposite of the opening image.']],
    blocks: [['scene', 'EXT. HARBOUR - DAWN'], ['action', 'Fishing boats rock at their ropes. A lone figure, NOOR (40s), walks the length of the pier with a suitcase.'],
      ['char', 'NOOR'], ['dial', 'Nobody told me it would be this quiet.'], ['scene', 'INT. HARBOUR CAFE - MORNING'], ['action', 'Regulars look up, then look away. A small town that knows a stranger.']],
    chars: [['NOOR', 'Protagonist', 'Wants:\nNeeds:\nFlaw:'], ['The opposition', 'Antagonist', 'What do they want, and why are they right?'], ['The ally', 'Supporting', '']],
    places: [['HARBOUR', 'The town and its edge.'], ['HARBOUR CAFE', 'Where the town talks.']],
    tips: ['Page numbers in the beats are guides, not rules.', 'Write the ending early. Knowing where you are going makes every scene sharper.',
      'Use Move up/down in the scene list to reorder whole scenes.', 'Save a version before big rewrites (Drafts).'],
  });

  add({
    id: 'tv', name: 'TV episode', fmt: 'screenplay', aspect: '16:9', length: '30 to 60 pages',
    blurb: 'Teaser, acts and a tag. The A story and B story run side by side.',
    lanes: ['Teaser', 'Act 1', 'Act 2', 'Act 3', 'Act 4', 'Tag'],
    beats: [[0, 'Cold open', 'A hook before the title. A question, a joke or a threat.'], [1, 'A story begins', 'The main problem of the week.'], [1, 'B story begins', 'A smaller problem, often personal.'],
      [2, 'Complication', 'The A story gets worse.'], [3, 'Act out', 'A turn that makes us need the next act.'], [4, 'Climax', 'The A story resolves, and the B story echoes it.'], [5, 'Tag', 'A last joke or image.']],
    blocks: [['scene', 'INT. NEWSROOM - NIGHT'], ['action', 'Dead quiet. Every screen shows the same headline. RIA (30s) is the only one still typing.'],
      ['char', 'RIA'], ['dial', 'Tell me that is not our name.'], ['char', 'EDITOR'], ['paren', 'not looking up'], ['dial', 'It is our name.'], ['trans', 'SMASH CUT TO:'], ['scene', 'INT. NEWSROOM - MORNING'], ['action', 'TITLE CARD.']],
    chars: [['RIA', 'Lead', ''], ['EDITOR', 'Boss', ''], ['The guest', 'Story of the week', 'Who walks in this episode and leaves it?']],
    places: [['NEWSROOM', 'The main set.'], ['RIA\'S APARTMENT', 'The second set.']],
    tips: ['End each act on a turn or a question so people stay.', 'Keep the A and B stories linked by a theme, even if the plots never meet.', 'Keep a list of recurring sets: it saves a production money.'],
  });

  add({
    id: 'animated', name: 'Animated short', fmt: 'screenplay', aspect: '16:9', length: '3 to 10 pages',
    blurb: 'Lead with action you can see. Short setup, build, and a visual punchline.',
    lanes: ['Setup', 'Build', 'Payoff'],
    beats: [[0, 'Meet the character', 'Show who they are by what they do, not what they say.'], [0, 'The want', 'One simple goal we understand with no words.'], [1, 'First try', 'It goes wrong in a funny or beautiful way.'],
      [1, 'Escalation', 'Each attempt is bigger than the last.'], [2, 'The twist', 'The surprise the whole film was set up for.'], [2, 'The last gag or image', 'Leave them smiling.']],
    blocks: [['scene', 'EXT. ROOFTOP GARDEN - DAY'], ['action', 'A tiny robot, PIP, waters a single wilting tomato plant with a thimble. Every drop takes a long, careful walk.'],
      ['action', 'Clouds roll in. Pip looks up, hopeful. A drop lands. Then a flood.'], ['action', 'Thunder, then the sad squeak of wet rubber wheels.']],
    chars: [['PIP', 'Tiny robot', 'Expresses everything with eyes and movement.']],
    places: [['ROOFTOP GARDEN', 'Small, colourful, a little overgrown.']],
    tips: ['Write what we see and hear. If it cannot be drawn, cut it.', 'Silence is cheap in animation and a lot of fun: let the picture carry the joke.', 'Use the Storyboard view to plan each shot before drawing.'],
  });

  add({
    id: 'youtube', name: 'YouTube video', fmt: 'av', aspect: '16:9', length: '5 to 15 minutes',
    blurb: 'Hook, promise, body, call to action. Two columns: what we see, and what we hear.',
    lanes: ['Hook', 'Intro', 'Body', 'Outro'],
    beats: [[0, 'The hook (first 15 seconds)', 'Show the best moment or ask the question the video answers. No logo, no "hey guys" yet.'], [1, 'The promise', 'What will they get if they stay?'],
      [2, 'Point one', 'Your strongest point or your funniest story.'], [2, 'Point two', ''], [2, 'Point three', ''], [3, 'Wrap up', 'One sentence that sums it up.'], [3, 'Call to action', 'One thing only: watch the next video, or subscribe.']],
    blocks: [['sect', 'Hook'], ['row', 'Close-up on the finished result. Quick cuts.', 'Two weeks ago I could not do this. Today I can, and so can you.'],
      ['sect', 'Intro'], ['row', 'Host on camera, medium shot, desk behind.', 'I am going to show you the three things that changed everything. Stay for number three.'],
      ['sect', 'Body'], ['row', 'Screen recording of step one. Text on screen: STEP 1.', 'First, set it up like this.'], ['row', 'B-roll of hands working.', 'Most people skip this, and it is why theirs fails.'],
      ['sect', 'Outro'], ['row', 'Host on camera, end screen with the next video.', 'If this helped, the next one is right here.']],
    chars: [['HOST', 'You', 'Tone of voice, catchphrases, what you never say.']],
    places: [['STUDIO', 'Where the on-camera parts are filmed.']],
    tips: ['Write the hook last. It is easier once you know what the video is.', 'Read the Audio column out loud. If you stumble, rewrite it as you speak.',
      'About 150 spoken words is one minute: check Stats for the runtime.', 'Put B-roll ideas in the Visual column as you go, so you remember to film them.'],
  });

  add({
    id: 'documentary', name: 'Documentary', fmt: 'av', aspect: '16:9', length: '10 to 90 minutes',
    blurb: 'A story told with people, places and proof. Plan interviews, archive and narration.',
    lanes: ['Opening', 'Context', 'The story', 'Resolution'],
    beats: [[0, 'Opening scene', 'A person or place that makes us ask a question.'], [0, 'The question', 'What is this film trying to find out?'], [1, 'Background', 'What we need to know, kept short.'],
      [2, 'Key interview 1', 'Who, and what must they say?'], [2, 'Turning point', 'Something changes what we thought.'], [2, 'The counter-view', 'The other side, treated fairly.'], [3, 'Where things stand', 'What changed? What did we learn?'], [3, 'Closing image', 'Return to the opening, differently.']],
    blocks: [['sect', 'Opening'], ['row', 'Dawn over the river. Slow drone shot, then a fisherman casting a net.', 'NARRATOR: For three generations, this river fed a town.'],
      ['row', 'INTERVIEW: Amina, harbour master, on the dock.', 'AMINA: "My father could read the water. I cannot any more."'], ['sect', 'Context'], ['row', 'Archive photographs, slow push in. Map graphic.', 'NARRATOR: Between 1990 and today, the catch fell by two thirds.']],
    chars: [['AMINA', 'Interviewee', 'Harbour master. Why her? What does she see that we cannot?'], ['NARRATOR', 'Voice', 'Calm and plain.']],
    places: [['THE RIVER', 'Main location.'], ['THE ARCHIVE', 'Where the old photographs are kept.']],
    tips: ['Mark each interview with who, where and the question you will ask.', 'Keep a list of what you still need to shoot: B-roll, archive, graphics.', 'Check permissions for archive footage and music before the edit, not after.'],
  });

  add({
    id: 'commercial', name: 'Commercial / ad', fmt: 'av', aspect: '16:9', length: '15, 30 or 60 seconds',
    blurb: 'Hook, problem, product, action. Every second counts.',
    lanes: ['Hook', 'Problem', 'Product', 'Call to action'],
    beats: [[0, 'Hook (0 to 3 sec)', 'Stop the scroll: a surprise, a face, a question.'], [1, 'Problem', 'Something your viewer already feels.'], [2, 'Product as the answer', 'Show it working, not just sitting there.'],
      [2, 'Proof', 'One number, one quote or one before and after.'], [3, 'Call to action', 'One clear next step, and the logo.']],
    blocks: [['sect', 'Hook (0:00 to 0:03)'], ['row', 'Extreme close-up: a hand drops a phone into a full cup of coffee. SLOW MOTION.', 'SFX: Splash. Silence.'],
      ['sect', 'Problem (0:03 to 0:10)'], ['row', 'Owner stares, shoulders slump.', 'VO: Everyone has done it.'], ['sect', 'Product (0:10 to 0:22)'], ['row', 'The phone lifts out and the screen lights up. Product name appears.', 'VO: Rated waterproof. Not coffee-proof. Well, almost.'],
      ['sect', 'Call to action (0:22 to 0:30)'], ['row', 'Logo and tagline on a clean background.', 'VO: Brand name. Made for real life.']],
    chars: [['VOICE OVER', 'Narrator', 'Friendly, quick and dry.']],
    places: [['CAFE COUNTER', 'Main set.']],
    tips: ['Count the seconds in your section titles. A 30-second ad has about 75 spoken words, at most.', 'Say one thing. An ad that says three things says nothing.', 'Design for sound off: put the key words on screen too.'],
  });

  add({
    id: 'musicvideo', name: 'Music video', fmt: 'av', aspect: '16:9', length: '3 to 5 minutes',
    blurb: 'Plan the pictures against the song. Put the lyric in the Audio column, the shot in Visual.',
    lanes: ['Intro', 'Verse', 'Chorus', 'Bridge', 'Outro'],
    beats: [[0, 'Intro', 'Set the look and the place.'], [1, 'Verse 1', 'The story or the mood in small pieces.'], [2, 'Chorus', 'The big image: where the energy is, and where the most people are.'],
      [1, 'Verse 2', 'Change something: place, costume, the camera.'], [3, 'Bridge', 'A quiet or strange moment before the final push.'], [4, 'Outro', 'The last image the song leaves behind.']],
    blocks: [['sect', 'Intro (0:00)'], ['row', 'Empty street at night, neon reflected in puddles. Slow push in.', 'Instrumental: pad, then a single drum hit.'],
      ['sect', 'Verse 1 (0:20)'], ['row', 'Singer walks toward the camera, lip-syncing. Cuts on the beat.', 'Lyric: line one of the verse goes here.'],
      ['sect', 'Chorus (0:50)'], ['row', 'Wide: the street fills with dancers. Colour pops.', 'Lyric: the chorus.']],
    chars: [['THE ARTIST', 'Lead', ''], ['DANCERS', 'Ensemble', '']],
    places: [['THE STREET', 'Main location.']],
    tips: ['Put timestamps in the section titles so the edit matches the song.', 'Plan a few big images rather than lots of small ones.', 'Shoot extra performance close-ups: they save an edit.'],
  });

  add({
    id: 'podcast', name: 'Podcast / audio drama', fmt: 'audio', aspect: '1:1', length: '10 to 45 minutes',
    blurb: 'Scenes told with voices and sound only. Sound cues show as SFX lines.',
    lanes: ['Cold open', 'Act 1', 'Act 2', 'Outro'],
    beats: [[0, 'Cold open', 'A voice, a sound and a question, in under a minute.'], [1, 'Establish the world', 'Use sound to tell us where we are.'], [1, 'The problem', 'What is wrong?'], [2, 'Reveal', 'The thing we feared or hoped.'], [3, 'Closing line', 'What do you want to leave in their ears?']],
    blocks: [['scene', 'INT. LIGHTHOUSE - NIGHT'], ['sfx', 'Wind against old glass. A slow, rhythmic creak.'], ['char', 'ELI'], ['paren', 'whispering'], ['dial', 'Did you hear that? There is something on the stairs.'],
      ['sfx', 'A step. Another. Then nothing.'], ['char', 'NORA'], ['dial', 'It is the wind. It is always the wind.']],
    chars: [['ELI', 'Keeper', ''], ['NORA', 'Visitor', '']],
    places: [['LIGHTHOUSE', 'Interior, a spiral stair, a small round room.']],
    tips: ['The listener cannot see. Name who is speaking early and often.', 'Use sound to move through space: a door, footsteps, a change of echo.', 'Read it aloud. If a line is awkward to say it will be awkward to hear.'],
  });

  add({
    id: 'game', name: 'Game cutscene / trailer', fmt: 'screenplay', aspect: '16:9', length: '1 to 5 pages',
    blurb: 'Short, visual and about gameplay. Show the world, a character and a reason to play.',
    lanes: ['Opening', 'Middle', 'End'],
    beats: [[0, 'The world', 'One shot that shows the look and the tone.'], [0, 'The hero', 'Introduce the player character in action.'], [1, 'The threat', 'What is in the way?'], [1, 'The hook', 'What makes this game different?'], [2, 'Title card', 'Name, date, logo.']],
    blocks: [['scene', 'EXT. RUINED CITY - DAWN'], ['action', 'Smoke drifts over a collapsed skyline. A HOODED FIGURE stands on a rooftop, wind snapping at her coat.'],
      ['char', 'NARRATOR'], ['paren', 'V.O.'], ['dial', 'They said nothing could live here.'], ['action', 'She drops from the roof. We follow into a sprint, flipping over a fallen sign.'],
      ['trans', 'SMASH CUT TO:'], ['scene', 'TITLE CARD'], ['action', 'Logo slams in with the game name.']],
    chars: [['THE HERO', 'Player character', ''], ['NARRATOR', 'Voice', '']],
    places: [['RUINED CITY', 'Hub and trailer location.']],
    tips: ['Show the game: if the trailer does not look like play, change it.', 'Keep dialogue short. Players skip long cutscenes.', 'Mark in the notes what is real game footage and what is cinematic.'],
  });

  add({
    id: 'blank', name: 'Blank script', fmt: 'screenplay', aspect: '16:9', length: 'any',
    blurb: 'Start from nothing. Choose the script format when you create it.',
    lanes: ['Beginning', 'Middle', 'End'],
    beats: [],
    blocks: [['scene', '']],
    chars: [], places: [],
    tips: ['Press Tab to change the kind of line, Enter to start the next one.', 'Type INT. or EXT. at the start of a line and it becomes a scene heading.'],
  });

  const byId = (id) => T.find((t) => t.id === id) || null;
  /** A plain project (no ids yet) from a template; ids are given by the model. */
  const get = (id) => byId(id);
  return { list: T, get, ids: T.map((t) => t.id) };
});

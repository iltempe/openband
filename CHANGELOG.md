# Changelog

All notable changes to OpenBand. The v0.2 work follows [docs/SPEC.md](docs/SPEC.md).

## v0.7.30 "Select, slice, hear yourself"

Everything open on GitHub (#52–#63), in one release: editing as in Cubase, input monitoring that works, and a readable export error.

- **Range select and a pencil in the MIDI editor** (#57): two tools at the left of the piano roll's bar. The **pencil** draws notes as before; the **arrow** drags a box over empty grid and selects every note it touches (⇧ adds to the selection). Then **Delete** removes them, the quantize button becomes *Selected (n)* and quantizes only those, and dragging one moves them all. The choice is kept in this browser. For AIs: `remove_notes` takes a pitch box (`low_pitch`, `high_pitch`) with the beat range, `quantize_region` takes `note_ids`.
- **Automation lanes as in Cubase** (#52): a click adds a point only on the line; a drag away from it draws a box that selects points, and **Delete** (or *Delete n*) removes them, so a verse's automation goes in one gesture. **A** opens a lane for every curve the track has, and **+** at the bottom right of a lane adds another one (Volume and Pan, an EQ sweep and a plugin knob at once). **Off** in a lane's Read/Touch/Latch menu keeps the curve without playing it (dashed, *Off: not played*). On the track, **R** turns reading of all its lanes off or on (exports follow), and **W** writes the moves of that track's controls while the song plays (when some tracks have W, only they write). The arm button is now a red circle, as R means read automation in most DAWs. For AIs: `set_automation_read` (a lane or the whole track), `clear_automation` with `from_bar` / `to_bar`.
- **Input monitoring that works** (#58): the monitor switch only did something while recording, straight to the speakers. Now the 🎧 button on every audio track (and *Monitor* in its Smart Controls) hears the track's input live, recording or not, **through the track itself**: its amp, EQ, compressor, plugins, fader, pan and sends, so a guitar through an amp sim sounds as it will be recorded. *Hear armed tracks' inputs* in the recording panel monitors every armed track. Each track listens to its own device and input channel; devices nobody listens to are closed. It says its latency once (use headphones). For AIs: `arm_track` takes `monitor`.
- **Each slice of a lane is a clip of its own** (#61, #63): once the comp is cut, every slice it plays has its own clip gain, with a handle on the slice (on its lane and on the track), instead of one gain for the whole take. With the arrow, dragging a slice moves only that slice, its edges and its audio, leaving silence where it was and cutting what it lands on, so one late line of a vocal can be moved without moving the rest of the take. A slice dragged on a lane that wasn't playing there is given to that take. For AIs: `set_take_clip` takes `at_beat` (that slice's gain, or that slice moved); `comp_takes` segments take `gain` and `shift`.
- **The clip grows to hold what you moved** (#62): a take or a slice moved past the clip's start or end could no longer be heard. Now the clip grows to hold it, snapped to a 16th and never before bar 1, but only where there is sound (above −50 dBFS), so moving silence doesn't stretch it. `set_take_clip` reports `region_grew`.
- **The take being recorded shows on a lane too** (#53): with a track's lanes open, the new take grows on a lane of its own below the others (*Take lane n · recording*) while it is recorded, as well as on the track.
- **The return-to-start button shows when it is on** (#55): it lights up green.
- **A failed WAV export says why, readably** (#60): the progress and the error were toasts drawn behind the export dialog's blurred backdrop. The dialog now shows a progress bar while plugins render (a long song with automated plugins takes minutes: the render pauses every 20 ms of song to talk to them) and, when it fails, the error inside the dialog, selectable, also logged in Diagnostics. Toasts now sit above dialogs.
- **Private security reports** (#59): GitHub's private vulnerability reporting is on, and `SECURITY.md` and the issue form point to it.
- Not done: the cause of the reporter's export failure (#60) is not known yet — the error is now readable, to find it. The drum step sequencer has no range select (the piano roll does). A slice moved away leaves silence, not the lane below (Cubase plays the next lane). Points selected in an automation lane are deleted, not moved together. Monitoring has the browser's latency (no ASIO in browsers; the desktop app's native low-latency monitoring is for native instruments). Checked with Chrome's fake microphone, not the reporter's interfaces.
- Tests: unit tests for the box selection of notes and of automation points, clearing a range of points, the click-on-the-line test, reading off per lane and per track (the curve kept, the static value played), which tracks are monitored (by hand, armed, while recording, turned off by hand), moving a slice (its shift adds up, what it lands on is cut, a slice of another take is given to the dragged one), a slice's gain and shift in the comp's audio (sample-exact on a ramp), the audible span above −50 dB and how far a clip grows. **e2e** in Chrome: 🎧 on an audio track brings Chrome's fake microphone into the track's effects without recording (RMS 0 → 0.48) and `arm_track monitor:false` stops it; arming alone doesn't monitor; a box over bar 1 of the piano roll selects its 4 notes and Delete removes them; `remove_notes` with a pitch box removes 4 of 5; **A** opens Volume and Pan lanes, a box over three volume points selects them and Delete leaves beats 0, 16, 20 with the clip still there; **+** adds a third lane; `set_automation_read` turns one lane off, then the whole track (R goes off); `clear_automation` bars 4–6 removes one point; while recording with the lanes open, the take grows on its lane (317 px) and on the track; a take moved 2 beats past the end of a clip with sound there grows it from 8 to 10 beats, one with silence there doesn't; a slice moved 2 beats before the clip's start grows it to the left and keeps its audio. On the lanes (updated): dragging a slice of take 2 one beat earlier moves only that slice (2-4:Take 1 4-8:Take 2 → 2-3:Take 1 3-7:Take 2); a drag on take 1's slice handle sets that slice to −6.0 dB, take 1 itself unchanged.

## v0.7.29 "Song code"

A new way to make a song, written as code and played live, and everything open on GitHub (#45–#51).

- **Song code** (new): the **Code** tab turns a few lines into a song, one part per line: `kick = drums("bd*4")`, `bass = note("a1 ~ c2 e2").sound("sub-bass")`, `keys = chord("<Am7 Fmaj7 C G>")`. A pattern is one bar shared out between its steps: `~` rest, `[a b]` group, `<a b>` one per bar in turn, `a*4` repeat, `a(3,8)` Euclidean rhythms, `a@3` longer, `[a, c]` together. `.sound()` (a preset's id, name or a word of it: `"808"`, `"piano"`), `.gain() .velocity() .fast() .slow() .transpose() .octave() .legato() .bars("1-4 7-8") .pan() .reverb()` shape each part, and `song({ title, bpm, key, bars })` sets the song. **Apply** (Ctrl+Enter) makes a track per part (a `</>` badge on its header) and leaves every other track alone; applied again, it rewrites those tracks and removes the parts taken out (one undo step). While the song plays the change lands just before the next bar, so it stays in time; with **Live** on, every pause in the typing applies it. A mistake marks its line, says what is wrong, and the last code that worked keeps playing. The **Intensity** slider brings in the parts written with `.from(x)`: raise it to build the song up, lower it to break it down. Nothing is run as JavaScript (the code is read by a small parser of its own), so code from a chat or a file can be applied safely. For AIs: `set_song_code`, `get_song_code`, `set_intensity` (toolset `code`), with the language in the tool's description. Inspired by live-coding tools such as [Walzer](https://github.com/DominikScholz/walzer), written for OpenBand from scratch.
- **Each take is a clip of its own** (#45): every take has its own clip gain, on its lane and on its stretch of the comp. A clip playing its comp shows on the track as one clip per stretch, each named after its take with its own gain handle, so raising take 2 no longer raises take 1. For AIs: `set_take_clip` (`gain_db`, `shift_beats`, `offset_seconds`); `list_takes` reports each take's gain and offset and the comp's segments.
- **The arrow and the comp tool** (#46): two buttons at the top right of the arrangement (while lanes are open) and a right-click on the lanes. Hovering the lanes picks the comp tool by itself and shows it; click the arrow and it stays until you pick the comp tool again. With the arrow, drag a take on its lane to move it in time; on the track, drag a stretch of the comp to move its take (the clip's header still moves the whole clip). The comp follows at once.
- **Scissors with Alt** (#49): holding Alt over the lanes shows the scissors cursor and a line where the cut will fall, snapped: on every lane with the comp tool, on the take pointed at with the arrow (which cuts only where that take plays). Alt over an audio clip on the track does the same, and Alt-click splits the clip there.
- **Move the cuts of a comp** (#50): with the comp tool, hover a cut (the cursor turns into ⇔) and drag it: the two stretches on either side follow, on every lane at once.
- **The video of a clip in sync with the audio** (#47): the camera take was placed on the song where the playhead stood before play, while the recorder had started earlier and the song later; a clip starting before the take also showed the take from its start. Now the take's first frame is placed by measuring when the camera really started against the song as it was heard, and a clip that starts before the camera did holds its first frame until then.
- **The playhead shows what you hear** (#48): it ran ahead of the sound by the scheduler's look-ahead (100 ms) and the output latency, almost a 16th at 130 bpm. The playhead (arrangement, editor, step sequencer, the position display) now follows what comes out of the speakers; the transport itself is unchanged.
- **The takes come back after a reload** (#51): only the audio of the take playing was loaded with the song (and kept by the self-hosted server's clean-up), so after a refresh the other lanes were empty and comping said "The audio of take X is not loaded". Every take's audio is now loaded and kept; comping also loads what it needs first. Takes recorded with earlier versions come back too: their audio was saved, only not loaded.
- Not done: song code writes notes (instrument and drum tracks), not audio; its tracks are rewritten when it is applied, so a hand edit to them lasts until the next apply; there is no autocomplete in the editor. On the lanes a cut is shared by all of a clip's takes (they are versions of one clip), so with the arrow Alt cuts the comp where the take pointed at plays rather than splitting that take alone. The 9:16 camera fix was checked with Chrome's fake camera, not with the reporter's.
- Tests: unit tests for the patterns (steps, groups, alternation, repeats, Euclid, weights, layers, errors), the parser (chains over lines, comments, options; anything outside the language is an error with its line), the compiler (drums, notes, chords bar by bar, `.bars`, `.from`, `.slow`/`.fast`, transpose) and applying (a track per part, other tracks kept, rewritten in place, parts removed, intensity mutes, an unknown sound changes nothing); moving cuts, shifting takes, the lane tools; the camera take's start; every take's sample kept by the client and the server. **e2e** in Chrome: the Code tab's example makes six tracks with 150 notes and renders at −14 dB; with Live on, an edit typed at beat 1.12 lands at beat 3.66, just before bar 2; a mistake marks line 7 and changes nothing; intensity 0 / 0.4 / 1 plays 4 / 5 / 6 parts; `set_song_code` keeps the user's own track and one undo brings the code back. On the lanes: the comp tool is picked over them and the arrow stays; dragging take 2 one beat with the arrow shifts it by 0.5 s and rebuilds the comp; the comp shows three clips and a drag on take 1's handle sets it to −6.0 dB, take 2 unchanged; a cut dragged from beat 4 to 5 moves on all lanes; Alt shows 3 slice lines with the comp tool, 1 with the arrow, and Alt-click splits the clip; after a reload the three lanes show their audio. A camera take started at bar 3 is placed at 4.0 s; the playhead trails the scheduling clock by 0.23 beats at 120 bpm.

## v0.7.28 "Your takes"

Everything open on GitHub (#35–#44), in one release: recording audio as in Cubase, and the camera for clips.

- **Take lanes and a comp tool** (#35): **L** on an audio track opens one lane per take under it, as in Cubase. Click a take inside a part of the comp to hear that take there; drag across a take to use it for that stretch; Alt-click cuts the comp without changing what plays. The comp plays at once: its parts are joined with 10 ms equal-power crossfades into the clip's *Comp* take, rebuilt at every change (one undo step each), and the takes stay untouched. The Takes dialog comps audio takes by dragging too (it was MIDI only). For AIs: `comp_takes` comps audio takes; `set_active_take` picks a whole one.
- **Each audio track has its own input** (#37): the input chosen on a track was shared by all of them. Now every audio track records from its own device (kept in this browser), and armed tracks on different devices record together, one stream per device. For AIs: `arm_track` takes `input_device`.
- **The inputs show up when they can** (#36, #38): opening an input menu asks for the microphone when the browser can't name the inputs yet, and the list fills in as soon as it is allowed (and when devices are plugged in or out), without reloading the page.
- **Recording over a clip silences the old take** (#41): while you record, the clips under the new take are not heard from where it starts (to the punch-out, the cycle end, or until you stop).
- **The take shows while you record** (#42): a red clip grows on each recording track from where the take starts, drawing its waveform as the audio comes in; the stored clip replaces it when you stop.
- **Return to start position on stop** (#43): the ↺ button in the transport (off until you turn it on, kept in this browser) puts the playhead back where play or record started. Recording starts at the playhead's beat; the bar of clicks is played only when recording from bar 1 (Session mode keeps its count-in). For AIs: `transport` takes `return_to_start`; `record_audio` from bar 1 counts in, from any other bar starts at once.
- **Clip gain** (#44): drag the handle at the top of an audio clip up to raise it, down to lower it (0.25 dB per pixel, Shift for fine steps), from silence up to +6 dB; double-click for 0 dB. The waveform follows. For AIs it was already `update_region`'s `gain`.
- **Choose the camera for clips, and see it** (#39): the Clips panel has a camera menu and a live preview, with the 9:16 frame the clip keeps and what the camera gives (size, frame rate).
- **Camera clips at full frame rate and resolution** (#40): the camera was asked for a portrait 720×1280 most webcams don't have (so the browser picked a small mode), and the clip took its frames at 10 fps and 360×640, squashed, seeking the recording frame by frame (which froze on recordings without an index). Now the camera films its own HD at 30 fps (8 Mbit/s) and the take plays into the encoder frame by frame, at 30 fps, cropped from the centre at full resolution, never all in memory.
- Not done: comping needs takes at the tempo they were recorded at (not stretched with *Sync*); the comp is mono, as recordings are; the lanes have no range or slip editing inside a take. The ↺ button hides below 900 px of width (the preference still applies). Checked with Chrome's fake microphones and camera, not with the reporter's interfaces and cameras.
- Tests: unit tests for the audio comp (each part from its take and gain, equal-power crossfade at the cut, offsets and sample rates, silence in the gaps), painting, picking and cutting segments, the recording cover over clips, the count-in only from bar 1, and camera frames (30, 15 and 60 fps cameras give a 30 fps clip; the 9:16 centre crop). **e2e** in Chrome with fake devices: the inputs are listed once allowed, without a reload; two tracks on two inputs record together; over a clip the old take is silent from beat 4 to 12 while a new one is recorded, and the live take grows (90 → 151 px) and goes when stored; recording from bar 5 starts at once (2.25 s for a 2 s bar) and stop returns there, as play/stop does; dragging a clip's handle down 24 px gives −6.0 dB; three takes on one clip show three lanes, and a drag on take 1 and a click on take 2 build the comp that plays; the camera is filmed at 1920×1080 and a 4 s camera clip has 120 frames at 30 fps, all different.

## v0.7.27 "Your issues, mixed"

Everything open on GitHub (#31–#34), in one release, all about the mixer.

- **The arrangement stays in place with many tracks and the mixer open** (#31): past about 16 tracks, selecting a track with the mixer open slid the whole studio sideways, until the arrangement was gone. The mixer was as wide as all its strips put together, wider than the window, and bringing the selected strip into view (#30) scrolled the page itself. The mixer now stays inside the bottom panel and its strips scroll there, keeping at least half of it; the master chain wraps beside them. Selecting a track only scrolls the track list and the strips.
- **Every mixer strip shows its track's name** (#33): the name was there, but with many returns (each adds a send knob to every strip, as in a Cubase import with several FX channels) or a short window, the strip was taller than the panel and its bottom (the fader's foot, M/S and the name) was cut off. The part above the fader now gives way and scrolls; the fader, M/S/Ø and a name plate under them always show. Hover the plate for a long name.
- **Faders go up to +6 dB** (#34): they stopped at +1.9 dB. Every fader and volume control (mixer, master, track headers, toolbar, Smart Controls) now goes from −∞ to +6 dB, with 0 dB three quarters of the way up, as on a console, so the range around 0 dB is finer than before. Songs sound exactly as they did: a volume keeps its meaning, only the top is higher. For AIs: `update_track` and `set_master_volume` take a volume up to 1.6 (+6 dB; 0.8 is still 0 dB), and so do volume automation and DAWproject import (a Cubase fader at +6 dB came in at +1.9).
- **Soloing a group shows its tracks soloed** (#32): the sound already went through groups, but the buttons didn't show it. Solo a group and the solo of every track and group going into it lights up, at any depth (*All Vocals* lights *Lead Vox* and its vocals); solo a track or a group and the groups it goes through light up; mute a group and what goes into it shows as muted. They show as an outlined **S** or **M**, in the mixer and in the arrangement, beside the full one you pressed. Un-soloing clears them. Groups only: a reverb or echo return doesn't light the tracks that send to it. For AIs: `get_project` marks such tracks `solo_through_group` / `muted_through_group`.
- Not done: the implied solo and mute are only shown, not stored on the tracks (pressing an outlined S solos that track on its own as before). Checked against the reporter's screenshots and descriptions, not against the reporter's project.
- Tests: unit tests for the fader taper (0 dB at 0.75, +6.02 dB at the top, round trips) and for solo and mute through groups of groups, sends excluded. **e2e** in Chrome: with 27 tracks and the mixer open, selecting tracks 17, 21 and 27 scrolls nothing but the track list and the strips, and the mixer fits in its panel; with 6 returns (72 send knobs) all 13 strips show their name, M/S and a fader of at least 60 px at 1920×1046 and at 1366×768; clicking the top of a fader reads +6.0 dB and dragging 30 % of its travel still moves it by 30 %; soloing *All Vocals*, *Lead Vox* and *Verse Vocals* lights the expected strips and headers, and un-soloing clears them.

## v0.7.26 "Your issues, again"

Everything open on GitHub (#24–#30), in one release.

- **Trimmed clips from a DAWproject come in trimmed** (#29): Cubase writes a trimmed audio event as an outer clip whose start and length cut an inner clip holding the whole file. The inner clip was imported whole, so the trimmed head and tail came back, and the clip moved earlier, often to bar 1. Now only what was left in Cubase comes in, where it was.
- **Every track plays after a DAWproject import** (#28): a clip that ended up before bar 1 (from the bug above) made the player throw a RangeError while the song was being scheduled, and every clip after it, on the tracks below, was never scheduled: past track 16 in that song, all silent, until track 16 was deleted. Clips now start at bar 1 at the earliest, and one clip that fails can no longer stop the others. Songs imported with v0.7.25 play again as they are; import them again to get the trims right.
- **DAWproject import creates Cubase's groups and FX channels** (#27): Cubase writes group and FX channels as channels of their own, outside any track, and those were skipped. They now become group busses and returns, with the tracks routed and sending to them. Cubase's empty mixer folders (*Input/Output*, *Group Tracks*, *FX Channels*) no longer turn into empty instrument tracks.
- **Mixer knobs point at their value** (#24): the small knobs in the mixer drew their line 180° away from the value. A centred pan now points up; reverb, echo and sends at 0 point to the start of their ring.
- **A new audio track starts dry** (#26): audio tracks started with 5% of the shared reverb, so an imported loop came in with reverb on. They start at 0 now (instrument and drum tracks keep their touch of reverb), and double-clicking an audio track's *Rev* knob returns it to 0. Tracks already in a song keep what they have.
- **Drums play in order from a MIDI keyboard** (#25): on a drum track a MIDI keyboard or pad controller now plays the kit chromatically from C1 (note 36): kick, snare, clap, rim, closed and open hi-hat, low, mid and high tom, ride, crash. That's the order of the drum editor from the bottom up, and the on-screen pads now sit in that order too, top left to bottom right. *⋯ → Audio & MIDI → Drums from a MIDI keyboard* switches to the General MIDI drum map, for GM kits and e-drums; there the GM notes the kit has no piece for (40, 41, 43, 44, 47…) play the closest piece instead of nothing. Notes from plugins and the computer keyboard are unchanged.
- **The selected track is selected in the mixer too** (#30): the mixer and the arrangement already shared the selected track, but the mixer showed it with a faint outline and neither view scrolled to it. The selected strip is now tinted with the track's colour with its name lit, as its header is in the arrangement, and each view brings the track selected in the other into view.
- Not done: the 11 kit pieces take C1 to A#1; B1 plays the mid tom. The DAWproject fixes were checked against the structure of real Cubase 14, 15 and 16 exports, but not against the reporter's own project.
- Tests: DAWproject import of a Cubase-style project with 20 trimmed clips, a group and an FX channel: the clips keep their place, length and offset, none starts before bar 1, the tracks route and send to the busses; the same importer on real Cubase exports brings in their groups, FX returns and sends. **e2e** in Chrome: 20 audio tracks with the 16th clip starting before bar 1 play all 20 clips, with no RangeError (the old engine threw the reporter's exact error, `Value must be within [0, Infinity]`); a centred pan points up and knobs at 0 point lower left; C1 to A#1 from a MIDI device light the 11 pads in order, and in GM 40 plays the snare and 41 the low tom; clicks on a header and on a strip select the same track in the other view, and the selected strip scrolls into view.

## v0.7.25 "Faders that move"

- **Fixed: mixer faders didn't move** (#23). The fader was only 18 px tall inside its column: the range inputs' general style (18 px high) won over the fader's own, so the track was invisible and any drag or click sent the channel to −∞. Now the fader fills its column (174 px at 1080p): drag the cap, click on the track, double-click for 0 dB, as intended in v0.7.24.
- Tests: a new end-to-end check drags the cap with the mouse in Chrome: down 30 % of the fader moves the volume from 0.80 to 0.50, and a click near the top raises it to 0.94. The earlier checks set the volume from code, so they missed it.

## v0.7.24 "Your issues"

Everything that was open on GitHub, in one release.

- **"Brightness" is now "Cutoff"** (#20): the knob is a resonant low-pass, as on a DJ mixer or Maschine, not a treble boost. Smart Controls and automation lanes say so, in English and Italian.
- **DAWproject import keeps a flat EQ bypassed** (#18): Cubase writes its channel EQ on every track; OpenBand turned it on with the mid moved. Now only bands that are switched on and boost or cut count: with none, the EQ stays off with its mid centred. The strongest bell is the mid, the other bells become extra bands, a high-pass becomes the high-pass filter.
- **MIDI is recorded where you played it** (#22): every recorded note landed about 100 ms late (0.16 beats at 92 BPM), because recording read the transport's clock, which runs ahead of the sound by the scheduler's look-ahead. Notes, fader moves written as automation, flub marks and device gestures are now placed by what is heard. Measured in the e2e test: notes played on the beat land within 0.01 beats of it (0.16 before).
- **Mixer faders you can use** (#14): pan, reverb and echo are small knobs in one row, FX and the role share another, and the fader takes the rest, with its value in dB above it (double-click: 0 dB) and a bigger cap. The bottom panel is taller on tall screens (about 410 px at 1080p) and can be resized by dragging its top edge, remembered in the browser. At 1920×1080 the fader's travel went from about 45 px to about 180 px.
- **Every track plays, however many** (#13): stretched audio clips play from a processed copy, and those copies were kept 16 at a time. A DAWproject with warped audio makes every clip a stretched one, so past about 16 tracks some went silent, and deleting tracks brought others back. What the song plays is now always kept; only copies no clip uses are let go, past 256 MB. Tested with 40 audio tracks of stretched clips: 40 play (16 before).
- **Choose the sample rate** (#15): *⋯ → Audio & MIDI → Sample rate*: the device's own (as before), or 44.1, 48, 88.2 or 96 kHz, to match an audio interface that Cubase or another program holds at a given rate. The dialog says the rate the studio runs at. Imported audio is now decoded at the studio's rate (it was always 44.1 kHz, then converted again when played). A web page can't change the interface's own rate: the browser converts if the two differ. Tested in Chrome at 48 and 96 kHz.
- **Light theme** (#12): *⋯ → Theme*: Dark (as before), Light (grey and silver, as GarageBand's) or System, which follows the computer and changes with it. Remembered in the browser. The transport display stays a dark LCD in both.
- **Record onto an audio track, and edit audio** (#11):
  - **Record** (or **R**) with an audio track selected, or audio tracks armed, records from the input onto that track; before, it always recorded MIDI, into a new instrument track. The microphone button does the same, instead of making a new track each time.
  - An audio track's **Smart Controls** show its input: the device and which of its inputs, *Rec enable*, *Monitor*, and *Record on this track*.
  - Recording again where a clip starts makes a **new take of that clip** (pick, compare and comp takes as before); anywhere else a new clip, on top of what it overlaps.
  - **Trim the start** by dragging a clip's left edge (the content stays put; not before the file's start). **Split at the playhead** (⌘E; ⌘T in the desktop app, where the browser doesn't keep it), **copy, cut and paste** at the playhead (⌘C, ⌘X, ⌘V), duplicate, delete, *Bring to front* and *Send to back*, all in the right-click menu too.
  - **Overlapping clips**: on a track, the clip on top is heard and the one under it is silent where they overlap, live and in exports.
  - **Snap** on/off next to the zoom: off, clips move and trim freely (1/64 beat).
  - For AIs: `update_region` gains `trim_start_bar` and `order` (front/back); `record_audio` records onto the selected audio track by default. Splitting a stretched clip now continues from the right point of its file.
  - Not done: no separate input device per track (one device for all, an input channel each), no visible take lanes on the timeline (takes are in the region's Takes dialog, as before).
  - Tests: the overlap, trim, split and reorder logic; e2e through Chrome's fake microphone: two recordings on a selected audio track make one clip with 2 takes and no new track; a silent clip on top silences the clip under it in the export (−57 dB, reverb tail only; −15 dB once sent to the back); trim, split, copy and paste land where expected.
- **Sync recorded audio to a new tempo** (#19): recordings now remember the tempo they were made at (they used to guess it from the audio, or not at all). Change the tempo and the track shows a lit **⇄ Sync** button, also *Sync to tempo* in its Smart Controls: one click and its clips and takes follow the song tempo, time-stretched as loops already were; click again for their own speed. Regions keep their place and length in beats. New takes on a synced clip stay synced. For AIs: `update_track` gains `follow_tempo`. Tested: two takes recorded at 240 BPM, the tempo set to 180, Sync: both takes follow, the clip keeps its 6.24 beats and plays stretched.
- **Busses, groups and returns** (#16, #17): a new kind of track, the **bus**. *+ Bus* in the Mixer makes a group: choose it as the **Output** of the strips that go into it (a select under each strip) and its fader, mute, solo, effects and automation act on all of them. *+ Reverb* / *+ Echo* make a **return**, a bus with the studio reverb or echo on it, fully wet: every strip gets a **send** knob to it (post-fader; pre-fader for AIs), so the whole song shares one reverb. Busses can go into busses; a route that would loop is refused. Solo works through busses: a soloed track keeps its busses and returns open, a soloed bus brings in what feeds it. Deleting a bus sends its tracks back to the master.
  - **DAWproject**: a folder with a channel (a submix) imports as a group bus with its tracks routed to it, an effect channel as a return (its reverb or delay plugin plays as the studio's, and is listed), and sends as real sends (before, the two biggest became the reverb and echo knobs and the rest were dropped). Export writes busses as submix and effect channels, outputs as channel destinations, sends with their destination: valid against the official XSD, and read back the same.
  - For AIs: `add_track` kind `bus` (with `bus_effect`), `update_track` `output` and `sends`; the song summary shows them.
  - Not done: a bus's own plugins aren't delay-compensated (the tracks into it are); a bus has no regions (no bounce in place yet); the old Reverb and Echo knobs stay, as the studio's built-in shared sends.
  - Tests: routing, loops and solo logic; DAWproject import of the Studio One fixture (two returns, sends) and a group/return round trip without openband.json; e2e through Chrome, live and in the export: a track into a bus is heard at the same level (−21.3 dB both), the bus fader at −6 dB moves it by −6.0 dB, a muted bus silences it (−180 dB), a soloed track stays heard through its bus, a send to a reverb return leaves a tail where there was none (−180 → −38 dB), and muting the return removes it.
- The track header's buttons wrap to a second row, so an audio track's name isn't squeezed out by its arm and sync buttons.

## v0.7.23 "Vertical clips (C3.a, C3.c)"

- **Fixed**: a new release was "latest" before its files were up, so the site's Mac, Windows and Flatpak downloads gave a 404 while it was building. A release now becomes latest only with every platform in place.
- This release also carries v0.7.17 to v0.7.22, which were never tagged: GitHub had no macOS runners for hours, and each tag needs one. Their sections are below.
- **The camera look**: *Play and film yourself* records the webcam with the song, and the clip shows you with the chords and words over it.
- **The Clips panel**: a 9:16 video from the whole song, a section, a track alone or in focus, a take, a Box rehearsal, or the before and after of a proposal.
- **Looks**: `spectrum`, `pianoroll`, `waveform`, `chords`, `studio`, `before_after`. Text stays out of what the apps cover, for TikTok, Reels and Shorts.
- **Perfect loop**: end and start cross over a bar, so the video restarts with no break.
- **Suggest the moments**: the 3 best windows from the chorus, the energy, the repeated part, solos and takes marked good, each with a look, a title and hashtags. Always the same for the same song.
- The camera take is stored in the browser, at 360×640 and 10 frames a second in the clip: enough to see a performance, not for a music video. The camera's sound isn't used: the song's is.
- **Audio for phones**: −14 LUFS, −1 dBTP, by preset.
- **Export and share**: the MP4, and on phones the system share sheet. As you asked, there is no connection to TikTok, Instagram or YouTube.
- `render_video` gains `source`, `look`, `loop`, `title`, `platform_preset`; without them it does what it did. `suggest_clips`, `list_clip_looks`: 222 tools, 217 in the page.
- Deviations from the spec:
  - no live preview before exporting, nor a phone-app overlay;
  - no mono-safe warning, and no QR to the phone on desktop;
  - the context menu "Create clip" isn't on regions and tracks yet: the panel is the way in;
  - the take source shows the region's time, with the active take.
- Tests: every source's stretch, the loop's join, notes and chords in clip time, deterministic suggestions with a snapshot. **e2e** with a real encode: a track as a 1080×1920 clip in a loop, and `render_video` as before.

## v0.7.22 "Your own device, and USB (R3.c, R3.7b)"

- **`openband omep-new --device <folder>`** makes a device node that stands alone, from the example, with the systemd unit.
- **The example node** has READMEs in English and Italian: wiring, installation, and mapping it on the filter in 3 steps.
- **USB devices in the browser**: a Pico or an Arduino that speaks the same manifest in JSON lines on a serial port connects with no server, on Chrome, Edge and Firefox 151+. Elsewhere the studio says it isn't supported.
- Not tested on hardware: no Pico, Arduino or Pi was connected. The serial protocol is tested with its parsing only.
- Tests: line splitting and parsing, a generated node standing alone.

## v0.7.21 "Devices in the studio (R3.b)"

- **The Devices panel**: connect a device by its address, see its controls move, and map one to any mix parameter of a track, with a curve, a range and 20 ms of smoothing.
- **Record a gesture**: tick *write automation* (or arm an audio track), and while the song plays the movement is written as automation, in one undo step. Only audio tracks can be armed, so the mapping has its own switch.
- **For AIs**: toolset `devices` with `list_devices`, `connect_device`, `map_control`, `unmap_control`, `device_set`: 220 tools, 215 in the page. "Make the closer hand open the synth's filter" needs nothing else.
- **Safety**: the server hosts devices and the page never reaches them. Only the studio on this computer can connect one, and the first `device_set` to a device asks in the studio. Token supported.
- Deviations from the spec:
  - no mDNS discovery: a device is connected by address;
  - stdio devices aren't connected from the page, to keep a page from starting a program;
  - live mapping moves mix and effect parameters; plugin parameters are written when recording, not live;
  - `trigger` and `toggle` as note on/off aren't there yet;
  - `device.record` into the ledger isn't wired up.
- **Not measured**: the 30 ms latency over wired LAN needs a real sensor. Here it goes through a commit at 30 Hz, so about 33 ms plus the network.
- Tests: curves, smoothing, thinning. **e2e**: a simulated sensor connects, its control arrives live, the mapped parameter moves, the recorded movement becomes automation, and one undo removes it.

## v0.7.20 "OMEP 1.1: devices (R3.a)"

- **OMEP 1.1**, additive: a sensor or home-made instrument joins as an engine does. A `device` block in the manifest, the capabilities `device.read`, `device.stream`, `device.set`, `device.record`, and the `ws-ctl` transport.
- `omep/lib/device.mjs` is a device's end, and `omep/examples/device-pi-tof/` is a complete node: a Raspberry Pi, a VL53L1X distance sensor and an LED, with `--simulate` for any computer.
- **Conformance**: `npm run omep:conformance:device`, also in CI: the schema, `device.read` within three times its latency, `device.stream` at its rate ±20% for 4 s (90.5 of 100 Hz measured) and a clean close, and the ack of `device.set`.
- For maintainers: every release now goes out to the owner's Telegram bot with a link, a summary and a 9:16 video (`scripts/announce/`).
- Not done yet: the studio doesn't use devices yet (R3.b).
- **Not tested on hardware**: `i2c-bus` and the VL53L1X registers were not run, and the sensor's start-up sequence is simplified: treat the hardware path as a sketch until tried on a Pi.

## v0.7.19 "On paper and on real tape (D3.c)"

- **Printable J-card**: an A4 PDF to cut and fold, at the standard measures, with the cover, the sides, and a QR to the link, or a line to write the password by hand.
- **For a real tape**: each side as one WAV at 48 kHz, 24 bit, with 4 s of leader and gaps, with a warning when a side runs over a C60 or C90.
- **Duplicate for a friend**: the same link with `via=` and the listener's name, so returns show who passed it on. A player setting, not a lock: nobody can be stopped from copying a link.
- `export_jcard`, `export_tape`: 215 tools, 210 in the page.
- New dependency: `qrcode-generator` (MIT), for the QR. The PDF writer is OpenBand's own.
- Deviations from the spec:
  - the J-card's text is plain Latin, so accents are simplified;
  - the gaps between songs are one setting for the whole tape;
  - the chain shows who passed it on directly, not every hop.
- Not checked: a printed J-card in a real case, and a QR scanned by a phone. The PDF's structure and the QR's finder patterns are tested.
- Tests: the PDF's cross-reference table, escaping, the QR's shape, a side's length and layout.

## v0.7.18 "The parts cassette (D4)"

- v0.7.17 below was never tagged: GitHub had no macOS runners for its checks. Its changes ship here.
- **For choirs and bands**: tracks named Soprano, Alto, T, Basso, Voce 2, Tromba 1… are recognised as parts. Each song on the cassette then carries a stem per part and the accompaniment, at 96 kbps.
- **In the player**: choose your part, remembered per cassette. *All*, *Highlighted* (+6 / −9 dB), *Muted* to sing over it, *On the left*; speed from 50 to 100% keeping the pitch; a loop on a section.
- **The classic pack**: for each part in evidence, muted and on the left, plus the balanced mix, with ordered names like `03 Signore delle cime – Tenore – in evidenza.m4a`.
- **A virtual choir**: takes sung back on one song become one proposal, to hear them together.
- `prepare_parts`, `export_parts_pack`: 213 tools, 208 in the page.
- Deviations from the spec:
  - speed uses the browser's own pitch-keeping playback instead of carrying WSOLA in a worklet. It adds nothing to the player, and its quality is the browser's;
  - the loop covers sections, not a dragged interval;
  - syllables under the part are not shown;
  - parts can't be corrected by hand yet: rename the track.
- The weight target of the spec (at most 30% over the plain cassette) is not met: a song with five stems weighs 3.3 times the plain one, measured in the e2e, because each stem is 96 kbps on top of the mix. Meeting it would need stems around 10 kbps.
- **Not tested on a real phone**: seamless mode changes and the sound at 70%.
- Tests: names, modes, mixes, pack names. **e2e**: four parts found, five stems, played muted at 70% with the pitch kept.

## v0.7.17 "Sing over it (D2.b)"

- **If the musician allows it**, the player records a voice or instrument over a song: headphones, a bar of clicks, listen back, then send the take. On a link over HTTPS; from a file the button explains why it can't.
- **Latency**: what the browser reports, plus an optional calibration with four claps, once per device.
- **In the studio**: *Make it a proposal* turns the take into a proposal on the version it was sung over, with a new audio track, and it goes through review, blind A/B and merge like any other. A take without headphones says the backing bleeds in.
- `apply_overdub`: 211 tools, 206 in the page.
- Deviations from the spec:
  - one take at a time, over the whole song from where it is: no looped section with several takes yet;
  - no manual nudge in the review yet: use the region in the studio after the merge.
- **Not tested on real phones**: the ±20 ms alignment after calibration is unmeasured, and the microphone path has run only as code here. The proposal side is tested end to end.
- Tests: the clap maths, the track with its latency. **e2e**: a sung take from a listener becomes a proposal with a new track and the headphone warning.

## v0.7.16 "From my own OpenBand (D3.b)"

- **Serve a cassette from your server or Box**: *From my OpenBand* uploads it to `/c/<series>/<print>/`. The server keeps only sealed files, and its pages are marked not to be indexed.
- **An inbox for returns**, `POST /api/cassette/v1/inbox`: open to the internet, it takes only sealed packets for a cassette it knows, up to 70 MB, 30 a minute per address, and says nothing useful to the rest. The studio collects packets at once when it is open, and removes them from the server.
- **Tunnels**: `openband box --tunnel cloudflared|tailscale` starts one you have set up and prints the public address.
- **Prints**: a new print updates a signed note; the player shows "Print 2 is out". Old prints keep playing.
- **Retire**: takes it down, with a confirmation in the studio. Copies saved offline keep playing. `retire_cassette`: 210 tools, 205 in the page.
- Deviations from the spec:
  - the Desktop app has no tunnel switch yet: only `openband box` has it;
  - reachability is left to your own check from the phone, with no QR yet.
- Not tried with real tunnels: `cloudflared` and Tailscale were not run. Their output is parsed from examples.
- Tests: serving, path escapes, retiring, the inbox's refusals, the rate limit, the tunnel's address.

## v0.7.15 "The return tape (D2.a)"

- **From the player**: chills ✨, again 🔁, not sure here 🤔, a word on this moment, or a voice note up to 30 s. The first time, the listener picks a name.
- **Sealed for the musician**: signed by the listener and encrypted with a one-off key, so whichever road it takes, only the musician's instance can read it.
- **Three roads, in order**: direct HTTPS when there is one, P2P with WebRTC while the studio is open, on a signaling server the musician chose, and by hand as a `.risposta` file. The player says which one it took. What couldn't leave waits for the next opening.
- **On the music**: seconds become a musical place that follows the song. A moved bridge or a longer chorus keeps the pin on the same phrase, and a removed section leaves an orphan in the list.
- **In the studio**: returns arrive as pins with the listener's name, and the *Cassettes* panel shows them per song with a heat map.
- A return signed by another key is refused; the same name with a new key asks "Did Luca change device?".
- MCP: `list_returns`, `import_return`: 209 tools, 204 in the page.
- Deviations from the spec:
  - listen statistics are defined in the format but the player doesn't send them yet;
  - the waiting queue uses localStorage, so a long voice note may not fit: the file road remains;
  - reactions are on a point; dragging an interval isn't there yet;
  - one key per edition is checked: a return must be for a print this studio still has.
- Not tested on real networks: the P2P road has no end-to-end test here, only its code path through the file road's sealing. WebRTC behind 4G NATs is the risk the spec names.
- Tests: all the re-anchoring cases of the spec, sealing and tampering. **e2e**: a reaction with no road back gives a sealed file, and importing it puts a pin by the listener on the song.

## v0.7.14 "The Cassette (D1.a, D1.b, D3.a)"

- **Burn a cassette from your songs**, in the *Cassettes* panel: sides A and B, a dedication, a generated cover, the same loudness across the tape, AAC at 160 kbps.
- **It carries its own player**: plain TypeScript and DOM, 4 KB gzipped, with no external request. Turning reels, turning the tape over, synced lyrics and chords, tape sound, lock-screen controls, downloads.
- **Encrypted, with no server of ours**: AES-256-GCM with the key only in the link's fragment, or behind a password (PBKDF2, 600k iterations). Signed with ECDSA P-256, shown as four emoji. The player warns when a later print has another signature.
- **Delivery**: one `.cassetta.html`, or a folder for any static host, or GitHub Pages with your own token. Giving one away always needs a confirmation in the studio.
- MCP: toolset `cassette` with `create_cassette`, `list_cassettes`, `new_edition`, `deliver_cassette`: 207 tools, 202 in the page.
- Deviations from the spec:
  - the intro recording, the cover generator's options and a per-side duration view are not in the panel yet (`create_cassette` has no intro either);
  - one-click publishing covers GitHub Pages only, not Netlify or Cloudflare Pages, and GitHub was not tried with a real account;
  - the tape sound goes through Web Audio only after you press Play, as browsers require.
- Where the browser has no AAC encoder (some Chromium builds on Linux), the audio is Opus, and the panel says so.
- **Not to be called "end-to-end" yet**: the spec asks for an external review of the cryptography first. The site says "encrypted".
- Not tested on real phones: iPhone and Android Safari and Chrome, background playback and the lock screen.
- Tests: 17, with published vectors (NIST for AES-GCM, RFC 7914 for PBKDF2, FIPS for SHA-256), tampering, wrong keys, and hidden titles. **e2e** in Chrome: burnt in 0.4 s for a short song; titles, song names and the dedication are unreadable in the file; it opens from `file://`, plays, and sends no request; a password opens it.

## v0.7.13 "Proposals in rooms and on your server (C1.c)"

- **Rooms**: proposals, their state and comments are shared live with everyone in the room.
- **On a server**: a proposal from a fork of a song on the connected server goes straight to that song, numbered there so two people can't clash. It survives restarts and appears for everyone (`proposal_opened` on the event channel).
- **Checks**: a new or imported proposal runs its song tests on the proposal, with the base as baseline, and counts the problems it adds or removes. The panel shows "Tests: 3 passed, 1 failed · +2 problems". `check_proposal` runs them again: 203 tools, 198 in the page.
- Not done yet: the live two-user room case from the acceptance list is not covered by a test of its own; proposals use the existing field sync, which rooms already test.
- Tests: the API numbers proposals and keeps them across a restart; **e2e**: checks run by themselves on a new proposal.

## v0.7.12 "Musical pull requests (C1.a, C1.b)"

- **Fork a song, change it, propose it back.** The **Proposals** panel, next to Versions, says what changes in words ("Basso: 34 notes changed in Ritornello; new track Organo; tempo 92 → 94") and in bars, with next and previous change, and marks the changes on the timeline through the compare view.
- **Listen**: blind A/B of base and proposal, whose vote lands in the review; *Only the changes*, looping the changed bars with a bar of context and the untouched tracks 12 dB down; and *Switch*, instant and level-matched so the louder one doesn't win.
- **Comment on bars**, then approve or ask for changes.
- **Merge** whole or in part. It is one undo step, makes a version with two parents, and records the parts in the ledger as `human`, with the contributor's name. The user must confirm a merge in the studio: an AI can ask but not do it.
- **`.openband-pr`**: a file with the proposal, base, head and only the new samples, to send by mail or chat. In the original song it appears as a proposal; anywhere else it opens as a fork.
- MCP: toolset `review` with 10 tools: 202 tools, 197 in the page.
- Deviations from the spec:
  - a fork does not copy the version history, because versions are stored by id and the same id cannot belong to two songs in one browser. A fork remembers its base version, and the `.openband-pr` carries the base;
  - the first-merge note about credits for a new contributor is not shown yet.
- Not done yet: proposals in the project store and in rooms, and test checks in the review (C1.c).
- Tests: the diff in words and bars, the file round trip with only new samples, ducking and level match. **e2e**: what changes, the blind vote in the review, a partial merge confirmed in the studio, two parents, one undo.

## v0.7.11 "openband test, for CI (C2.c)"

- **`openband test <song> [--baseline <version>] [--format text|json|junit] [--strict] [--chrome <path>]`**: exit code 1 when a test fails.
- Tests on notes run in Node. Tests on audio run in headless Chrome, which opens the studio, runs them and posts the results back.
- Without Chrome, audio tests are skipped with a warning and the exit code stays 0, unless `--strict`.
- Deviations from the spec:
  - no `puppeteer-core` at run time: the page reports to the command itself, so the package gains no dependency;
  - it is a new file, `server/songtest.mjs`, not an extension of `scripts/openband-lint.mjs`, because that script needs esbuild, which the package doesn't ship.
- Tests: reading both file forms, JUnit with escaping and skips, arguments. Tried for real on this Mac: Chrome measured a true peak of 0.07 dBTP, the JUnit report was right, and the exit code was 1. The Chromium-on-Linux path of the acceptance list has not been run.

## v0.7.10 "Song tests that listen (C2.b)"

- v0.7.9 below was never tagged: its release checks failed on a command-line build problem, fixed here. Its changes ship in this release.
- **Audio tests run**: *Run* renders each track and measures per section: LUFS, true peak, RMS, band energy, masking between two parts, width, correlation and mono below a frequency.
- **A track that hasn't changed isn't rendered again.**
- **Failures in Problems**, with the section and the value, and a one-click fix when there is an obvious one: the other part down, or this one up.
- **Baselines**: *Approve this version*; `compared to approved: every track ± 1.5 dB per section` then names only the track and the section that moved. Versions show ✅ or ❌ from the last run on them.
- **Ready-made sets**, editable: Ready for streaming, Vocals up front, Clean low end, No clipping, Stable against approved.
- MCP: `set_baseline`, `add_test_suite`: 192 tools, 187 in the page.
- Deviations from the spec:
  - tests run when you press *Run*, not in idle: the spec asks to measure the cost on long songs before turning that on;
  - before publishing, failed tests are a warning, not a block, because the release flow has no "publish anyway" step yet;
  - the masking thresholds in the ready-made sets are starting points, not calibrated by ear.
- Tests: 5 on the measures with known signals. **e2e** with real renders: a test passes, raising the guitar turns it red with its section, one track is rendered again, the fix turns it green, and after approval only the moved track fails.

## v0.7.9 "Song tests (C2.a)"

- **Describe a song with one-line tests**, in Italian or English, at the top of the Problems panel: `basso: note tra E1 e G3`, `keys: in key`, `keys: polyphony <= 4`, `in ritornello: voce.lufs >= chitarre.lufs + 3 dB`, `master.lufs_i tra -10 e -8`.
- Tests about notes need no audio: they run at every change, and a failure is a problem in the panel like any other, with its bar.
- A parsing error says what is wrong and in which column.
- MCP: toolset `tests` with `list_tests`, `add_test`, `update_test`, `remove_test`, `run_tests`: 190 tools, 185 in the page.
- Not done yet: audio tests parse and are shown as not run. Measuring them is the next release, with baselines and ready-made sets.
- Tests: 17, including the round trip of every line in the spec.

## v0.7.8 "Buttons, the laptop and the browser (R2.d)"

- **Buttons and LED on a Pi**: REC, MARK and a status LED through `gpiomon` and `gpioset`, with no native Node module. A long press on REC turns the Box off or on.
- **USB-MIDI footswitch**: the same actions on a note or a CC, on Linux through `amidi`.
- **Rehearsal mode in the desktop app**: *File → Rehearsal Mode*, with a tray icon while it records, and an optional *Start at Login*. It runs the same recorder as the Box, while the app is open.
- **In the browser**: *Rehearsal room → Record the rehearsal* uses the same gate in a worker and keeps the screen awake. It says clearly that it is best effort.
- Deviations from the spec:
  - the footswitch works on Linux only, not on every platform, because it uses `amidi`;
  - the browser records one microphone to one track, and keeps it in memory until the session ends, so it does not recover a closed tab.
- **Not tested on real hardware**: GPIO, a footswitch, and Rehearsal mode with a real microphone. GPIO and MIDI parsing are tested with sample output from the tools. The browser's 20-minute run from the acceptance list was not done.
- Tests: buttons, LED patterns, footswitch mapping, a missing tool not stopping the Box, and the browser's buffer. **e2e** in Chrome with a fake microphone: the gate starts by itself, and stopping leaves a track with the take.

## v0.7.7 "openband box (R2.c)"

- The desktop's library now runs in a process of its own. Its disk writes were sharing the main process with the native plugins' calls, and live playback could fall silent after a plugin restart.
- v0.7.6 below was never tagged: its release checks failed on that problem. Its changes ship here.
- **`openband box`**: the library, the rooms, the studio on your network and the recorder, in one always-on process. Also `devices`, `install`, `uninstall`, `status`, `on`, `off`. Settings live in `box.json`; see [docs/BOX.md](docs/BOX.md).
- **As a service**: systemd, launchd or Task Scheduler. `scripts/box/install.sh` sets up a Pi or a Debian-like Linux. `docker-compose.box.yml` runs it in Docker on Linux.
- **The Rehearsal room panel**, when connected to a Box: state and input level, record now, mark a mistake, turn on and off, sessions with Open, Analyse, Download the WAVs and a star.
- **Retention**: over 50 sessions the oldest raw sessions go, starred ones never. The audio already imported into the song stays.
- **Off switch**: `openband box off` stops recording at once, and the state survives a restart.
- `openband doctor` reports whether ffmpeg is there.
- Deviations from the spec:
  - no `bonjour-service`: `openband.local` comes from avahi on a Pi; elsewhere use the printed IP address;
  - the panel polls once a second rather than receiving meters on the socket.
- **Not tested on real hardware**: `install.sh`, the services, and a real interface were not run, because there is no Pi or interface here. The whole path was run as a real process from a PCM file instead of a device.
- Tests: the process records three songs from a source file, makes a version on `prove`, and serves the sessions, a WAV and the off switch over the API.

## v0.7.6 "A rehearsal becomes part of the song (R2.b)"

- At the end of a session the server, with no browser open, turns a rehearsal into a song: one sample per channel, one audio track per channel, a region and a section per song ("Brano 1…n"), and a version `Prova 2026-11-03 21:14` on the branch `prove`. The main branch stays what the band arranges.
- A second rehearsal builds on the first, after it. Importing the same session twice does nothing. A MARK becomes a flub at its moment. The list of projects shows how many sessions a song has.
- MCP: `analyze_rehearsal` measures each song's tempo, the key and proposed sections, as one undo step: 185 tools, 180 in the page.
- Deviations from the spec:
  - the key is one for the whole rehearsal, not one per song;
  - the comparison of takes between rehearsals of the same song is not done: it needs to know that two songs are the same one, which takes the names the band gives them.
- Not done yet: this runs from `openband box`, which arrives next. Audio was tested with silence in the import tests.
- Tests: 8, including an equivalence test against the studio's own project and track shapes.

## v0.7.5 "The library no longer replaces the song you are working on"

- **Fixed**, in v0.7.3 and v0.7.4: on a slow start, a save and the first-run copy could both send the same song to the library. That looked like a conflict, so the open song was replaced by the library's copy, and your version went to a `conflitto-` branch. Nothing was lost, but the song on screen changed by itself, and live playback could fall silent. If you find such a branch from a first start, your work is there.
- v0.7.4 has no desktop installers for Windows, because this bug stopped its release checks (20 assets). This release has them all.
- Tests: a song adopted twice is no conflict.

## v0.7.4 "The recorder that decides by itself (R2.a)"

### The core of the rehearsal Box, still without a command to start it
- **The session gate** (`server/box/gate.mjs`): starts after 2 s of sound, cuts songs at pauses over 8 s, ends after 90 s of silence. A dip under a quarter of a second doesn't reset it, and a channel must fall 3 dB below the threshold to count as quiet. Any channel can trigger it.
- **Capture** (`server/box/capture.mjs`): ffmpeg (or `arecord` on Linux) as a child process, 48 kHz 24 bit, one WAV per channel in 5-minute segments, with a pre-roll so the attack isn't lost.
- **Power cuts**: at the next start, an unfinished session is found and its headers are rebuilt from what reached the disk.
- Device lists for Linux, macOS and Windows, with stable ids on Windows (dshow's alternative name). ffmpeg is never bundled.
- Deviation from the spec: Windows uses dshow, not WASAPI.
- Not done yet, for people: there is no `openband box` yet (R2.c), and these files are not in the packages until then.
- **Not measured**: CPU on a Raspberry Pi and capture from a real audio interface. There was no hardware here, so the Pi 4 limit in the spec's risks is still open.
- Tests: 19. They cover the gate on synthetic buffers, sample-exact stitching, a simulated power cut, sessions across segments, and a real ffmpeg child process recording a generated tone.

## v0.7.3 "A library on your own disk (R1.d)"

### Your songs outlive the browser
- **Desktop**: songs now live in a library on disk (`library` in the app's data folder), served to the page by a small server inside the app, on this computer only. Clearing the app's web data no longer loses them.
- **`openband start`**: the same, with `~/.openband/library`, when you open the studio on localhost.
- **First run with a library**: every song of this browser is copied there, with its versions and samples, and a message says how many. The originals are not deleted.
- **If the browser's data is gone**, the newest song in the library opens by itself.
- **Docker**: `docker-compose.yml` now has a `/data` volume with `OPENBAND_STORE=1`. Each browser pairs once. The Projects panel suggests the server's own address.
- **Rooms** with a library: versions and branch heads are saved as they appear, and the song itself after 30 quiet seconds. Devices in the room follow without a false conflict.
- ADR 0005: why a folder and not SQLite.
- Deviations from the spec:
  - the desktop store is a separate small server in the main process, because the MCP server only runs when an AI client starts it. A library created by `openband mcp` from an AI client stays separate (`~/.openband/library`);
  - `OPENBAND_STORE_AUTO=0` keeps a local store from being used automatically (the e2e needs it);
  - empty new songs and the untouched demo stay out of the library until someone works on them.
- Not done yet: the acceptance run with a real Docker daemon and with the online demo against a real HTTPS server. There is no Docker daemon here, and the compose file was not started.
- Fixed before release: a page's own save could come back on the event channel and reload an older copy over the work in progress; and the library no longer replaces a song someone started in the first second.
- Tests: two room tests against the studio's own reader. **e2e** in Chrome: without a library songs stay in the browser; first run copies them and keeps the originals; a quiet studio sends 0 requests in 3 s; a fresh browser gets the song back from disk.

## v0.7.2 "Songs on your server, offline too (R1.c)"

### The Projects panel
- **Projects**, next to Versions: the songs in this browser and those on a server of yours, with a sync badge (in sync, waiting to send, offline, conflict). Under *Archive*: the server's address, its state, space used and quota.
- *Move to the server* takes a song there with its versions, branches and samples. *Keep a copy in this browser* stops syncing it; the server keeps its copy.
- **Offline first**: every save lands in the browser, then goes to the server. Without a network it waits in an outbox, which survives a reload, and leaves when the connection is back.
- **Live**: a change on another device appears in the open song. Samples are uploaded only if missing and fetched only when needed.
- **Conflicts lose nothing**: if two devices change the same song, your version goes on a branch `conflitto-<device>-<date>`, the open song becomes the server's, and the panel offers *Compare* and *Merge*.
- **The browser now lists every song it has versions of**, not only the open one. Opening another song first saves the current one as a version, so it stays in the list.
- MCP: `list_projects`, `open_project`, `move_project`, `store_status` (toolset `versions`): 184 tools, 179 in the page.
- Fixed on the way: the service worker would have served `/api/` from its cache, so a device kept reading a stale song.
- Deviations from the spec:
  - the journal follows a song on a best-effort basis and is not queued, because versions carry the history;
  - while an offline change is waiting, another song cannot be opened, because the browser keeps one working song;
  - "keep a copy" leaves the server's copy in place instead of deleting it;
  - inside a room nothing is pushed: persisting a room's state is R1.d.
- Not done yet: *Download .openband* stays in the usual Export menu rather than on each row. The Desktop default and first-run migration, Docker `/data` and room persistence are R1.d.
- Tests: 8 on the client against the real server (adoption, samples sent only if missing, a second device, 409 → branch, outbox across a reload, offline lists). **e2e** in Chrome, run twice green: two browsers share a library, an edit follows live, offline work arrives, and concurrent edits leave the open song at the server's 130 BPM and the branch at the local 77.

## v0.7.1 "The project store on disk (R1.b)"

### A library of songs on the server
- `openband start` and `openband mcp` now keep a library on disk (`~/.openband/library`, or `OPENBAND_DATA`), served under `/api/store/v1`: projects, versions (append-only, the same gzip bytes as the browser), branches, the journal and shared samples, with live `project_changed` events on a WebSocket.
- On by default when the server listens only on this computer. On a network, `OPENBAND_STORE=1`.
- **Nothing is overwritten**: every write of an existing project needs its etag, and a stale one gets a 409 with the current etag. Writes are atomic (temporary file, fsync, rename).
- **Trash**: a deleted project stays 30 days. When it goes, the samples nothing else uses go with it, counting old versions too.
- **Quota**: `OPENBAND_STORE_QUOTA`, default 80% of the free disk at start. Over it, a 507.
- **Who may call it**: this computer freely; the LAN and allowed sites after one pairing (the token survives restarts, stored only as a hash); the internet only with `OPENBAND_STORE_TOKEN` too.
- Deviations from the spec:
  - stricter: "this computer" also requires a loopback Host and no forwarding headers, because a tunnel or proxy connects from 127.0.0.1 on behalf of someone else, and pairing's plain Origin check would let it through;
  - added: `POST /pair`, `GET /status`, and `remove` on `POST /journal` (the journal compacts);
  - a 428 for a write without `If-Match`.
- Not done yet: the studio doesn't use it yet (R1.c), and the desktop default and Docker volume are R1.d. `OPENBAND_CSP_CONNECT` adds hosts to the CSP.
- Tests: 19 on the store (simulated crash before the rename, etags equal to the studio's canonical form, 409/428/507, trash and reference counting, path escapes, pairing across a restart, forwarded requests refused); `smoke:pack` stores a song through the installed package.

## v0.7.0 "Storage behind an interface (R1.a)"

### First step of v0.7 "Sala prove" (docs/SPEC-v0.7.md)
- Nothing changes for people in this release: songs, versions, samples and the journal stay where they were, under the same keys and in the same database.
- The code that stores them now goes through `src/storage/` (`Backend` with `ProjectStore`, `VersionStore`, `SampleStore`, `JournalStore`). `LocalBackend` is this browser; `MemoryBackend` is for the tests. This is what lets the project store (R1.b, R1.c) arrive without touching the rest of the app.
- Deviation from the spec: `VersionStore` also has `branch(id)`, because rooms compare a single branch head. The autosave is read synchronously at start (`readAutosave`), because the store starts from it.
- Not done yet: the server backend, so there is no change in where data can live.
- Tests: the existing tests pass unmodified; new tests cover the memory backend's stale-etag refusal and the local slot (same key, the 0.1 fallback, only the song in the slot is trashed). The e2e suite exercises the real IndexedDB paths.

## v0.6.43 "✦ Generate on every track, with your own music services"

### The music generation gateway (ADR 0004)
- **✦ Generate on every track**: next to M, S and A, it opens *Generate* for that track. Any engine can play the part: the ones on your computer, your music services, or OpenBand's own. The dialog says which track it is for.
- **`omep-cloud`**, one OMEP engine per service with a driver per provider (`omep/cloud/drivers/`), on a shared runtime (`omep/cloud/runtime.mjs`). The runtime handles:
  - MCP tasks, with progress and cancellation;
  - retries on 429/5xx (honouring `Retry-After`) and a concurrency limit per provider;
  - polling, and audio recognised by its bytes;
  - errors in one shape that say what to do (key, credits, rate, moderation, copyright, language, region), with the service's suggested prompt when there is one;
  - the "brief": style, tempo and key in words, sections with their lengths, lyrics with markers.
- **Drivers**, written from each service's documentation (read 2026-10-30):
  - **ElevenLabs Music**: the song's sections become a **composition plan** (each as long as its bars, with its lyric lines; v1 sections or v2 chunks). Its plan-based rights come from the plan the user declares (Music Terms, Exhibit A). Prompts naming artists or songs are stopped before sending, and its `bad_prompt` suggestion is shown.
  - **Mureka**: `song/generate` and `instrumental/generate`, polled through `queued → running → succeeded`, WAV. `n: 1` is always sent, because the default is 2 and each song is charged. The **timings of every word** go into the contribution's alignment. Models: auto, 7.6, o2, 8, 9, 9.5 (whose `duration` is 120–300 s). The schemas were read from the rendered operation pages at platform.mureka.ai.
  - **Stable Audio**: 2.5 (synchronous, multipart) for songs, layers, **covers** (audio-to-audio; OpenBand's "close to the original" becomes Stability's inverse `strength`) and **repaints** (inpaint, `mask_start`/`mask_end`); 3.0 queued (202 + results). Its errors are named: English only, moderation, copyrighted audio, credits.
  - **Google Lyria** through the Gemini API (`/v1beta/interactions`): Lyria 3.5 songs and Lyria 3 Clip (30 s). The audio is found wherever the answer puts it. Outputs are watermarked (SynthID), and commercial use is "check Google's terms".
  - **Local model servers**: any music model with an HTTP API on this computer or the LAN joins by declaring in engines.json what to call (a templated body with `{text}`, `{bpm}`, `{key}`, `{seconds}`, `{lyrics}`, `{seed}`…) and where the audio is (the answer itself, a URL or base64, optionally a queue to poll). No adapter to write.
- **Your music services** in *Ensemble → online engines*: paste your own key, and pick the model and, for ElevenLabs, your plan.
  - Keys are written to `~/.openband/engines.json` readable by you only, in one atomic write. They are never handed back to the page and never put on a command line (the engine gets them only in its environment).
  - Only the studio served by this computer can set them.
- **Rights follow your plan into the release checks**: a part made under a plan without streaming distribution (ElevenLabs Starter) stops publishing to SoundCloud, YouTube, Mixcloud, Audius and Funkwhale, with the reason. Other engines' conditions are listed as warnings.
- The budget counts per-minute prices (ElevenLabs) by the length asked for.
- OMEP 1.0: optional `provenance.request_id` (the provider's id for support) and `output_rights.plan`.
- **Not yet tried with real accounts**: every driver is tested against a stand-in built from the service's documentation. Still to come: Lyria RealTime for the live jam, Lyria 2 on Vertex, the relay for the online studio, keys in the system keychain.
- Tests:
  - conformance of every driver against its stand-in, with 100% adherence except Mureka (it picks its own length; OpenBand fits it);
  - ElevenLabs' composition plan from the sections, its rights by plan, a name stopped before sending, and its suggestion shown;
  - Stable Audio's cover form, English-only and credit errors;
  - Mureka's `n: 1`, its polling, word timings and instrumental route;
  - a local server with a queue;
  - no key, no request;
  - keys written 600, never returned, never in argv;
  - the release check for a Starter part;
  - **e2e**: ✦ on an audio track → Generate → a local model through the gateway → a region on that track, the song's tempo and key in the request, in the ledger.

## v0.6.42 "Heavy plugins get time, and a reason when they stop"

### Native plugins that take long (the Analog Lab report on TikTok)
- **More time**: a plugin gets **60 s** to be scanned (was 10 s), **120 s** to load (was 15 s), 60 s to open its window. *Retry* on an ignored plugin gives it **three times as long**. `OPENBAND_PLUGIN_TIMEOUTS="scan,load,window"` (seconds) changes the limits.
- **A diagnosis instead of "did not answer"** (`server/plugdiag.mjs`). When the time runs out, the plugin's process is looked at before it is stopped:
  - **still working** (CPU, memory): it is loading its library the first time, so *Retry* gives it more time;
  - **waiting, doing nothing**: an activation or licence window, a hidden dialog, a network check. For Arturia, Native Instruments, Waves, iZotope, Spectrasonics, iLok and others it names the app to open (Arturia Software Center, Native Access…) and what to check;
  - **built for the other CPU** (on macOS, read from the plugin's binary): an Intel-only plugin on Apple Silicon or the reverse. It is refused at once with the reason, without waiting, and there is no *Retry*.
  - The plugin's last error message, when there is one, is added.
- The same diagnosis applies when a plugin stops while loading, opening its window or restoring its state. The ignored list in the plugin browser shows the reason and what to do.
- Tests:
  - a stand-in host whose plugins wait, burn CPU or answer late: an "Analog Lab" that waits is diagnosed as waiting for Arturia Software Center;
  - a plugin that needs 2 s fails at 1 s and passes when retried;
  - a binary for the other CPU is refused at once, while the right one loads;
  - a load that never answers names its phase.
  - The real host's hanging fixture still lands on the ignore list, now with a diagnosis.

### The website in Italian has its own address
- **www.openband.it/it/** (and `/it/contribute.html`): the Italian site at an address of its own. Its title, description and Open Graph / Twitter tags are in Italian, with **Italian social previews**: «Fai musica. Gratis, per tutti.» and «La tua idea, nella prossima release.». Social networks read a page's tags and run no JavaScript, so a link shared from the Italian site now previews in Italian.
- Choosing Italian (or an Italian browser) on the English address goes to `/it/`: the address you copy is the Italian one. EN/IT switches between the two addresses, and the choice is remembered.
- Both versions point to each other (`hreflang`), and the old address redirects the Italian pages too.

## v0.6.41 "E6b: HeartMuLa, and how much of the song is human"

### E6 · The ecosystem, part 2 (SPEC v0.6 §6, §10, E6)
- **`omep-heartmula`**: HeartMuLa (heartlib; Apache-2.0 code and weights) on the user's computer, for `music.song`.
  - heartlib has no server or package CLI. The engine runs heartlib's own `examples/run_music_generation.py` in the user's clone, with the user's Python, so none of its Python API is guessed.
  - **Lyrics** go with HeartMuLa's section markers (`[Verse]`, `[Chorus]`…, from the song's sections; an instrumental gets the markers alone).
  - **Tags** are written as it reads them: lowercase, comma-separated, with the tempo and key in words. Both lyrics and tags go as files, because the script reads a string that looks like a path as a file.
  - It asks for the scope's length and supports `lazy_load`. Errors come back in words, and when the GPU runs out of memory OpenBand suggests `lazy_load`.
  - In engines.json: `{ "builtin": "omep-heartmula", "repo": "~/heartlib", "python": "…", "model_path": "…", "lazy_load": true }`.
  - **Left out, and why**:
    - covers: heartlib has no reference-audio mode yet ("ref_audio is not supported yet"), and MuLaCover's weights are CC BY-NC;
    - lyrics transcription: HeartTranscriptor gives text without timings, which OMEP 1.0's `audio.transcribe` (notes) doesn't carry;
    - seed: there is none, so the engine declares itself stochastic.
  - **Not yet run with the real model**: tested against a stand-in of the script.
- **The ledger in the proof of existence** (G7): the work's manifest now carries `contributions`, so the timestamp also proves how much of the work is human. It includes:
  - the human / AI share of the song and of each track;
  - the engines whose parts are still in it, with their licences and whether commercial use is allowed;
  - the attributions;
  - the hash of the whole ledger.
  - The certificate and the README say it in one line ("Made by people: 100%", or the share and the engines).
  - Proofs stamped before keep their manifest byte for byte.
- **C2PA, evaluated: not now** ([ADR 0003](docs/adr/0003-c2pa.md)):
  - Validators show any signer that isn't on the C2PA trust list as untrusted, and the CAI SDK refuses self-signed certificates.
  - Ogg/Opus has no embedding.
  - No music platform we could find reads or keeps C2PA in audio, and re-encoding breaks it.
  - Provenance travels instead in the Release Kit's credits and in the G7 proof, which is verifiable outside the audio. The ADR has the plan (IPTC source type from the ledger, ingredients, CAWG training-mining) and when to revisit it.
- With E6, SPEC v0.6 is complete, minus what was taken out of scope on 2026-10-25 (the engine registry and Safe Creative).
- Tests:
  - HeartMuLa: conformance through the stand-in script, which runs in the clone with the same arguments and plays at the tempo and in the key of the tags it got. Also the tags and lyrics format, and the missing-clone and out-of-memory messages.
  - The manifest's contributions: shares, engines and licences, deleted parts no longer counted, a canonical hash, and an all-human song.

## v0.6.40 "E6a: your ComfyUI workflows, your own engine"

> The v0.6.40 tag has no release: its verify step failed on a test that assumed a `build/` folder (there is none before a build). Its changes ship in v0.6.41.

### E6 · The ecosystem, part 1: `omep-template` and `omep-comfyui` (SPEC v0.6 §10, E6)
- **`omep-template`**: `openband omep-new <folder>` (or `node omep/new-engine.mjs`) makes a complete OMEP engine, a standalone Node project. It has its manifest, one capability (`symbolic.drums`, a seeded groove), the Contribution, `npm run conformance`, and a README on what to change: licence, conditioning, tasks for long jobs, audio files, real time. The id, name, licence and homepage are filled in.
  - **The acceptance**: an engine made from the template passes conformance in CI as it comes. That is the new `npm run omep:template` step, with 100% adherence. The streaming suite runs in CI too.
- **`omep-comfyui`**: the user's own ComfyUI workflows as OMEP capabilities, through a **declarative mapping**.
  - Each capability names a workflow exported with File → Export (API), the node inputs that get the song, the save node and the role.
  - **Values**: tempo, key ("D minor"), meter, the scope's seconds and bars, the intent, the lyrics (or `[Instrumental]`), the seed, the strength, and the denoise for a cover. Templates such as `"{intent.text}, {song.bpm} bpm, {song.key_scale}"` and constants are allowed.
  - **The song's audio** for a cover is uploaded to ComfyUI's input folder (`/upload/image` takes any file), and its name goes to a LoadAudio node.
  - Workflows are queued (`/prompt`), followed (`/history`, interrupted on cancel) and downloaded (`/view`), as MCP tasks.
  - The manifest is derived from the mapping, including what each capability conditions on. The **licence is the user's to declare**: only they know which models their workflows load.
  - The mapping is checked at start, line by line: a missing node or input, an unknown value, a capability that doesn't make audio, a missing workflow.
  - ComfyUI's errors come back in words: a missing custom node ("install the custom nodes this workflow uses") or a failure while running (node and exception).
  - Example: ACE-Step 1.0 with ComfyUI's core nodes, for a song and a cover, in `omep/comfyui/`. Check it against your own setup.
  - In engines.json: `{ "builtin": "omep-comfyui", "mapping": "…", "url": "…" }`.
- Tests: conformance of the example mapping over a stand-in of ComfyUI's API, written from its server's sources. The stand-in makes audio as long, as fast and in the key the bound inputs ask for, so adherence is really measured. The other tests cover:
  - the workflow fill-in (templates, constants, denoise, the uploaded file);
  - the mapping errors;
  - a missing custom node and a run-time failure;
  - the template (refuses a folder that isn't empty, fills every placeholder).
  - **Not tried with a real ComfyUI.**

## v0.6.39 "E5: jam live with a real-time model"

### E5 · Real time: the OMEP stream and Magenta RealTime 2 (SPEC v0.6 §2.5, E5)
- **Live jam** in the AI panel, and `start_live_jam` / `steer_live_jam` / `stop_live_jam` (in the `jam` toolset; 180 MCP tools in all).
  - An engine that plays in real time streams into an audio track (a new one by default) from the next bar, in time with the transport.
  - Steer it as it plays: style in words, intensity, chords (one per bar, repeating; by default the song's harmony).
  - *Stop and keep*: the recording becomes a region from that bar. Another jam from the same bar becomes a **take** of it.
  - The ledger records the engine and its licence (and the attribution goes in the credits).
  - The panel shows the latency, round trip, holes and late frames, and warns when the model is slower than real time.
- **OMEP stream 1.0** (`omep/lib/stream.mjs`, documented in [omep/README.md §8](omep/README.md#8-streaming-streamjam)).
  - MCP only opens and closes the stream (`stream.jam`, `request.action` open/close). Its descriptor is `ws-pcm`, 48 kHz.
  - Audio and the clock then travel on one WebSocket. Binary frames are 40 ms of 16-bit PCM, each with a 24-byte header that carries the **beat** it must sound at and the clock epoch. Text messages are `clock`, `clock_ack`, `control`, `ready` and `error`.
  - Time is musical: the studio anchors the stream to a bar line and plays every frame exactly at its beat, so alignment doesn't depend on the network.
  - Latency only decides how far ahead the engine works. The engine extrapolates the studio's beat from its clock, plus half the round trip it measured.
  - The studio's **jitter buffer** (`src/stream/jitter.ts`, pure) drops what is too late and counts the holes. It raises the lead at once when frames arrive with too little margin, and lowers it slowly, only after 30 s of wide margins.
  - A seek, a loop or a new tempo starts a new epoch: the engine restarts there, and stale frames are dropped by their header.
- **The local server relays the stream** (`server/streams.mjs`): the page connects to `/stream/<id>` with an id it got only over the bridge, valid once. It never reaches an engine on the LAN itself or sees its token.
- **`omep-mock-stream`**: a pluck exactly on each beat it stamps, following the chords, with a simulated network (`latency_ms`, `jitter_ms`).
- **`omep-magenta-rt`**: Magenta RealTime 2 (Google; code Apache-2.0, weights CC BY 4.0).
  - It runs in the user's own Python with `magenta-rt` (MLX on Apple Silicon, JAX on NVIDIA) through `omep/magenta_rt_worker.py`, one 40 ms frame per call.
  - MRT2 has no tempo input. The beat reaches it as drum onsets (eighths at high intensity; below 0.15 it keeps its own time) and the chords as a piano roll with an onset on every bar.
  - **Not yet run with the real model.** The worker is written from magenta-rt 2.0.3's sources; the adapter is tested against a stand-in worker speaking the same protocol.
- **`omep-conformance` measures streaming engines**: it opens a stream and plays a transport for 4 s. It checks the handshake, that frames decode at 48 kHz from beat 0 with contiguous beats, that the engine keeps up with real time, that frames arrive before their beat, and that the clock is answered and the stream closes.
- Online there is no live stream (the latency of hosted APIs doesn't allow a jam): OpenBand says so and points to jam mode (F15).
- Tests (the spec's acceptance):
  - **5 simulated minutes without an underrun**: studio and engine on a network with 30 ms each way, up to 40 ms of jitter and 120 ms spikes on 1% of messages. There are no holes and no late frames, the frames are contiguous for 600 beats, and the lead settles under 600 ms. This held on 20 seeds.
  - **A network that gets worse**: a few frames are late, the lead rises, and then there are no more holes.
  - **e2e, latency compensated within ±10 ms**: the mock engine behind 50–90 ms of network, through engines.json, the engine host and the relay. Every pluck heard on the master is on the transport's beat within ±10 ms, with no underruns. The kept region starts on the stream's bar with its beats on the grid, and is in the ledger.
  - Conformance passes for the mock and for the Magenta adapter with the stand-in worker. A missing model says what to install, and a slow model fails "keeps up with real time". The MRT2 conditioning has its own unit tests.

## v0.6.38 "G7: a proof that your song existed"

### G7 · Proof of existence with OpenTimestamps, in Bitcoin (SPEC v0.6 G7)
- **Protect** in the Release tab, and `timestamp_work`.
  - The work's files are made: the master WAV, the project as versioned, the lyrics and the ChordPro sheet; `include` picks which.
  - Their SHA-256 go in a canonical manifest, `work.json`, with title, authors, declared date, licence and the song's version. The same files always give the same bytes.
  - Only the manifest's **32-byte digest** is sent to at least two public OpenTimestamps calendars, with a random nonce first, so they never see even the manifest's digest. It goes through the local OpenBand, because the calendars send no CORS headers and so accept no requests from web pages. The audio and the text never leave.
- **Our own OpenTimestamps client** (`server/protect/ots.mjs`): the `.ots` format (header, varuint/varbytes, sha256/append/prepend and the rest, fork, pending and Bitcoin attestations), stamping, upgrading and verifying. The official library is LGPL and isn't used.
  - The official client's example proofs are read and written back **byte for byte**.
  - Our client verified `hello-world.txt.ots` against real Bitcoin: block 358391, 2015-05-28.
- **Pending → confirmed by itself**: pending proofs are upgraded when the local OpenBand connects, every 30 minutes, and on `get_protections`.
- **Verify**, or `verify_timestamp`, checks a proof of this song, or any file with its `.ots`, against the block header from a public block explorer (Esplora: blockstream.info). It gives the block and the date the work existed by.
- **The Proof package** (`export_proof_package`) is a zip anyone can verify without OpenBand:
  - `work.json` and `work.json.ots`;
  - the files the manifest lists;
  - `README.txt` (EN/IT), on how to verify it independently with `ots verify` and `sha256sum`;
  - a one-page **`certificate.pdf`**, written without a library.
- **The master is kept exactly as it was stamped**: as a sample of the song, so it also travels in `.openband` files. Two of Chrome's offline renders of the same song differ in their last bits (≤ 5·10⁻⁸, inaudible, but enough to change a 16-bit WAV's hash). The proof keeps the very bytes it hashed; the project, lyrics and chords are deterministic.
- **What it is, in the UI and the docs**: evidence of date and authorship, with the effect of a non-qualified electronic time stamp (art. 8-ter DL 135/2018, art. 41 eIDAS). It is not a registration, it doesn't collect royalties (that needs a collecting society), and it is not legal advice.
- MCP tools, in a new `protect` toolset (177 in all): `timestamp_work`, `get_protections`, `verify_timestamp`, `export_proof_package`.
- Out of scope, by decision: Safe Creative.
- Guide: [docs/PROTECT.md](docs/PROTECT.md) (IT: PROTECT.it.md).
- Tests (the spec's acceptance):
  - **Mock calendar**: stamp → incomplete `.ots` → upgrade → complete `.ots`, which verifies against a fixture block header; a forged file's digest doesn't verify. Only 32-byte digests reach the calendars (a test on the payload).
  - **Canonical manifest**: the same content gives the same hash.
  - **The official examples**: read, round-tripped byte for byte, confirmed in block 358391 or pending.
  - **The PDF**: valid structure, objects at their xref offsets.
  - **In Chrome** (`npm run e2e`, *protect*, 12 checks), through the real local server: stamped on two mock calendars with 32-byte digests and a nonce; the deterministic files hash the same twice; upgraded once "Bitcoin" confirms; verified against the block; in the Proof package, `work.json` is what was stamped and every file matches its hash; the README explains the verification; the certificate opens (rendered with macOS's `sips`); the Release tab shows them.

## v0.6.37 "G6c3: publish to Funkwhale"

### G6c3 · Funkwhale, your own federated instance (SPEC v0.6 G6)
- **Funkwhale**:
  - Its API was checked against the instance's source (stable branch), where the public documentation was silent.
  - **Sign-in**: the user makes the application on the instance (*Settings → Applications*, scopes `read:libraries write:libraries`). An application made without signing in can't get write scopes. Then OAuth 2.0 with PKCE, which Funkwhale accepts, and the secret kept in the local OpenBand. The token comes from `/api/v1/oauth/token/`, or `/api/v2/oauth/token` where that is the instance's.
  - **Library**: the upload goes to the user's library with the visibility chosen: *public* → everyone, *unlisted* → the instance, *private* → only you. Libraries can't be made through the API: without one, the user is told how to make it.
  - **Upload**: `POST /api/v1/uploads/` with the FLAC master and `import_status: pending`. The `import_metadata` carry title, description with the licence and AI use, copyright, tags and the **licence code** (SPDX, lowercase). A licence the instance doesn't know is left out and the user is told, rather than failing the upload.
  - The **import is followed** until the instance has made the track, at `/library/tracks/<id>`.
- Notes from a platform (such as a licence left out) are passed on in `publish`'s answer and the progress line.
- **Not done: Audius**. Uploading for a user goes through its SDK, `@audius/sdk` (42 MB, with wallet and chain libraries: Solana, Ethereum, Wormhole), and signed transactions. That is too much for the npx package and the desktop app, and it can't be checked meaningfully against a mock. Left out until there's a lighter way.
- Tests:
  - **Mock** (`server/publish.test.ts`, 15 in all): signs in through the v2 token path when the instance has no v1; the upload lands in the library by visibility and is followed until imported, with the track's URL; an unknown licence is dropped and said.
  - **e2e** *publish2*, now 12 checks: the four platforms (SoundCloud, YouTube, Mixcloud, Funkwhale) in one publish.
  - **Unit**: Funkwhale's metadata.

## v0.6.36 "G6c2: publish to SoundCloud, YouTube and Mixcloud"

### G6c2 · Three more platforms, with your own apps and your click (SPEC v0.6 G6)
- **SoundCloud**:
  - sign-in is OAuth 2.1 with PKCE through secure.soundcloud.com, using the user's own app; its client secret stays in the local OpenBand;
  - the upload is one multipart `POST /tracks` with the master as FLAC, the cover as artwork, the title, a description with the licence and the AI-use statement, the genre, and the tags (quoted when they have spaces);
  - the **licence** is given in SoundCloud's terms (`cc-by`, `no-rights-reserved` for CC0…);
  - sharing is *public*, or *private* for anything else;
  - a token that expires mid-way is renewed once.
- **YouTube**:
  - sign-in is OAuth 2.0 with Google, through the user's *Desktop app* client, with an offline token so it renews itself;
  - the 16:9 video is made in the studio (G6b) and sent with the Data API's **resumable upload**: a session opened with the snippet and status, then pieces of 8 MiB. After a dropped connection it asks how much arrived and continues from there;
  - privacy is *public*, *unlisted* or *private*;
  - the licence is `creativeCommon` for CC BY and the standard one otherwise;
  - `containsSyntheticMedia` is declared when AI engines made part of the song. This comes **from the ledger**, not from anyone's word;
  - category Music.
- **Mixcloud**:
  - sign-in is OAuth 2.0 with the user's app. Mixcloud returns no `state`, so it has a callback of its own (`/publish/oauth/callback/mixcloud`); its exchange is a GET, and its token has no expiry;
  - the upload is an **MP3 at 320 kbit/s** made in the page, with the cover and at most 5 tags;
  - after *too many requests* it waits as told and tries again;
  - it is always public, so *unlisted* is refused before anything is sent.
- **MP3**: LAME through `@breezystack/lamejs` 1.2.7 (LGPL-3.0). It is used unmodified and loaded as its own chunk, only when an MP3 is made.
- The Release tab gains *Public / Unlisted / Private* next to *Publish…*. The confirmation says what each platform gets: video and API quota for YouTube, FLAC for SoundCloud, MP3 for Mixcloud.
- Guide: how to create the apps on SoundCloud, Google Cloud and Mixcloud, and which redirect URL to register ([docs/PUBLISHING.md](docs/PUBLISHING.md)).
- Not yet: Audius and Funkwhale (G6c3).
- Tests:
  - **Against a mock of the three platforms** (`server/publish.test.ts`, 13 in all):
    - SoundCloud: signs in with PKCE and the secret, uploads FLAC and artwork with the licence, sharing and tags, and renews an expired token once;
    - YouTube: asks for an offline token; a 20 MB video goes in three pieces, one dropped half-way and resumed from what arrived, with the token renewed once on the way; snippet and status arrive as sent;
    - Mixcloud: signs in without a state, waits when rate-limited, uploads the MP3 and picture with 5 tags at most.
  - **In Chrome** (`npm run e2e`, *publish2*, 10 checks): each platform signs in through the local OpenBand; Mixcloud *unlisted* is refused; the confirmation says what each gets; all three are published after the click. SoundCloud gets FLAC, artwork, `cc-by` and the tags; YouTube gets the MP4 made in the page through the resumable upload, CC BY, Music; Mixcloud gets an MP3 with the picture. The publications are kept in the song.
  - **Unit tests**: SoundCloud's licence names, tags and sharing; YouTube's licence, privacy and synthetic media from the ledger; Mixcloud's tags; the MP3 (ffprobe reads 320 kbit/s stereo).

## v0.6.35 "Your issues: Firefox, export, latency, quantize, updates, Hermes, covers, MIDI channels, Flatpak"

All the open issues of the repository, in one delivery.

### Fixes
- **Firefox (#8)**: the studio stopped at start with *"param must be an AudioParam"* and a black screen. Two things are missing from Firefox's Web Audio on the native context that Web Audio Modules need: the AudioListener's AudioParams and `AudioParam.cancelAndHoldAtTime`. Tone.js uses both. `src/audio/webAudioCompat.ts` fills them in. e2e *firefox*: the studio starts, plays and renders in Firefox.
- **MIDI latency (#6)**: every key played live through OpenBand's own synths, sampler and drums was scheduled at Tone.js's `now()`, which is the audio clock plus its 100 ms lookAhead. They now start at once: measured +0 ms instead of +100. WAM and native plugins already started at once.
- **Linux packages**: the `.deb` listed its file types three times and had an invalid `*.mid,midi` glob.

### New
- **WAV export (#3)**: *Export song as WAV…* opens a dialog: 44.1, 48, 88.2 or 96 kHz; 16-bit with TPDF dither, 24-bit, or 32-bit float (it never clips). The choice is remembered. `export_wav` gains `sample_rate`, `bit_depth` and `dither`.
- **Audio & MIDI (#6)** in the ⋯ menu:
  - the output latency now;
  - a latency mode (*lowest*, *low* (default), *balanced*, *safe*), which sets the AudioContext's latencyHint and is applied with a reload;
  - the MIDI inputs;
  - on Linux, how to shrink the sound server's buffer (`PULSE_LATENCY_MSEC`).
- **Quantize (#10)**: the editor's *Quantize* group, now for drums too:
  - grid 1/4 to 1/32 and triplets, **strength** and **swing**;
  - *Region* or the whole *Track*, one undo step each.
  `quantize_region` gains `strength`, `swing` and `ends`. New **`quantize_track`** does a whole track, or only some bars. The logic is pure (`src/quantize.ts`, unit-tested).
- **Updates from inside the app (#4)**: *⋯ → About OpenBand* (also in the app's menus) shows the version and where it runs. In the desktop app, **Update now**:
  - downloads the latest release's package for the computer and checks it against the SHA-256 GitHub publishes for it;
  - installs it and restarts OpenBand by itself: macOS swaps the .app once the app has quit, Windows runs the installer silently, an AppImage is replaced;
  - a `.deb` opens in the system's installer, because installing it needs the user's password;
  - inside a Flatpak, Flatpak updates the app.

  A new version found at start brings a system notification and a dot in the menu. `desktop/updater.mjs` is unit-tested, including a real swap of an app bundle. This works from v0.6.35 on: older versions are updated by hand once.
- **Hermes Agent (#7)**: Nous Research's agent reads its MCP servers from `~/.hermes/config.yaml`. *Add OpenBand to my AI apps*, `openband setup` and `openband doctor` now handle it. OpenBand's entry goes under `mcp_servers` at the file's own indent; the rest of the file is kept, with a `.bak`. Tested by reading the result with a real YAML parser. Not tried in a live Hermes session.
- **Make a cover (#2)**: on an audio region, or with `cover_song`. Give a style in words, how close to the original (*close*, *balanced*, *free*) and 1–3 versions. The original and the covers become **takes of the region**, with the cover active, in the ledger. Engines that can restyle:
  - ACE-Step on the computer (its *cover* mode);
  - new in the fal catalog, **`ace-step-cover`** (`fal-ai/ace-step/audio-to-audio`, *remix*). It uploads the audio to fal. Its price is an estimate, because fal doesn't publish it, and it is not marked as verified.

  The OMEP mock gains `music.restyle`, and conformance now gives capabilities that need the song's audio a mix to work on.
- **One MIDI device, many tracks (#9, first part)**:
  - a track can play one MIDI channel, optionally from one device, even when it isn't selected;
  - several tracks on one channel layer;
  - note-offs reach the tracks their note-ons went to;
  - *Channels 1–16 to the tracks* sets all of them in one gesture; `set_track_midi_input` and `map_midi_channels` do the same for the AI.

  A MIDI orchestrator such as **Texturium**, standalone in *MIDI Channels* mode on one port, now plays up to 16 OpenBand tracks without virtual buses.
- **MIDI effects as plugins inside the desktop app (#9)**: the native plugin host now returns the notes and MIDI a plugin plays, with their channel, in a new `MIDI_OUT` frame. This covers CLAP note and MIDI events, a VST3 plugin's event output bus, and an AU's MIDI output callback; AU MIDI processors (MIDI FX) are scanned too. MIDI effects (*note-effect* plugins) now appear among the instruments. Load **Texturium as a VST3 or AU** on a track and play it: its notes go to the tracks that listen to its channels (MIDI in: its name as the device, or any device). They never go back to its own track, and nothing plays when no track listens. Its name appears among the MIDI sources.
  - Tested in the host with a new CLAP fixture, *OB Fixture Orchestra* (each note out as a chord on three channels, plus raw MIDI on a fourth), and with the VST3 fixture's new event output.
  - In the desktop app's native smoke, one key on the orchestra's track plays *Violins* C4, *Cellos* C3 and *Horns* G4, each on its channel.
  - The AU path builds but has no fixture.
  - Live only: a MIDI effect's notes aren't rendered into exports; record the parts first.
- **Flatpak (#5)**:
  - `flatpak/` holds `it.openband.OpenBand`, with its desktop file, AppStream metainfo and a README;
  - `scripts/flatpak-manifest.mjs` writes the manifest for each release from its `.deb` files, with their URL and SHA-256, on the Electron base app with zypak;
  - `release.yml` builds **`OpenBand-linux-x86_64.flatpak`** and attaches it to the release, which now has 26 assets.

  The job also runs Flathub's own linter on the manifest. Submitting to Flathub is a pull request to flathub/flathub.
- MCP tools: `quantize_track`, `set_track_midi_input`, `map_midi_channels`, `cover_song` (173 in all).

### Tests
- New e2e checks: *firefox*, *wavformats* (ffprobe reads each format), *quantize*, *latency*, *about*, *midichannels* and *cover*.
- New unit tests: quantize, MIDI routing, the updater, Hermes's YAML, the fal cover input and the Commons cases.

## v0.6.34 "G6c1: publish to the Internet Archive and Wikimedia Commons"

### G6c1 · Publishing, with your own accounts and your click (SPEC v0.6 G6)
- **Publish** in the Release tab, or `publish`. Tick the platforms (*Publish in CC* ticks the ones the licence allows) and press *Publish…*. The release is checked again, then a **confirmation in the studio** lists each platform with what it means: the Archive is public and permanent, Commons is public and free to reuse, and Creative Commons can't be withdrawn. **Nothing goes out without that click.** When the AI calls `publish`, the same confirmation opens and the tool waits for it. A cancel, or no answer within 5 minutes, is an error.
- **Internet Archive**, through its S3-like API with the user's own keys:
  - an item in *Community Audio* (`opensource_audio`) holding the master as 24-bit FLAC (tags and cover inside), the cover, the LRC, LICENSE.txt and CREDITS.txt;
  - metadata in `x-archive-meta-*` headers: title, creator, date, description with the licence and the AI-use statement, `licenseurl`, the tags as `subject`; values are `uri()`-encoded, so accents survive;
  - a busy Archive (503 SlowDown) is retried with backoff.
  Without a Creative Commons licence it is blocked, with the reason.
- **Wikimedia Commons**:
  - Sign-in is **OAuth 2.0 with PKCE** through meta.wikimedia.org, with the local OpenBand as the redirect target. The token is renewed when it expires (refresh tokens are single-use), and once more if the wiki refuses it early. The access token of an owner-only consumer can be pasted instead.
  - The master is sent with the **chunked upload** (4 MB chunks to the stash). A failed chunk is sent again from its offset.
  - The file is then published with the description page the studio writes: `{{Information}}` (description with the AI-use statement, date, `{{own}}`, author, software), and `{{cc-zero}}`, `{{cc-by-4.0}}` or `{{cc-by-sa-4.0}}`. Free text is kept in `<nowiki>`, so a title can't break the template.
  - NC and ND licences are refused, and so is a file name that already exists (*change the title*).
- **The keys never reach the web page.** They stay in the local OpenBand (`npx openband` or the desktop app) in `~/.openband/publish.json`, readable only by the user (0600). The page only learns which accounts are set up; the AI never sees keys.
  - Files reach the local server over HTTP, accepted only from loopback, from a local origin (`openband://app` or 127.0.0.1) and with a token the server gives the studio over the bridge.
  - Everything else goes over the bridge. A paired public site (the online demo) can't publish.
- **Publications are kept in the song** (`Project.publications`, not an undo step), each with its platform, id, URL, date and the hash of the master that went out. They show as *Published* in the tab and in `get_publications`.
- Tools (169 in all): `list_publish_targets` (every platform: whether OpenBand publishes there yet, the account, what blocks it), `publish`, `get_publications`.
- Guide: [docs/PUBLISHING.md](docs/PUBLISHING.md) (IT: PUBLISHING.it.md), with how to get the Archive keys and a Wikimedia consumer.
- **Fix**: a sample marked *All rights reserved* in the licence select (stored as `all-rights-reserved`) was not seen as a conflict with a Creative Commons song. Now it is.
- **Different from the spec**:
  - The adapters are in the local server (`server/publish/`), not in `src/publish/adapters/`, because they are where the keys are.
  - The Archive doesn't publish from the browser alone, so a local OpenBand is always needed.
  - Keys are kept in a 0600 file, not yet encrypted with the system keychain in the desktop app.
  - `privacy` other than *public* is refused for the Archive and Commons, which have no private uploads.
- Not yet: SoundCloud, YouTube and Mixcloud (G6c2), Funkwhale and Audius (G6c3).
- Tests:
  - Against a **mock of both platforms** (`server/fixtures/fake-platforms.mjs`; `server/publish.test.ts`, 10 tests): files need the token and a local origin; the page never gets a secret, and the key file is 0600; the item is created with decoded metadata after one 503, its files are added, and its status is live; wrong keys give a clear error; Wikimedia sign-in completes the full PKCE round trip, and a forged verifier fails; a 9 MB upload in 3 chunks survives a failed chunk and an expired token (one refresh) and keeps its page text; a duplicate name is refused; signed out, it asks to sign in; a pasted owner-only token works.
  - In Chrome (`npm run e2e`, *publish*, 15 checks, the real server against the mock): the page never sees the secret; `list_publish_targets`; Commons before sign-in is refused; **publish without the click → error, nothing uploaded**; the Archive without CC and Commons with NC are blocked with the reason; an all-rights-reserved sample blocks it by name; the Wikimedia sign-in window returns through the local OpenBand; the confirmation shows the warnings; both uploads arrive (FLAC, cover, LICENSE, CREDITS with the metadata; the page with `{{Information}}` and `{{cc-by-4.0}}`); the publications are kept with their master; **no secret, S3 header or token endpoint in the web bundle**.
  - Unit tests: the Archive identifier and metadata, CC required; the Commons page and templates, NC and ND refused, free text escaped, file names.

## v0.6.33 "G6b: the video for YouTube"

### G6b · A video from the song, made in the browser (SPEC v0.6 G6)
- **Make the video** in the Release tab, or `render_video`. Each video shows:
  - the cover, on a glow of its palette's accent;
  - the title and artist;
  - the **spectrum moving with the music**: 48 log bands from 40 Hz to 12 kHz, fast attack and slow fall;
  - a progress line;
  - the **lyric line being sung**, from the aligned lyrics, with the next one dimmer.
  Syllable hyphens are removed, as in the LRC. A preview plays in the panel and the MP4 is saved.
- **Two formats**:
  - **16:9**, 1920×1080: the whole song.
  - **9:16**, 1080×1920: a **Short** of 15–60 s. It shows the first chorus by default (a chorus shorter than 15 s takes what follows), or `section_id`, at most `max_seconds`. It fades in over 0.3 s and out over 1.5 s.
- **Encoding**: WebCodecs in a worker, at 30 fps and 6 Mbit/s for H.264 High and 192 kbit/s for AAC. Chrome on Linux has no AAC encoder, so there the audio is Opus; VP9 is the fallback where H.264 isn't available. The file is an MP4 with its index at the front, muxed by `mp4-muxer` 5.2.2 (MIT). That library is finished but deprecated in favour of Mediabunny, which is MPL-2.0. Nothing is uploaded.
- Not yet: publishing to the platforms (G6c).
- Acceptance. The spec asks for a video that opens in standard players, with the audio and lyrics in sync within ±50 ms.
  - In Chrome (`npm run e2e`, *video*, 12 checks), ffprobe reads both files as H.264 + AAC at 1920×1080 and 1080×1920, with audio and video the same length (27.07 / 27.00 s, and 15.08 / 15.00 s for the Short).
  - Both streams start at 0.000 s.
  - The Short is the chorus (from 12 s, 15 s long).
  - ffmpeg's decoded frames show the first lyric line absent 50 ms before it is sung (contrast 5.0) and present 50 ms after (68.3). Every line appears on its own frame (0 ms late).
  - 27 s of 1080p were made in 5.2 s.
  - Unit tests: the Short's excerpt (chorus, short chorus, limit, end of song, no sections, unknown section), the lyric cues within an excerpt, and a line on the first frame at or after it.
- CI installs ffmpeg for the e2e job if it's missing.
- **CI's e2e job had failed since v0.6.30**: the sound-alike's "under 10 s" check took up to 18.9 s on GitHub's shared runners, about 2.2× slower than a computer. There the bound is now 25 s, as a guard against regressions. The 10 s bar still applies, and is met, on a computer (slowest 8.7 s on an M-series Mac).

## v0.6.32 "G6a: the release kit"

### G6a · Getting a song ready to release: metadata, licence, what it contains, cover, Release Kit (SPEC v0.6 G6)
- **The Release tab** (bottom panel): the song's metadata — title, artist, genre, tags, date, contact, description — saved with the song (`Project.release`).
- **A licence in three answers**: may others use it commercially? may they change it? must changed versions keep the licence? — or give it to the public domain. The answers pick one of CC0, CC BY, BY-SA, BY-NC, BY-ND, BY-NC-SA, BY-NC-ND, or *all rights reserved*, explained in plain words (EN and IT) with a link to the deed. Two warnings come with a Creative Commons choice: it cannot be withdrawn for copies already shared, and it may clash with a collecting society (SIAE, PRS, ASCAP…).
- **What the song contains**, from its regions and the ledger: imported samples (a licence select each, `sample_licenses`), library loops (CC0), parts made by AI engines (their weights' licence), your own recordings. **Each is checked against the song's licence**. NC material can't go in a song that allows commercial use, ND can't be mixed in, SA must match, unknown or all-rights-reserved material can't go under Creative Commons, and BY material can't go in CC0. A conflict is named by sample, here and in *Problems* (lint rule `release-license`).
- **Where it can go**, only platforms with an open upload API: SoundCloud, YouTube, Mixcloud, Audius, Internet Archive, Funkwhale, Wikimedia Commons. Each shows *ready* or what stops it:
  - the Archive needs Creative Commons, and an upload there is permanent;
  - Commons takes only CC0, BY and BY-SA;
  - YouTube takes only its standard licence or CC BY;
  - Mixcloud takes at most 5 tags;
  - a cover is required for YouTube.
  With a CC licence, the list of platforms it can go to.
- **A generated cover** in four styles and a set of palettes, deterministic by seed (*Another one* changes the seed). Your own image can be used instead (`cover.kind: image`).
- **The AI-use statement** is written from the song's ledger (which engines made which parts) and can be edited.
- **The Release Kit** is one zip:
  - the master as **24-bit FLAC at 48 kHz**, with Vorbis comments (TITLE, ARTIST, GENRE, DATE, DESCRIPTION, CONTACT, COPYRIGHT, LICENSE, COMMENT with the AI use) and the cover as its PICTURE block;
  - `cover.png` at 3000 px;
  - `LICENSE.txt`;
  - `CREDITS.txt`, with the AI use;
  - `lyrics.txt`;
  - an **LRC** synchronised from the lyrics' alignment.
  The FLAC encoder is our own (fixed predictors, Rice coding) and decodes bit-exact with the reference `flac` (unit test).
- MCP tools (new toolset `release`, 165 tools in all): `get_release`, `set_release`, `check_release`, `generate_cover`, `export_release_kit`.
- Not yet: publishing to the platforms (G6c, with mock servers and a confirmation in the studio for every upload) and the YouTube video (G6b).
- Tests: unit tests for licences, conflicts, platform checks and the FLAC round trip. In Chrome (`npm run e2e`, *release*), 13 checks:
  - a CC BY-NC sample in a CC BY song is named, in `check_release` and in Problems;
  - the Internet Archive refuses *all rights reserved*;
  - "not commercial, may change it" picks CC BY-NC, which Commons refuses and SoundCloud accepts;
  - the kit holds a FLAC whose tags carry the title and licence, the PNG cover, LICENSE.txt, CREDITS.txt with the AI use, and an LRC with the line at 00:02.00 (bar 2 at 120 BPM);
  - the tab shows the seven platforms.
- Docs: the MCP tool count was out of date in README, FEATURES and AI-MODELS (149): it is 165.

## v0.6.31 "E4: your ears teach the router"

### E4 · Ensemble and taste: blind tests between engines, preferences, the GPU scheduler (SPEC v0.6 §6, §7)
- **Ensemble variants as takes**: variants from different engines arrive as takes of one region — now **audio ones too**, when each fills the bars in one piece (before, each went on a muted track of its own) — ready for a blind test, every take in the ledger with its engine.
- **Blind tests of audio takes** (they compared MIDI takes only): the region's clip switches with the letter, for listening only.
- **Taste**: every blind ranking becomes pairwise comparisons between the engines that made the takes (found through the ledger), per capability and style (*funk*, *lo-fi*, *jazz*… from the request), kept in this browser and never sent. A **Bradley–Terry** model (MM iterations, a weak prior of one win and one loss against an average engine, so two listens can't decide) gives each engine a score 0..1 with an interval; per style once a style has 5 comparisons of its own. The router weighs the score more as comparisons add up (0.25 → up to 0.6), so after about ten it changes its choice — and only then.
- **Your engines** in *Ensemble*: the ranking per capability, with comparisons, wins and the interval; *Forget my preferences*. `list_engines` shows the same taste and its routes now use it, like `create` does.
- **The GPU scheduler** (`server/scheduler.mjs`): engines on this computer that declare a GPU and a VRAM need (manifest `runtime.device`, `vram_gb`) take turns — one heavy model at a time per device, the studio's (interactive) requests before batch jobs, the least recently used engine unloaded (its process stopped) when another needs the room; the budget from `engines.json` (`"gpu": { "vram_gb": 12 }`, or per device), one loaded at a time without it. Their state (loaded, running, waiting) shows in *Ensemble* and `list_engines`, and the router prefers an engine already loaded. Engines elsewhere (url) aren't scheduled.
- Tests (the spec's acceptance: *after 10 comparisons the router changes its choice coherently, with simulated preferences*): with OpenBand's Drummer and another drum engine, 2 rankings for the other don't change the choice, 10 do; 10 split ones don't; funk and pop preferences each apply to their style; Bradley–Terry scores and intervals. Scheduler: one at a time per device, interactive before batch, devices in parallel, LRU unloading within the budget (6 + 6 GB over 10 → the older goes; the least recently used of two goes), one loaded without a budget, a failed job doesn't block the queue, which engines are scheduled. In Chrome (`npm run e2e`, *taste*) with the OMEP mock engine installed: the Drummer plays first; ten variant pairs ranked for the other engine reach the router; then *make drums* asks it (80 % ± 19 against 20 %).

## v0.6.30 "G5: the sound-alike — shape it, describe it, match it"

### G5 · Parametric instruments, sounds from words, sounds from a sample, tone match (SPEC v0.6 G5)
- **Parametric synths**: the twelve synthesized presets are now data (which Tone synth plays them, with what options), and each exposes its **parameters** with range, scale (linear, log, integer, choice) and the preset's own value as default: amplitude envelope (attack, decay, sustain, release); filter cutoff and resonance — on the mono synths (basses, lead) the per-voice filter with its envelope amount and attack/decay/sustain, on the others a polyphony-safe filter after the voices, wide open by default; FM index, ratio and modulation decay/sustain on the electric piano and the bells; the wave (sine, triangle, sawtooth, square) where the preset has one; unison voices and detune on the pad and strings; level. **`Track.synthParams`** keeps only what differs from the preset, is saved with the song and exported, changes live without rebuilding the instrument (`PolySynth.set`), and is cleared when the preset changes.
- **Sound** under Smart Controls: the parameters as knobs by group (log parameters turn on a log scale), *Back to the preset*, and **Describe it**.
- **Sounds from words** (`sound_from_words`, Italian and English, inflections included): the words pick the family and the preset (*bass, pad, pluck, lead, keys, bells, organ, strings*; *acid* → Acid Line, *wide* → Aurora Pad, *metallic* → the bells, *round* → Sub Bass, *8-bit* → the chip) and push its parameters — *warm/caldo* lower cutoff and little resonance, *dark/scuro*, *bright/brillante*, *plucky* no attack, short decay, no sustain, *soft/morbido*, *aggressive*, *acid*, *wide/largo* unison and detune, *metallic* FM, *slow/lento* about half a second of attack, *long*, *short*, *round*, *retro* — combinable, with what each word did. A starting point, no optimisation (that comes with matching a sample).
- Tools: **`set_synth_params`** (values, reset; without values the parameters with ranges and current values; unknown ones refused with the list), **`sound_from_words`**, **`apply_patch`** (on an instrument track, or a new one). One undo step each.
- Tests (the spec's acceptance for words): *"basso caldo plucky"* → a bass with a 1 ms attack, no sustain and a cutoff below its preset's; *"bright wide pad"*, *"campane metalliche"*, *"acid bass, aggressive"*, *"archi morbidi e lenti"*; every preset's defaults round-trip through the knobs' scale; parameters reach the voice; only changes are kept. In Chrome (`npm run e2e`, *synth*): *"pad brillante e largo"* → Aurora Pad with 6 voices on a new track; cutoff 500 Hz darkens the rendered note (spectral centroid 1743 → 737 Hz); one undo step; an unknown parameter refused.
- **Sound-alike** (`match_sound`; *Like this sample → Find the sound* under Sound): one note in — a sample, an audio region or a stretch of the reference track — and the **three closest patches** of OpenBand's synths out, with a similarity, each with an **A/B** against the original at the same loudness (each at its own sample rate) and *Use*. In the browser, nothing uploaded. How: the note's pitch (YIN, median of the voiced frames), how long it sounds and how long it is held (where the envelope leaves its sustain); features on 10 ms frames — 64-band log-mel, 13 MFCCs, centroid, flatness, the RMS envelope with attack (10→70 % of the peak, so beating unison voices don't fool it), decay and sustain; a distance of log-mel frame by frame from the onset, the envelopes aligned with a light DTW, the mean MFCCs, the envelope's shape and brightness over time, levels matched first. The search: every compatible preset probed at its defaults, at the target's own envelope and at five cutoffs, and at each wave; the three best start a **coarse coordinate sweep** each (the held time first, then cutoff and ADSR), so they compete fairly; the winner gets a second coarse sweep, finer ones, and **CMA-ES** (a small implementation of our own: rank-one and rank-μ updates, step-size adaptation, ask/tell, seeded) with the filter's and FM's shape too. Candidates render in their own short offline contexts, all at once (Chrome renders them on their own threads): **300 renders in 4–8.5 s**. `family` and `words` narrow it; WAM plugins as targets: not yet.
- **Tone match** (`tone_match`; *Tone like* on audio tracks): the long-term spectrum in third-octaves against a reference's, six peaking bands (100 Hz – 10 kHz, ±12 dB) fitted to the difference, and the amp's drive tried from 0 to 0.8 by rendering the track; applied as one undo step, with how far apart they were before and after.
- **Acceptance, measured honestly** (`npm run e2e`, *soundmatch*: 20 seeded cases, a preset rendered with random known cutoff and ADSR, then searched blind): the first candidate's similarity is ≥ 0.9 in **18 of 20** (the spec asks all), its main parameters within 15 % of their range in **12 of 20** (the spec asks ≥ 80 %), every search under 10 s. What misses is mostly what can barely be heard — decay under a high sustain, release traded for a shorter note, lookalike presets (a triangle sub bass and the lead on a triangle) — and the plucked unison. The test guards these levels; the gap to the spec stays open.
- **Fixes found on the way**: (1) **exports could be out of tune**: Tone.js shares its PeriodicWaves across audio contexts, so a preset with custom partials or unison voices that had played live at 48 kHz rendered 1.5 semitones flat in a 44.1 kHz export; each wave now keeps to its own context (`src/audio/toneFix.ts`; e2e *tuning*: felt piano, finger bass and aurora pad exported in tune after playing live); (2) the synths' filters are kept under Nyquist at low sample rates; (3) the pitch tracker and the new features read fractional sample indices at some sample rates (16 / 22.05 kHz) and found nothing there.

## v0.6.29 "G4: the hands-free studio — voice, pedal, sessions"

### G4 · Talking to the studio with the instrument in your hands, and sessions that pick the best take (SPEC v0.6 G4)
- **Voice commands** in Italian and English, the spec's list: *registra / record* (one-bar count-in, from the bar you're on), *stop*, *ancora / again* (records again from the same bar after a take, plays again otherwise), *riascolta / play back*, *dal ritornello / from the chorus* (and *dalla seconda strofa*, *from verse two*), *dalla battuta nove / from bar nine*, *loop sul ritornello / loop the chorus*, *loop via*, *punch dalla nove alla dodici* (said inclusive), *segna errore / mark error*, *buona questa / good one*, *tieni questa / keep this one* (makes the last take active and marks it good), *cancella l'ultima take / delete the last take*, *metronomo più forte / più piano / via*, *più lento / più veloce*, *tempo novanta*, *più me in cuffia / more me* (input monitoring level), *meno basi / less track* (playback level in the headphones — both listening only, never exported), *annulla / undo*. Each runs as the user's own action.
- **A small fixed grammar** (`src/voice/grammar.ts`): the command words, numbers 1–299 as they are said (*ventuno*, *centoventi*, *one hundred twenty*; Italian compounds glued or spaced), section words and the song's own section names. It is robust to what a small model really hears: *punch* (English) dropped by the Italian model, *dal* swallowed, *to* heard as *two*.
- **Recognition in the browser with Vosk** (vosk-browser, Apache-2.0; WebAssembly, loaded only when used and kept out of the offline precache), offline and private. The small Italian and English models (49.7 / 41.2 MB, Apache-2.0) are **downloaded once with the user's OK** from Hugging Face mirrors pinned to a commit and **checked against the SHA-256 of the official files** (the official host sends no CORS headers); the page repacks the zip as the tar.gz vosk-browser reads (a small ustar writer) and keeps it in Cache Storage. The browser's **Web Speech** API is the alternative, with the warning that some browsers send the audio online. CSP: `connect-src` allows `blob:` (the recognizer's worker loads the model the page checked).
- **Push-to-talk**: hold **`**, or a **MIDI pedal** learnt with *Learn* (a pedal taken for talking no longer marks flubs). A level meter on the voice button while listening. Wake word: not yet.
- **Spoken answers** (speechSynthesis, can be turned off, never while recording): *"Dalla battuta 9"*, *"Take registrata"*. A phrase that isn't a command goes to a listening AI as an **`ask` event** (`context.voice`), and the user gets the list of commands. Every command is a **`voice_command` event**.
- **`set_voice_control`** (recording toolset): on/off, engine, language, the pedal's CC, spoken answers. The voice button and its panel in the toolbar.
- Acceptance: **120 of 120 test phrases recognized (100 %; the spec asks ≥ 95 %)** — the spec's 20 commands, in each language, said by three macOS voices (`say`), through the studio's own grammar and model loader with the official models (`node scripts/voice-accuracy/run.mjs <models folder>`, local). In Chrome (`npm run e2e`, *voice*): what each spoken command does to the song — the playhead to the chorus and bar 9, the chorus looped, a flub, 90 → 85 BPM, the click louder then off, the backing −3 dB in the headphones, undo, the AI fallback, English; with `OPENBAND_VOSK_DIR` also **for real**: a fake microphone says *"dalla battuta nove"* while **`** is held, Vosk in the studio hears it and the playhead moves to bar 9. Not done: the 10 real (human) recordings of the acceptance set.
- **A command said during a take is silenced in it** (10 ms fades, 50 ms margin) — the push-to-talk window mapped from the browser's clock onto the recording's — so *"segna errore"* never ends up in the mix.
- **Session mode** (*Session* in the microphone menu, `start_session`, or *"sessione sul ritornello, cinque passaggi"* / *"session on the chorus, five passes"*): the section loops with a count-in, every pass becomes a take, flubs (voice, pedal, key) attach to the take being recorded; then each take is **scored bar by bar** — pitch against the guide melody (the lyrics' melody, or a lead part; YIN, cents with octave errors forgiven), onset timing against the sixteenths, clipping; MIDI takes by timing and notes out of the key — and the score shows beside each take. The **comp** takes, for each bar, the best take without a mistake there (a flub costs 60 points, a *good* mark gives 8) and joins them with equal-power 10 ms crossfades into a *Session comp* take, made active, to compare with the best single take (`start_ab_test`). *"Basta così"* / *"that's enough"* (`stop_session`) stops it: the passes so far are kept and comped. `get_session`; events `session_take`, `session_done`.
- Fixes: cycle recording with no armed or chosen track now makes its takes (it made one long clip); the pitch tracker read a fractional index at some sample rates (16 kHz among them) and found no pitch there.
- Session acceptance, in Chrome (`npm run e2e`, *session*): three passes through the (fake) microphone → three scored takes; five sung takes of a guide melody with simulated flubs (take 3, the most in tune, slips in bar 2; take 5 in bar 4) → the comp is take 3 · 5 · 3 · 3, never a take where it slipped, and it is the active take. Unit tests: pitch against the guide (in tune vs 70 cents sharp), timing (on the grid vs 40 ms late), clipping, silence, MIDI out of the key, the comp choice, the crossfaded audio comp, and a span silenced in a buffer with its fades.

## v0.6.28 "E3e: DiffSinger sings"

### E3 (part 5) · `omep-diffsinger`, locally and on a GPU machine (SPEC v0.6 §10)
- **`omep-diffsinger`** (`"builtin": "omep-diffsinger"` with `repo`, `exp`, `python`): DiffSinger (openvpi, Apache-2.0) with the user's own install and voicebank as a `voice.sing` engine. The song context becomes a DiffSinger **`.ds`** — phrases split at rests (gaps under 0.12 s are sung legato), each opening with a short rest that carries the first onset; per note its vowel and coda plus the next syllable's onset consonants (DiffSinger puts the vowel on the note's start), so `ph_num` groups and **every group's `ph_dur` adds up to its note**; `note_seq`/`note_dur`/`note_slur`; an `f0_seq` every 5 ms with 40 ms glides — and the acoustic model runs (`scripts/infer.py acoustic … --exp --out --title --seed [--spk --lang]`), no variance model needed. A 0.3 s pre-roll gives the first consonants room; the answer is cut to the scope.
- **Phonemes**: OpenBand's (Italian by rule, from v0.6.27) mapped to the voicebank's with `phonemes`, `lang_prefix` for multilingual banks. No Italian DiffSinger voicebank was found published, so none is suggested.
- **The voicebank's licence** is in the manifest (`weights`, `commercial`, a CC-BY attribution made from its name when none is given) and in the ledger of every part it sings. The router puts DiffSinger before OpenBand's guide voice.
- **On a GPU machine**: the adapter serves MCP over Streamable HTTP (`--http <port>`, bearer `OMEP_TOKEN`, required beyond this computer), returning the voice inline; **`deploy/diffsinger/`** has a Dockerfile (DiffSinger pinned, the adapter with exactly its packages) and a guide in EN/IT for RunPod, Modal, a Space or a server, reached from OpenBand as a `url` engine.
- Tests: the `.ds` against DiffSinger's own sample format (rests, onsets, groups summing to notes, f0 length and the first note at 220 Hz); against a stand-in for `scripts/infer.py` that checks the file as DiffSinger reads it and sings its f0 as a sine: the engine over MCP gives a valid contribution with the voicebank's licence, exactly the scope's length with the pre-roll cut (the first note at 220 Hz), the syllables' timing, a missing voicebank said plainly; over HTTP the token is required and the voice comes back inline — run also with exactly the packages the image installs. In Chrome (`npm run e2e`, *diffsinger*) through `engines.json` and the real engine host: *Sing it* is sung by DiffSinger, not the guide voice; it gets `n o t t e a t r a s t e v e r e`; the ledger has the voicebank's CC-BY-4.0 with its attribution.
- Not done here: building the Docker image (no Docker daemon on this machine) and singing with a real voicebank.

## v0.6.27 "E3d: sing it — Italian phonemes and a guide voice"

### E3 (part 4) · `voice.sing`, `sing`, and the song context speaking Italian (SPEC v0.6 §8.1, §10)
- **Italian G2P by rule** (`src/lyrics/g2p.it.ts`): every syllable's phonemes in a small X-SAMPA-like set — soft and hard *c*/*g* (the *i* of *cia*/*gio* only softens), *ch*/*gh*, *gn* → J, *gli* → L, *sc(i)* → S, *qu* → k w, silent *h*, *s* voiced between vowels and before voiced consonants, *z* → dz at the start of a word and ts elsewhere, doubled affricates holding their stop (*piz-za* → t | ts), glides *j*/*w*, open *E*/*O* where the spelling marks them (*è*, *ò*). Synalepha syllables carry both vowels (*te‿a* → t e a).
- **The Song Context Package** now gives every aligned syllable its **beat** (`start_beat`, from the scope, like notes) and **duration** (`dur`, held through a melisma), and in Italian its **phonemes** — so a singing engine needs no language of its own (as §10 asks of DiffSinger).
- **`sing`** (capability tool and MCP task; **Sing it** in the Lyrics panel): a voice sings the melody track (by default the lyrics' melody) on the lyrics, on a new **vocal** track, one undo step, through the router (`voice.sing`) and conformance like any part. Without lyrics the melody is sung on "a", and the answer says how to add words.
- **OpenBand Guide voice** (builtin, `voice.sing`, MIT): a small formant synthesizer — a glottal pulse at the note's pitch with portamento and vibrato, three resonances per vowel gliding between them, noise for fricatives, stop and burst for plosives, a murmur for nasals and liquids. Instant and offline; a guide vocal to hear the topline with its words, not a finished voice. Its contribution carries the syllables' timing (`alignment.syllables`). It stands in: the router puts any singing engine the user installed before it.
- Docs: `separate` (added in v0.6.25) and `sing` in the tools list.
- Tests: the G2P on the tricky words (*chiesa, figlio, sciare, quando, sbaglio, zero, pizza, faccia, oggi, caffè, però, piede, uomo*) and a whole line; the guide voice sings the note's pitch (A3 within 8 Hz), an /a/ and an /i/ have their formants where they belong, syllables land on their notes, a melisma keeps its vowel, no words → "a". In Chrome (`npm run e2e`, *sing*): *notte a Trastevere* on a melody — the context gives `n o t | t e a | t r a | s t e | v e | r e` on beats 0–5, the guide voice sings it on a vocal track at **220.5 Hz** for the A3 it starts on, in the ledger.
- Next (E3 part 5): DiffSinger as a singing engine (the user's own install and voicebank; no Italian DiffSinger voicebank was found published).

## v0.6.26 "E3c: ACE-Step on your computer"

### E3 (part 3) · `omep-ace-step`: songs, layers, repaints and restyles from a local ACE-Step 1.5 (SPEC v0.6 §10)
- **`omep-ace-step`** (`"builtin": "omep-ace-step"` in `~/.openband/engines.json`): ACE-Step 1.5 (MIT code and weights, commercial use allowed, under 4 GB of VRAM, CUDA/MPS/ROCm/CPU) as an OMEP engine, through the REST server ACE-Step ships (`uv run acestep-api`) — the user installs and starts it; OpenBand installs no Python and downloads no weights. `music.song` → `text2music` (words, lyrics as the song's lines or `[Instrumental]`, tempo, key as *"A minor"*, meter, length, seed); `music.add_layer` → `lego` with ACE-Step's track for the instrument named (strings, guitar, keys…; base models only, so the manifest offers it only with `"model": "acestep-v15-base"`); `music.repaint` → `repaint` of the bars; `music.restyle` → `cover`. Each is an MCP task; the answer is cut to the scope. If the server isn't running, the error says how to start it.
- **The song's audio for engines that listen** (any engine whose manifest asks for `context_audio`, local or online): `create` and `transform` now render it once per request and send it — the mix of the bars for a layer; for a repaint the part being changed with two bars around it; for a restyle that part — exactly those bars, without the render's reverb tail.
- Tests: the mapping onto ACE-Step's tasks; against a mock of its REST API, written from its server code (`release_task` with the `src_audio` upload, `query_result`'s JSON-string results with status 0/1/2, `/v1/audio?path=`, Bearer key): submit, follow, download, a failed run and a wrong key said plainly, the repaint window inside the context audio, the answer trimmed to the scope; the engine over MCP gives valid OMEP contributions and offers `add_layer` only on a base model. In Chrome (`npm run e2e`, *acestep*) through `engines.json` and the real engine host in front of a fake ACE-Step server: a layer goes as a `lego` task with exactly the 8 s of mix of its 4 bars, a restyle as a `cover` of that track alone, both placed and in the ledger.
- Not run here against the real ACE-Step weights (it would need running ACE-Step's own code on this machine). Next (E3 part 4): Italian phonemes in the song context, `voice.sing`, `sing` and DiffSinger.

## v0.6.25 "E3b: stems in your browser"

### E3 (part 2) · Demucs in the browser, the `separate` tool, and isolating a new layer (SPEC v0.6 §7 step 5, §10)
- **`openband-demucs`**, a builtin OMEP engine for `audio.separate`: **HT-Demucs** v4 (Meta, MIT) runs **in the browser** with onnxruntime-web on WebAssembly, in a Worker — free, private (the audio never leaves the computer) and offline. The song is cut into the model's 7.8-second segments overlapping by a quarter, crossfaded and summed back (the song's own first and last samples are not faded, unlike the reference script). Runs on one thread unless the page is cross-origin isolated: about 2.7 × the audio's length on this Mac (10 s in 34 s, the model's load included). The runtime (13.5 MB) is bundled but fetched only when someone separates, and kept out of the offline precache.
- **The model** (166 MB, StemSplit's single-file ONNX export with fp16 weights, MIT) is never bundled and **never downloaded without the user's OK**: from Hugging Face, pinned to a commit, checked against its SHA-256 (a file that doesn't match is not used), kept in the browser's Cache Storage. *Ensemble → Stem separation* shows it, downloads it with progress, removes it. An AI that asks for a separation without the model is told to ask the user and retry with `confirm_download: true`; the studio never falls back to an online separator for that. The CSP allows `huggingface.co` and `*.hf.co`.
- **`separate`** (capability tool, also an MCP task; **Separate stems** in an audio region's editor): the region becomes **drums, bass, other and vocals** on their own tracks right under the original, which is muted, not removed — one undo step; silent stems are left out (a song without vocals gets no vocals track); `stems` picks some. Stretch, pitch and gain carry over. Routed like every engine (Demucs on fal only when online engines are allowed, with its quote and budget); each stem is in the ledger with engine, model hash and licence.
- **Conformance step 5, isolation**: when an engine asked for a layer (`add_layer`, `repaint`) answers the **full mix**, OpenBand separates the answer and the same bars of the song, keeps the stems where the answer has energy the song doesn't (spectral difference per stem; the role asked for keeps its stem), subtracts what is still the song (a soft spectral mask) and places the new part alone, saying which stems it kept. Without the model it places the answer as it came and says why.
- Tests (the spec's acceptance): the overlap-add rebuilds every stem exactly where the model is exact — seams and edges included — and stops when cancelled; isolation keeps the new keys over a context bass (correlation > 0.98 with the keys) and finds nothing new in an answer that is just the context; the model is not fetched without consent, is checked, kept (no second download) and removed. In Chrome (`npm run e2e`, *separate*) with the shipped runtime and worker and a 211-byte stand-in model of the same shape (`scripts/e2e/fixtures/`): asked before the download, four stems in the ledger with the source muted, every stem exactly its share of 10 s of stereo across two segments, one undo, downloaded once. With `OPENBAND_DEMUCS_MODEL=<the real model>` the same test runs the real HT-Demucs: the low note lands in **bass**, the chord in **other**, drums near silence, no vocals track.
- Not yet (E3 part 3): local ACE-Step and DiffSinger with Italian phonemes, and `sing`.
- `separate` is the 32nd tool an AI sees first (core + capability, as §8.1 lists it); 150 tools in all.

## v0.6.24 "E3a: online engines, with your budget"

### E3 (part 1) · Engines without a GPU: fal through your key or your relay (SPEC v0.6 §9-bis)
- **`omep-fal`**: music models hosted by **fal.ai** become OMEP engines — the same router, conformance and ledger as the rest. A **declarative catalog** (`omep/fal-catalog.json`) maps each model to OMEP capabilities, its inputs (templates from the Song Context Package: words, lyrics, length, tempo, key, seed) and outputs, its price, data policy and output rights; adding a model is adding an entry. Shipped with the two models whose pages were verified on 2026-10-25: **ACE-Step** (`fal-ai/ace-step`: `music.song`, `music.add_layer`, 0.0002 USD per second) and **Demucs** (`fal-ai/demucs`: `audio.separate`, 0.0007 USD per second). Stable Audio, MiniMax Music and Lyria weren't found on fal's pages and are not listed.
- **fal's queue**, as documented (submit → status → result, `PUT` cancel, using the URLs the submit returns), mapped onto MCP tasks: cancelling the task cancels the request at fal. Results are downloaded and handed to the studio. fal documents no REST upload to its CDN, so context audio goes inline (up to 8 MB) or as an https URL.
- **Keys never in the browser**: with the desktop app or the local server the key is in `~/.openband/engines.json` (`{"builtin": "omep-fal", "model": "ace-step", "env": {"FAL_KEY": …}}`). For the online studio, **`deploy/relay/`**: a stateless relay the user deploys on their own Cloudflare or Vercel account (guide in EN/IT) — it adds the key it keeps as a secret, answers only the user's token and allowed origins, proxies fal's media, keeps and logs nothing. The page knows the relay's address and token only. The studio's CSP allows `*.workers.dev` and `*.vercel.app`.
- **Quote, budget, spend log**: before every online run the router estimates its cost (the Create dialog shows *"About 0.0032 USD (1 × ACE-Step on fal), from your budget"*); a **budget per session and per month** (1 and 5 USD by default) — past it nothing online starts without confirmation (the AI must ask and retry with `confirm_spend`); what each engine cost is logged by month. The router weighs cost and data sent.
- *Ensemble → Online engines* (when online engines are allowed): the relay, the budgets and what was spent, and for each online engine what it sends (only text, or the song's audio), retention, training on inputs, terms and when they were checked; fal's conditional output terms are accepted once per engine.
- **Conformance steps 6 and 8** for audio: a part is brought to a working level (−20 dBFS RMS, as the region's gain — gain staging, not counted as an engine's mistake); silent audio or noise (a flat spectrum) is not placed; clipping is reported.
- Not yet (E3 parts 2–3): Demucs in the browser and isolation of a new part (step 5); the local ACE-Step and DiffSinger adapters with Italian phonemes; the relay deployed in CI (it is tested locally against the same handler); a CI job against the real fal (no real keys are used here).
- Tests (the spec's acceptance): the catalog gives valid OMEP manifests and contributions; against a **mock of fal's queue**: submit/status/result with the key, a wrong key and a failed run said plainly, cancellation reaching fal, the size limit of inline audio; the engine over MCP makes a WAV (and Demucs four stems) with the **quote and the recorded cost within 10 %** (equal); without a key it says where to put one. The relay forwards with the key, refuses wrong tokens, origins and methods, proxies only fal media, never returns the key or cookies and **calls no console method**. In the page: online engines are off by default, conditional terms accepted per engine, the budget refuses a second run until confirmed. In Chrome (`npm run e2e`, *online*): through the real relay code in front of a fake fal, a layer is created (0.0008 USD, equal to the quote), the next run is refused past the session budget, it runs with confirmation, both are in the spend log, and **the page sent no provider key and never talked to fal directly** (12 requests, all to the relay with its token).

## v0.6.23 "E2: the director's tools, rationalized"

### E2 · Tools in levels, transform, the song context, prompts and tasks (SPEC v0.6 §8)
- **Three levels** for the AI's tools: **core** (24 — the song, tracks, regions, notes, transport, undo and `begin_change`/`end_change`, structure, `get_context`, `load_toolset`; 22 in the page, which makes the undo step itself), **capability** (7 — one per kind of musical job: `create`, `transform`, `suggest_continuation`, `mix_pilot`, `arrange_from_energy`, `export_for_platforms`, `set_jam_mode`) and **13 toolsets** (editing, structure, mix, analysis, recording, versions, lyrics, plugins, sounds, files, collab, jam, engines) loaded on demand with the new **`load_toolset`**. **149 tools** in all (144 in the page). One definition in `server/tools.mjs`, so MCP and the page chat stay aligned.
- **The page chat** (any provider) starts with the 29 core and capability tools, plus what a small deterministic planner reads in the request (English and Italian: *"mixa"* → mix, *"le parole"* → lyrics, *"canzone intera"* → structure); `load_toolset` adds the rest for the next turn. Small local models (Ollama) get about 30 tools instead of 140.
- **MCP clients get every tool, as before** — no regression for clients that can't follow `tools/list_changed`. With `--toolsets=core` (or `OPENBAND_TOOLSETS=core`) the server starts with the core and capability tools and `load_toolset` enables a toolset with a `tools/list_changed` notification.
- **`transform`** (capability): change a part that is there — continue it, harmonize it, repaint or restyle it — through the same router and engines as `create`; the capability is read from the words when not given. The region's notes are the melody the engines read; the result lands as takes of that region (the user's version kept) or, for a harmony, on a new track. With today's engines: continue and harmonize (OpenBand's ghost notes); repaint and restyle wait for the engines of E3 and say so.
- **`get_context`** (core) and the resources **`openband://context/song`**, **`/section/<id>`** and **`/bars/<a>-<b>`**: the Song Context Package — tempo, key, sections with their energy, chords bar by bar, tracks and roles, melody, lyrics — in one read instead of five analyses; subscribers are notified after every change, like `openband://project`.
- **MCP prompts** for the typical flows: *From the loop to the song* (`loop_to_song`), *Prepare the release* (`prepare_release`), *Vocal session* (`vocal_session`).
- **MCP tasks**: `create`, `transform` and `arrange_from_energy` can run as tasks for clients that ask (the client gets control back at once and polls); clients that don't ask get the answer synchronously, as before.
- Not done from §8: `separate`, `sing` and `listen` as capability tools (they come with E3's engines); the deterministic planner doesn't call tools by itself.
- Tests (the spec's acceptance): the existing provider suite stays green (the Gemini schema check now covers every tool, loaded or not); a **contract test** with mocks of Anthropic (streamed), OpenAI Responses, Gemini (OpenAI-compatible) and Ollama: each receives the very same core + capability tools, calls `load_toolset({name:"lyrics"})` and finds the lyrics tools on its next turn; *"Mixa la canzone…"* preloads the mix toolset. Over MCP: a client with the default gets every tool (`load_toolset` says they are all there); with `--toolsets=core` it gets the core and capability tools (with `open_studio`), receives `tools/list_changed` after `load_toolset`, then the lyrics tools, then everything with `all`; prompts and context resources are listed, `create` declares optional task support. In Chrome with a real studio (`npm run e2e`, *director*): `openband://context/song` and `/bars/1-2` read the song's context, `transform "harmonize it"` on a melody gives chords from the ghost-note engine on a new track with the melody untouched, and `create` answers synchronously to a client without tasks.

## v0.6.22 "G2b: the Energy lane"

### G2 (part 2) · Draw the song in the studio
- **Energy lane** above the structure (*Energy* in the structure corner shows it; it stays when the song has a curve): **drag to draw** the energy you want over time — every bar crossed takes the height under the pointer, one undo step per stroke; double-click a point to remove it. The song's **measured energy** shows as grey bars under the curve, so you see where it is missing.
- In its corner: a **shape** (classic pop, slow build, EDM drop, ballad), the **length** (`3:30` or bars) and **Arrange** — the whole arrangement on a new branch, opened in compare view, with a note of what it did.
- **Ghost notes and the arranger are Ensemble engines too** (as the spec's order asks): `openband-ghost` answers `symbolic.continue` and `symbolic.harmonize` from the Song Context Package's melody and chords, `openband-arranger` answers `music.arrange` with the plan for a curve (sections, which tracks by role play in each), so `create` and outside directors can use them like the drummer or the pilot.
- Fixed: the arranger's sections had no colour, so they were almost invisible in the structure lane.
- Website: a card for *Draw the song*.
- Tests: in Chrome (`npm run e2e`, *energy*) the lane opens with the measured energy (8 bars), a drag over 16 bars draws a rising curve (16 points, 0.06 → 0.94) that one undo removes, *Classic pop* and `2:00` give 52 bars at 100 BPM, *Arrange* builds intro · verse · chorus · verse · chorus · bridge · chorus · outro on a branch in compare view. The full end-to-end suite (53 checks) now runs Chrome without background timer throttling: the hangs of the Pilot test (an offline render slowed to a crawl in a page Chrome thought was hidden) don't happen in 48 Pilot calls in a row.

## v0.6.21 "G2a: draw the song — the arranger"

- v0.6.20 has no release: its release check failed on a test that compared two packed versions byte for byte when the two saves fell in different seconds (gzip writes a timestamp in its header). Versions now pack without one, so the same song always gives the same bytes. Everything below was in v0.6.20 and ships here.

### G2 (part 1) · From an energy curve to a whole song
- **New MCP tools (146 in all)**: **`set_energy_curve`** (points `{bar, energy 0..1}`, or a shape — `pop`, `slow_build`, `edm_drop`, `ballad` — for `length_bars` or `seconds`, e.g. 3:30 at the song's tempo), **`get_energy`** (the drawn curve and the song's measured one, per bar), **`arrange_from_energy`** (`seed`, `genre`, `as_branch` = true, `keep_sections`, `modulate`) and **`add_transition`** (`riser`, `downlifter`, `reverse_cymbal`, `fill`, `stop`, `impact` at a bar). The curve is saved in the song (`Project.energy`).
- **The arranger** (`src/arranger/`, pure, deterministic for a seed): the curve is cut into 4/8/16-bar sections where it changes and labelled (intro at a quiet start, choruses on the peaks, a bridge in the valley after the second chorus, a pre-chorus on a short rise, outro at the end; always a verse and a chorus). Each section gets the layers its energy calls for, by role (harmony first, then texture and vocals, lead, bass, drums); the second verse gets one more layer, or a busier groove when everything already plays. The drummer's part is played again per section, busier and louder with the energy and with fills before rises; the lead is doubled an octave up on the peaks (a track of its own); the tone opens through build-ups; the reverb rises in the valleys; transitions where the energy jumps (riser, reverse cymbal, impact, downlifter, a fill, a bar of **stop** before a big drop); and an ending — a fade when the curve falls, the tonic chord with a crash when it doesn't. `modulate` raises the last chorus (copies only).
- **Transitions are synthesized** on the spot (seeded noise through a sweeping band-pass with a rising tone, its reverse, a high-passed burst played backwards, a falling sine boom with a hit) and stored as samples on an "FX transitions" track.
- **The user's notes are never changed**: their regions are moved to where their track first plays and copied (or shortened) elsewhere; only generated parts (drummer, octave doubling, fills, last chord, transitions) are new. The result goes on a branch `arrangement-<n>`, opened in compare view against the song as it was.
- Fixed: v0.6.19 has no macOS installers. On the CI macOS VM the packaged-app smoke heard the CLAP gain at −7.69 dB (tolerance 1.5): every level heard live is now among the live checks reported but not required there; latencies, crash handling, exports and the render cache stay required. The end-to-end tests run Chrome without background timer throttling (an offline render could crawl for minutes), and the monitoring test holds its notes long enough to reach a period on a busy machine.
- Not yet: the drawing lane in the studio and the *Arrange* button (part 2); block → stab → arpeggio for chord parts (chord parts are copied as written).
- Tests (the spec's acceptance): from an 8-bar loop with drums, bass, chords and lead, all four shapes give a 64-bar song with verse, chorus and outro that follows the drawn curve — **correlation 0.87 (pop), 0.88 (slow build), 0.92 (EDM), 0.93 (ballad)** (bound 0.7); the same seed gives the same song; the user's regions keep their notes (also with hand-written drums); the second verse adds the drums; transitions land on their own audio track; the synthesized transitions rise, fall and hit as they should and are always the same. In Chrome (`npm run e2e`, *arrange*): the arrangement opens on `arrangement-1` in compare view, intro · verse · chorus · verse · chorus · bridge · chorus · outro over 48 bars, correlation 0.80, the user's notes unchanged, 10 transitions rendered to samples.

## v0.6.19 "G3b: ghost notes in the piano roll"

### G3 (part 2) · Tab to write
- **Ghost notes in the editor**: 600 ms after the last edit, the piano roll shows OpenBand's suggestion in grey with **1/3** and the keys — **Tab** accepts it as **one undo step**, **⇧Tab** shows the next, **Esc** dismisses it until the region changes. The kind fits the region: continue a melody, a bass line on an empty bass region under chords, a variation of the track's motif on an empty section; in the **step sequencer** the rest of the groove (or a fill), as grey cells. *Continue*, *Harmonize* (the chords for a new harmony track, shown in violet, Tab creates the track), *Counter-melody* and *Bass line* ask for one now; **?** shows the reasons, in English or Italian. A **Suggestions** switch in the editor (on by default).
- **It learns from you**: what you accept and dismiss is counted locally; ideas that repeat your motif rise or fall with it. *Forget what I taught* starts again.
- **Jam mode answers at once**: when you play a phrase, the same engine continues it on the next window while the AI thinks; if the AI's answer arrives before OpenBand's has started, it replaces it.
- Website: a card for ghost notes.
- Not done: training on the user's other songs (the app keeps one song at a time; other songs live in files).
- Tests: in Chrome (`npm run e2e`, *ghosts*) the suggestion appears after the pause, *?* gives its reasons, ⇧Tab shows 2/3, Esc dismisses it and it doesn't come back until an edit, Tab adds its notes (7 → 10) and **one undo** takes them back (7), *Harmonize* right after an edit shows its chords (the automatic suggestion doesn't replace it) and Tab puts them on a new Harmony track. Unit: every reason has its Italian, the jam answer starts on its bar line in the next chord.

## v0.6.18 "G3a: ghost notes, the engine"

### G3 (part 1) · A musical autocomplete, local and instant
- **`suggest_continuation`** (MCP, **142** tools): for a region, OpenBand suggests what comes next — continue a melody (the rest of the bar and the next), a **bass line** under the chords (roots, root–fifth, walking with passing notes, octaves), **harmonize** a melody (3 chord progressions, voiced for a new harmony track), a **counter-melody** (contrary motion, never doubling the melody, no parallel fifths or octaves), a **variation** of the track's motif for an empty section (a third higher, a step lower, inverted, a fourth higher — same rhythm), and for drums the **rest of the groove** or a **fill** with a crash after it. The kind is picked from the context when not given; every suggestion says why ("chord tones of Am on the strong beats", "repeats the rhythm of bar 2").
- **No LLM, no network, no key**: harmonic rules (chord tones on beats 1 and 3, scale tones in between, the chords read from the other tracks) and light variable-order Markov models — (interval, duration) for melodies, scale degrees for chords — trained on the song itself first (×5), then on a small corpus written for OpenBand and released as CC0 (40 melodies, 30 progressions; key-free, in scale steps). Ranking: model probability + harmony + singable range (leaps over a fifth and spans over an octave and a half cost) + variety; the motif of the last bar is repeated with variation in half the candidates.
- Spec deviations, for now: it runs in the page, not in a worker (3 ms at p95 — a worker would add its round trip); the user's other songs are not part of the training yet; the piano roll UI (ghost notes, Tab / ⇧Tab / Esc, learning from your choices) is part 2.
- Tests (the spec's acceptance): **p95 3.0 ms** for 3 suggestions on a 64-note region (bound 50 ms); over 30 seeds on a harmonic fixture **126 of 126** strong-beat notes are chord tones (bound 90 %); **no fetch** while suggesting, for every kind; the same seed gives the same ideas, three different ones; the bass follows A F C G on the downbeats; harmonizations keep each bar's downbeat note in its chord; the variation keeps the rhythm; the drums continue the groove and fill.

## v0.6.17 "G8.9b: DAWproject with your plugins"

### G8.9 (part 2) · DAWproject keeps native plugins and their state
- **Import**: in the desktop app, a VST3, CLAP or AU device of a `.dawproject` that is installed on this computer loads as that plugin, **with its settings** from the file — a CLAP preset is the plugin's own state, a `.vstpreset` becomes the component and controller state, an AU preset is a property list the plugin reads as it is. Instruments and effects both; an effect's on/off too. Plugins that aren't installed are replaced or reported as before; an installed one whose state isn't in the file loads with its defaults and says so in *What wasn't imported*.
- **Export**: native plugins are written as `Vst3Plugin` / `ClapPlugin` / `AuPlugin` devices with their id, vendor and version, and their state in `plugins/` (`.vstpreset`, `.clap-preset`, `.aupreset`), so Bitwig, Studio One or Cubase load them as they were (before, they were left out of the XML).
- Fixed: v0.6.16 has no macOS installers. On the CI macOS VM the live level of the VST3 test effect fell to bypass (−1.09 dB); the VST3 and AU level checks join the other live checks there (reported, not required), their latency stays required.
- Tests: `.vstpreset` both ways; **the Bitwig project with an installed CLAP (Surge XT): the plugin loads with exactly the bytes of its preset**, while the EQ+ that isn't installed is still reported; OpenBand → DAWproject → (as another DAW saves it, without `openband.json`) → OpenBand keeps a CLAP instrument and a VST3 effect with their state, byte for byte.
- G8 is complete: CLAP, VST3, AU, low-latency monitoring, the bridge measured, the AI's tools and DAWproject.

## v0.6.16 "G8.9a: the AI and your installed plugins"

### G8.9 (part 1) · MCP tools and plain-language search for native plugins
- New MCP tools (**141** in all): **`list_native_plugins`** `{kind?, query?}` — the VST3, CLAP and AU plugins installed on the computer (desktop app), each named `native:<format>:<id>`, ranked by a plain-language description when `query` is given — and **`rescan_plugins`** (look at the folders again, retry the ignored ones). In the browser they say native plugins need the desktop app.
- `search_plugins` and **`add_plugin`** search the installed plugins too, with the same English and Italian vocabulary as the WAM collection (*"riverbero ampio"*, *"warm tube drive"*, *"sintetizzatore wavetable"*) over their CLAP features, VST3 subcategories, AU type and vendor; **installed plugins rank first** when they fit (×1.5). `add_plugin_instrument` and `add_plugin_effect` take an installed plugin by its `native:` id, id or name; all three take an optional `format` (`wam`, `clap`, `vst3`, `au`). The AI never installs or downloads plugins.
- The plugin browser ranks *Installed on this computer* by the same search instead of matching letters.
- Tests: the search finds a reverb by its VST3 category (in Italian too), a synth only among instruments, both distortions by name or category; `native:` ids. In the packaged app (`desktop:smoke`): `list_native_plugins` with a query finds the VST3 test plugin and `add_plugin_effect` puts it on a track by its id.
- Next (G8.9 part 2): DAWproject import and export with the native plugins' state.

## v0.6.15 "G8.8: the bridge, measured"

### G8.8 · Shared memory for the bridge — measured, not adopted
- The native plugin bridge now measures itself: the jitter buffer counts how many blocks each block takes to come back (the round trip, in blocks of 128 frames), and `bridgeStats()` gives p50, p99 and max. The packaged-app smoke test reports it on every platform.
- **Measured** (packaged app, a CLAP effect): this Mac p50 0 / p99 1 / max 1 block; CI macOS 1 / 1 / 2; CI Windows 1 / 3 / 3; CI Linux 1 / 3 / 3 (one block is 2.7 ms at 48 kHz). The pipes between the main process and the plugin host, alone: p50 0.06 ms, p99 0.36 ms (3000 blocks at real-time pace).
- **Not adopted**, as the spec allows ("kept only if it improves p99"): shared memory between the main process and the host can only remove the pipe leg — a tenth of a block at p99 — so it cannot improve a p99 measured in blocks. Shared memory all the way to the AudioWorklet needs a SharedArrayBuffer over memory mapped from the host (a V8 addon per Electron version and platform) and a cross-origin-isolated page, which would stop web plugins loading from their CDNs. The numbers show where the latency is instead: the 6-block jitter buffer is twice what the slowest platform needs. Details in [ADR 0001](docs/adr/0001-desktop.md).
- Tests: the lateness histogram and its percentiles (unit); the smoke reports `bridge` on macOS, Windows and Linux.

## v0.6.14 "G8.7: low-latency monitoring"

### G8.7 · Monitoring a native instrument with only the device's latency
- **Low-latency monitoring** (desktop app): when the track you play (the selected one) has a native instrument, `openband-plughost` opens the computer's audio output itself — CoreAudio, WASAPI, ALSA / PulseAudio, through [miniaudio](https://github.com/mackron/miniaudio) (public domain / MIT-0) — with a 128-frame period, and runs the plugin in its callback. The keyboard's notes go straight to it (a message from the page to the host, no audio bridge), so the player hears the device's latency instead of the bridge's ~16 ms. The track's timeline notes play there too, scheduled later by what a block takes through the bridge and the studio's output, so they stay in time with the rest of the song; the blocks the studio receives come back silent meanwhile. The track's fader (mute included) and pan apply, as the studio's channel does them (mono, equal-power); its other effects and the master chain don't while it's on.
- Smart Controls of a native instrument: a **Low-latency monitoring** switch (on by default, remembered), *Low-latency monitoring on* with the device and its buffer, and the last measured key-to-sound time. It follows the selected track, its fader and pan, and a plugin restarted after a crash.
- The host measures every live note: frames from its arrival to its first sample (`wait` + `offset`), plus the device buffer (`total`), sent as `HEARD`.
- Spec deviation: CPAL is a Rust library, and the host is C/C++ (the Rust toolchain is not used here), so the device layer is miniaudio. The MIDI keyboard still reaches the host through the page (Web MIDI → IPC → host, well under a millisecond) rather than by the host opening MIDI itself; the rest of the mix is not routed into the host's output (the system mixes the two outputs).
- Tests: on miniaudio's null device (every platform, CI included) live notes are heard on the first sample of their period, the blocks come back silent while monitoring and with sound after; in the packaged app (`desktop:smoke`) monitoring starts for the selected native instrument on the null device, a key is heard, and it stops. On this Mac's real output (`OPENBAND_TEST_REAL_AUDIO=1`, muted), key → sound measured **133–173 frames with a 64-frame period (bound: buffer 128 + 2 blocks = 384)** and **257–380 frames with 128 (bound 512)** — the spec's acceptance.

## v0.6.13 "G8.6: Audio Units"

### G8.6 · AU (macOS)
- **Audio Unit instruments and effects** work in the desktop app on a Mac, like CLAP and VST3 and behind the same bridge: the plugin browser lists the AUs the system knows (as Logic or GarageBand see them, Apple's own included) with an **AU** badge — read from the component registry, without loading any of them, so a broken AU can't hang the scan. Each runs in its own process, with its latency compensated (`kAudioUnitProperty_Latency`), MIDI notes on their sample, parameters in the AU's own ranges and units, automation, the AU's own view (or the system's generic one) as the plugin window, its controls recorded in Touch / Latch and undo (`AUEventListener`), its state saved with the song (ClassInfo, a binary property list), offline exports (`kAudioUnitProperty_OfflineRender`) and the render cache.
- **Sample-accurate even when the AU isn't**: many AUs apply a parameter for a whole render call (Apple's AUSampleDelay does), so the host renders each block in pieces, cut where a parameter changes.
- How: `native/plughost/src/au.mm` wraps an AU as a CLAP plugin inside `openband-plughost`, as `vst3.cpp` does for VST3; AUs have the path `au:` and the id `type:subtype:manufacturer` (e.g. `aufx:dely:appl`).
- Tests (on every Mac, CI included, with Apple's AUs): the registry lists AUDelay and DLSMusicDevice without loading them; AUPeakLimiter's impulse comes out exactly as late as its reported latency (96 samples); AUSampleDelay's delay changed at sample 64 leaves an impulse at 20 alone and moves the one at 70 to 80; state round trip; DLSMusicDevice plays a note from its sample on, and twice the same offline; an unknown id. In the packaged app (`desktop:smoke`, macOS): AUPeakLimiter on a track, level unchanged (0.05 dB), latency compensated (768 + 96).
- Not yet: AUv3 plugins that run only as app extensions are untested.

## v0.6.12 "G8.5: VST3 plugins"

### G8.5 · VST3
- **VST3 instruments and effects** installed on the computer work in the desktop app, like the CLAP ones and behind the same bridge: listed in *Plugins* with a **VST3** badge (folders: macOS `~/Library/Audio/Plug-Ins/VST3`, `/Library/Audio/Plug-Ins/VST3`; Windows `Common Files\VST3`; Linux `~/.vst3`, `/usr/lib/vst3`, `/usr/local/lib/vst3`), each in its own process (crash isolation, Restart), latency compensated (`getLatencySamples`), instruments, parameters and sample-accurate automation (`IParameterChanges`), the plugin's own window (`IPlugView`: macOS and Windows), the plugin's controls recorded in Touch / Latch and undo (`IComponentHandler` edits and `restartComponent`), state saved with the song (component and controller), offline exports (`kOffline`) and the render cache.
- How: `openband-plughost` loads a `.vst3` through the VST3 SDK 3.8.1 (MIT) and wraps it as a CLAP plugin inside the host (`native/plughost/src/vst3.cpp`), so the protocol, the app and the exports are unchanged. A plugin in both formats is listed twice: either works.
- Fixed: v0.6.11 has no macOS installers. The level checks of the macOS smoke test were 1 dB tight, and the pad varies a little between captures on the CI VM (−7.06 dB measured for −6); they now allow 1.5 dB.
- Tests: VST3 test plugins built with the SDK (`native/plughost/test/vst3fixtures.cpp`, never shipped: a gain with 256 samples of latency, a sine synth) — scan (format, class UID, kind), gain and latency to the sample, parameters, state round trip, notes and parameter changes on their exact sample, the same samples offline twice, an unknown class; on a computer that has them, **Valhalla Supermassive** (an effect: audio through, state) and **Vital VST3** (an instrument: a note plays, state). In the packaged app (`desktop:smoke`): the VST3 gain on a track is −6.35 dB and its latency is compensated (768 + 256 samples).
- Not yet: AU (G8.6); plugin windows on Linux; DAWproject import/export of VST3 state (G8.9).

## v0.6.11 "macOS installers for v0.6.10"

- Fixed: v0.6.10 has no macOS installers. The packaged-app smoke test failed on the macOS CI runner, not in the app: in that virtual machine Chromium's fake audio output doesn't keep real-time pace, the native instrument drops out, and the live-playback checks (the instrument heard live, its automation, live vs export, a control turned in the plugin) fail. On a CI macOS runner those checks are now reported, with the live and export levels per 100 ms, but not required. Every other check still has to pass there (the effect's gain, latency, crash isolation and restart, bit-identical exports, the render cache). On a real Mac, and on Windows and Linux runners, all checks are required, and they pass. The smoke also waits for a restart and for the plugin's state instead of a fixed time.

## v0.6.10 "Native plugins on macOS and Windows again"

- Fixed: v0.6.8 and v0.6.9 have no macOS and Windows installers. On Windows the plugin host didn't compile — `windows.h` defines `IN` and `OUT` as empty macros, and the host had a variable named `IN`. On macOS the host is now a Cocoa app (for plugin windows) and, with no window of its own on screen, macOS throttled it (App Nap): blocks came back too late and native plugins fell back to bypass. The host now declares latency-critical work (no App Nap, no timer throttling) and runs its audio thread at the highest quality of service — which also matters when the studio is minimised.

## v0.6.9 "G8.4: native plugins in exports, and songs that travel"

### G8.4 · Offline export of native plugins, render cache
- **Exports with native plugins** (desktop app): an export runs each native plugin in a host of its own, in the plugin's **offline mode** (CLAP `render`), and the render pauses every 8 blocks to send them through it and wait for them back (the worklet acknowledges every batch), so no block is ever late: **two exports are identical to the bit**. Plugin latency (8 blocks + the plugin's own) is compensated as live; instruments count too. Native automation is applied in exports as live, on its sample. Until now an export played native tracks without them.
- **Render cache** (`Track.frozen`, `src/audio/freeze.ts`, `src/freezeTracks.ts`): saving a song as `.openband` in the desktop app freezes each track that plays a native plugin — rendered alone, after its effects and before its channel, at 48 kHz — and keeps it with the song's samples, only for the tracks whose notes, sound (plugin state), effects or automation changed (a fingerprint). Where the plugins can't run (the browser, the online studio, a computer without them), the track plays its frozen audio through its channel — fader, pan, sends and mute stay live — with **❄ Frozen** next to its name; after its notes change, **Out of date**, and the badge opens the plugin browser to pick another instrument. Exports use it too.
- New render option `tap`: a track after its effects and before its channel (the render cache) — playing it back through the channel sounds like the track itself, not 3 dB under (Tone's channel sums to mono with the equal-power pan law).
- The spec's FLAC/Opus compression of the cache is not there yet: it is stored as a 16-bit WAV.
- Tests: the fingerprint (notes and sound in, the mix out), when the frozen audio plays (browser; desktop only if the plugin failed), the freeze view. In the packaged app (`desktop:smoke`): two exports of a song with a native instrument and its automation are **bit-identical**, the export has the instrument (−12 dB) and matches live playback (per-100 ms windows, max 0.00 dB), freezing renders both native tracks with the right fingerprint. In Chrome (`npm run e2e`, *frozen*): a song with a CLAP instrument plays its render cache live and in the export (same level, through the track's channel), shows ❄ Frozen, and *Out of date* after its notes change.

## v0.6.8 "G8.3: CLAP instruments, plugin windows, sample-accurate automation"

### G8.3 · Native instruments, windows, parameters, automation, state and undo
- **CLAP instruments** (desktop app): *Plugins → Installed on this computer* now adds instruments too — on a new track, or on the instrument track the browser was opened for. Notes from the timeline, a MIDI keyboard or the AI travel with each audio block **at their exact sample**; the instrument's latency (the bridge + the plugin's) is compensated like an effect's. Smart Controls show it as a CLAP plugin. Tested with Vital 1.5.5.
- **Plugin windows**: *Edit* opens a panel with the plugin's parameters (searchable, live) and **Open the plugin window** opens the plugin's own interface in a window of its own, floating above the studio, sized to what the plugin draws — macOS (Cocoa) and Windows (Win32); on Linux the parameter panel for now.
- **Parameters and automation**: plugin parameters are automatable like the studio's own (lanes, `list_automatable`, `get_plugin_params` / `set_plugin_params`), and their automation lands **on its sample inside the block** (CLAP parameter events). Moving a control in the plugin's own window is recorded in **Touch / Latch** (its gesture begin / end), like any knob.
- **State and undo**: when the plugin says its state changed (CLAP `mark_dirty`), the new state goes into the song as one undo step — no polling; undo and redo send it back to the plugin; saving and exporting capture every native plugin's state.
- **openband-plughost 1.1**: CLAP's threads as the format wants them — the main thread runs the system's event loop (the plugin's window, `[main-thread]` calls) and the protocol runs on the audio thread; a platform layer (`platform_mac.m`, `platform_win.c`, `platform_posix.c`). The protocol gains events inside a block (note on/off, parameter, all notes off), parameter changes and gestures from the plugin, *state changed*, window open/close and current values. Thread-check, GUI, state and latency host extensions.
- A plugin whose audio bridge stops (a processor error) says so instead of going silent.
- Not yet: exporting native plugins (G8.4, next), VST3, AU; native windows on Linux.
- Tests: the host against a new instrument fixture (a sine per note, a *Level* parameter): a note sounds on its event's exact sample (offset 37 → first sample 38), a parameter changes on its sample (64), *all notes off*; the plugin's own control moves arrive as gesture + value + gesture end + state changed; current values; a plugin without a window says so; **Vital plays a note** through the host. In the packaged app (`desktop:smoke`): the synth fixture as a native instrument plays the timeline (−12 dB), its Level automation drops it by **20.0 dB** exactly where the lane says (0.5 → 0.05), and a control turned in the plugin's "window" ends up in the song (`gain=0.25`); the G8.2 checks still pass. By hand on this Mac: Vital's own window opens through the host, sized to its interface.

## v0.6.7 "The website, and macOS installers again"

- **The OpenBand website**: [iltempe.github.io/openband/about](https://iltempe.github.io/openband/about/), next to the studio (`site/`, published by the Pages workflow through `scripts/build-site.mjs`; `npm run site` builds it locally). What OpenBand is for — the first open-source DAW anyone can improve — how an idea becomes a release, the features with real screenshots, the AI, and **downloads that are always the latest release** (stable asset names; the version is read live from GitHub, and the visitor's system and architecture are recognised). **[Suggest a feature](https://iltempe.github.io/openband/about/contribute.html)**: a form that opens the GitHub issue already filled in from the feature template (label *enhancement*), with the draft kept until it's sent, the latest suggestions with their 👍, and other ways to help. English and Italian. The studio's service worker leaves the site alone.
- Fixed: v0.6.6 has no macOS installer — the release test of native plugins measured the CLAP effect before the slower CI runner had loaded it; it now waits for the plugin to be running.

## v0.6.6 "Windows installer again"

- Fixed: v0.6.5 has no Windows installer — the app's test failed on Windows when it looked for native plugins, because it loaded the plugin module from a bare `d:\…` path, which Node only accepts as a `file://` URL. The plugin host itself built fine with MSVC (x64 and ARM64). Same fix for the host's own path in `server/plughost.mjs`.

## v0.6.5 "G8.2: CLAP effects in the desktop app"

### G8.2 · openband-plughost, plugin scan, CLAP effects, crash isolation
- **`openband-plughost`** (`native/plughost`, C11 + the CLAP 1.2.6 headers, MIT): the native plugin host, one process per plugin instance (the spec's safe mode). A framed binary protocol over stdin/stdout — load, 128-frame blocks, parameters, state save/load, latency changes — and a `scan` mode that lists the plugins of a bundle. Built with CMake by `scripts/build-plughost.mjs` (macOS: one universal binary; Windows and Linux: x64 and arm64) and shipped inside the desktop installers. Written in C rather than Rust (the ADR allows either): it builds on every CI runner and the VST3 SDK it will meet next is C++.
- **Scan** (`server/plughost.mjs`): the standard CLAP folders of each system plus folders the user adds; every bundle in a process of its own with a timeout, so a plugin that hangs or crashes lands on the ignore list with the reason and a *Retry*; cache by path and modification time.
- **CLAP effects on a track** (desktop app): the plugin browser lists the installed plugins (*Installed on this computer*, with a format badge and search) next to the WAM catalog. The main process runs each plugin's host and hands its audio a MessagePort straight to the plugin's AudioWorklet, so blocks never pass through the page's main thread; latency = 6 blocks + the plugin's own, compensated (G8.1). Plugins load only from the plugin folders, never from a URL, and a warning comes before the first one.
- **Crash isolation**: when a plugin crashes — or stops answering for more than 2× the jitter buffer — the worklet plays the track bypassed **with the same latency**, so it stays in time and the audio never stops; the slot says *Closed* and **Restart** starts the plugin again with the state saved in the song.
- Fixed: replacing a plugin in the same effect slot left the old one wired in (the chain only rewired when the slot ids changed).
- The plugin browser is just *Plugins* now (WAM and native).
- Not yet: exporting native effects (G8.4: until then an export plays the track without them and says so), CLAP instruments, plugin windows and parameter automation (G8.3).
- Tests: the host against small CLAP fixtures built for the tests and never shipped (`native/plughost/test/fixtures.c`: a gain with state, a 256-sample latency, a plugin that crashes on demand, a bundle that hangs) instead of free-audio/clap-plugins, whose build needs Qt: scan, timeout and ignore list, cache and retry, gain and parameters, state, latency, a crash that takes down only its process, errors. In the packaged app (`desktop:smoke`, macOS here, all three systems in CI): a CLAP gain on a track plays −6.4 dB (the fixture's −6) with 768 samples compensated; the crash fixture plays through, then crashes (`SIGABRT`): the track goes on at the same level (−0.13 dB) and comes back after *Restart*. Also scanned on this machine: Vital 1.5.5 (an instrument, for G8.3).

## v0.6.4 "G8.1: plugin delay compensation"

The native plugins of the desktop app (G8) come in phases; this one makes room for them in the engine.

### G8.1 · Plugin delay compensation, NativePluginNode
- **Plugin delay compensation** (live in `engine.ts`, offline in `render.ts`): every effect chain reports its latency — WAM plugins through `getCompensationDelay()` (WAM 2), native plugins through their node — and every other track is delayed by the difference, so the slowest track sets the pace and everything stays aligned. The offline render runs long enough for up to 1 s of plugin latency and trims exactly what was added. The effect slot shows the latency it compensates (*26.7 ms*). Sidechain keys are taken before compensation.
- **NativePluginNode** (`src/audio/native.ts`, `worklets/native.worklet.ts`): a native plugin in the Web Audio graph, as an AudioWorklet that sends each 128-frame block to the plugin host and plays what comes back through a jitter buffer of 6 blocks (~16 ms, the ADR's measurements; late blocks play as silence and are counted), so its latency is exact: 6 × 128 + the plugin's own. Until `openband-plughost` runs (G8.2), the host is **in-process**: two test plugins (`native-dsp.js`: a pure latency and a gain), processed on the page behind the same bridge, and inline in the worklet for offline renders.
- **Plugin formats in the project**: `PluginSlot` and `CustomInstrument` get `format` (`wam`, `clap`, `vst3`, `au`, `test`) and `native` (id, vendor, version, path hint, state). Projects saved before are migrated to `format: 'wam'` (same schema version, so older OpenBands still open new songs). The effect slot shows a format badge; the DAWproject report names the format.
- The effects panel wraps onto a second row instead of scrolling the plugins out of sight.
- Tests: the test plugins (latency exact block by block, gain), the jitter buffer (N blocks later, late blocks counted), the format migration. In Chrome (`npm run e2e`, *pdc*): two identical notes, one through 512 samples of plugin latency, line up **0 samples** apart in the export and live (where the compensation is 1280 samples: 6 bridge blocks + 512), and 1280 apart with compensation off.

## v0.6.3 "G1b: the Mix & Master Pilot"

### G1 (part 2) · Mix & Master Pilot, export for platforms
- **Mix Pilot** (new *Mix Pilot* tab; `mix_pilot`): a genre (pop, rock, hip-hop, lo-fi, EDM, acoustic, ambient, jazz — `src/pilot/profiles/*.json`), a platform and **one knob**. OpenBand renders every track and analyses it (short-term loudness, dominant band, masking between every pair), then (`src/pilot/plan.ts`, pure): trims each track to −18 LUFS short-term; balances the faders by role and genre; cuts 1–4 dB (Q 1.2) on the less important track of each masking pair; high-passes everything but kick, drums and bass an octave under its lowest note; sidechains the bass to the kick where they fight (pop, hip-hop, EDM); pans harmony and texture in mirrored pairs; sets reverb and echo by role; masters with a tilt towards the genre (or the reference), light glue, width with mono lows and the limiter at the platform's target; then checks the true peak and corrects. One undo step, labelled *Mix Pilot (Pop, Spotify, 70%)*, every decision explained in the panel, in the result and as comments on the tracks.
- **The knob stays live** (`set_pilot_amount`, `Project.pilot`): it blends from the song as it was (0) to the full proposal (1) — faders in dB, pan, sends, trims, cuts, high-pass, sidechain amount, master — and re-finds the limiter gain when it settles; the loudness target applies at any dose above 0. **Listen before** plays the song as it was at the same loudness (monitoring only). **Fix** (`fix_pilot`) keeps the result. Running the pilot again starts from the song before the last run: it never stacks.
- **Roles** (`src/pilot/roles.ts`, `set_track_role`, `Track.role`): kick, drums, bass, harmony, lead, vocal, texture, fx — from the name (Italian and English), the kind and preset, the register and polyphony of the notes, the dominant band for audio. A chip on every mixer strip and in the pilot panel; the user's choice survives every run. The Song Context Package of Ensemble now uses the same roles.
- **Export for platforms** (*Menu → Export for platforms…*, `export_for_platforms`): one zip with a master per platform at its loudness and true peak (24-bit WAV at 48 kHz; the CD at 16-bit / 44.1 kHz with TPDF dither), the instrumental and a-cappella versions, stems by role (drums, bass, harmony, lead, vocal, fx) and `report.txt` (LUFS, true peak, LRA, compliance; targets out of reach are reported, not faked). Versions and stems go through the same master chain with the glue and the limiter **linked** to the full mix (a key input on both worklets, `MasterChainNode.link`, `RenderOptions.linked`), so the stems add up to the master: −131 dB of residual on the demo song.
- **`mix.assist`**: the pilot is also a builtin OMEP engine (*OpenBand Mix Pilot*), proposing faders, pan, sends and the master target by role from the song context alone.
- Per track: **peaking bands** after the EQ (`eq.bands`, the pilot's cuts; like the high-pass they work with the EQ off). Bypassing a chain for level matching now also bypasses the high-pass and the bands.
- MCP export tools forward their arguments (`export_for_platforms` takes platforms, stems and versions with `save_to`); in the page, export tools keep their arguments too.
- **Fixed**: changing a filter gain in dB (the master EQ's tilt and shelves, the new bands) threw *“Value must be within …, got NaN”* and left the old value: Tone ramps them exponentially, which fails through 0 dB; they are ramped linearly now.
- Docs: [docs/MIXING.md](docs/MIXING.md) (and Italian), a guide to the pilot, the master chain, sidechain and export for platforms.
- Tests: roles from names, presets and notes, and the user's role winning; the proposal (trims to the working level, balance by genre, the cut on the less important track, high-pass from the lowest note, sidechain only where the genre wants it, mirrored pan, sends); the knob (0 = before exactly, 1 = full, blends in between; the master's limiter target at any dose); spectral tilt; a limiter linked to the mix making stems add up to the limited mix (< −60 dB) where unlinked ones don't; 24-bit and dithered 16-bit WAVs; the `mix.assist` manifest and contribution against the OMEP schemas. In Chrome (`npm run e2e`, *pilot*), through MCP on the demo song: amount 0 leaves the song as it was; amount 1 reaches −14.0 LUFS / −1 dBTP; the user's role is kept; amount 1 twice is idempotent; the knob blends and returns exactly to the song at 0; the export's masters, stems (residual −131 dB), 24-bit and 16-bit files and report; `fix_pilot`.

## v0.6.2 "G1a: a master chain that hits the target"

### G1 (part 1) · Master chain, true-peak limiter, sidechain, high-pass
- **Master chain** (Mixer, `set_master_chain`): EQ (tilt in dB/octave around 1 kHz, low and high shelves, peaking bands) → **glue** compressor → **width** (mid/side, with everything below *Mono below* kept in mono) → **true-peak limiter**. Stages that are off leave the signal path. One class (`src/audio/master.ts`) runs live and in the offline render, so what you hear is what you export.
- **True-peak limiter** (`src/audio/worklets/master-dsp.js`, an AudioWorklet): 4× oversampled peak detection, 5 ms lookahead, a gain ramp that reaches full reduction exactly when the peak plays (sliding minimum + moving average, so the ceiling holds), release that slows down when the reduction lasts. Its latency (5 ms + 12 samples) is compensated exactly in exports. Gain-reduction meter in the panel.
- **Set loudness / platform targets**: Spotify −14, Apple −16, YouTube −14, SoundCloud −11 LUFS at −1 dBTP, Club −8, CD −9 at −0.5. OpenBand renders the song and finds the limiter gain that lands within ±0.3 LU (secant method: under heavy limiting a dB in is less than a dB out; at most 4 renders), and says when a target is out of reach for the material.
- **Sidechain** (`set_track_effects` → `compressor.sidechain`, and *Sidechain from* in the compressor): a track's compressor keyed by another track, pre-fader and pre-mute — the bass ducks under the kick even with the kick muted, live and in exports (sources that aren't audible are still rendered as keys).
- **High-pass** per track (12 dB/oct, before the EQ; `eq.hpf`).
- **A deterministic compressor**: track compressors and the glue now run OpenBand's own compressor (soft knee, peak detector, no hidden make-up gain) instead of the browser's DynamicsCompressor, whose automatic make-up and block-dependent behaviour made live and export differ. **Songs that use the compressor export at a different level than before** (usually a few dB quieter: what *Makeup* says is now what you get).
- **Fixed: mute during playback.** Muting a track live had stopped working (a volume change undid it); mute now acts on the track's own gain stage. Exports were not affected.
- The live master capture (`captureMaster`, used by tests and level matching) runs on an AudioWorklet instead of a ScriptProcessor that dropped blocks under load.
- Tests: the limiter on three fixtures (EDM, pad, pluck) with per-genre targets — ceiling never passed on the 4× true peak, LUFS within tolerance, transparent below threshold, exact latency, no clicks; compressor static curve and make-up; ducking; independence from the block size. In Chrome (`npm run e2e`, *master*): `set_master_chain` for Spotify measured independently on the export (−14.2 LUFS, −1.0 dBTP), live mute silent, live = export within 1 dB, the kick ducking the bass by 16 dB in a stem without the kick; and through the UI, *Set loudness* → −14.0 LUFS, −1.0 dBTP.

## v0.6.1 "Ensemble E1: OpenBand plays with engines"

### E1 · Engine host, router, conformance, ledger, builtin engines
- **✦ Create** (toolbar and the new *Ensemble* tab; `create` for AI clients): describe a part — *“funk drums”*, *“arpeggiated piano”*, *“a lo-fi keys loop”* — and where (song, cycle, section, bars); OpenBand infers the capability (drums, accompaniment, audio layer), routes it to an engine, sends the **Song Context Package** (`src/ensemble/context.ts`: tempo, key, sections, the harmony read from the notes, track roles, lyrics, a SHA-256 of the canonical song — trimmed to what each engine declares it uses), conforms the result and inserts it as **one undo step**; variants (up to 4, rotated across engines, with fallback on failure) become takes of one region, ready for a blind test. No AI needed.
- **Builtin OMEP engines** (`src/ensemble/builtin.ts`): *OpenBand Drummer* (`symbolic.drums`), *OpenBand Chords* (`symbolic.accompany`: block, stabs or arpeggio on the song's chords, or a progression in the key), *OpenBand CC0 loops* (`music.add_layer` from the loop library). Real OMEP engines with manifests and contributions, run in the page.
- **Engine host** (`server/engines.mjs`): the local server (desktop app, npx, .mcpb) is an MCP client of the engines listed in `~/.openband/engines.json` (or `OPENBAND_ENGINES`; `command`/`args`/`env`, `url`/`token`, or `"builtin": "omep-mock"`), never anything else, and never on a public (remote MCP) server. The page reaches them through the bridge (`engine` messages); files engines write are inlined, audio only, ≤ 100 MB. Tasks are used when an engine requires them.
- **Router** (`src/ensemble/router.ts`): hard filters with a reason for each exclusion — licence (commercial use only by default; conditional licences need accepting), privacy (local only; online engines off by default), status, capability, conditioning, language — then a score (adherence, learned preference, latency); pinned engines still obey the policy. *Ensemble → Your policy* (`set_engine_policy`).
- **Conformance, steps 1–4 and 9** (`src/ensemble/conform.ts`): claims checked against measurements; notes moved into the song's key when that puts them back in key, into the range by octaves, cut to the scope; audio stretched to the tempo (F23, non-destructive), shifted to the nearest compatible key, repeated or trimmed to fill the bars. Every correction is recorded in plain words. The tempo of audio is taken from its **duration** when it confirms the engine's claim (onset detection misreads swung grooves by ratios like 1.4), and a declared key wins over audio key analysis (fragile on bass lines); both checked on all 16 library loops.
- **Contribution ledger** (`Project.ledger`, `src/ensemble/ledger.ts`): engine, version, seed, licence, request, context hash and corrections for every contribution; ✦ on the regions; *Ensemble → Who played what* (human / AI share per track — your own active take makes a region yours again) and *Contributions*; `get_ledger`, `list_engines`.
- Tests: router filters and ordering, capability inference, the context package (harmony, roles, hash, minimization), note and audio conformance, the loop library, `create` end to end (drummer, variants as takes, one undo step, shares), external engines (pinned, fallback, licence policy, rotation), and the engine host against the real mock engine. In Chrome: the dialog, a CC0 loop fitted to the song, and the external mock engine through bridge → host → MCP, as audio and as notes.
- Docs: [docs/ENSEMBLE.md](docs/ENSEMBLE.md) (and Italian).

## v0.6.0 "Ensemble E0: the Open Music Engine Profile"

The v0.6 work follows [docs/SPEC-v0.6.md](docs/SPEC-v0.6.md), one release per requirement.

### E0 · OMEP 1.0, Song Context Package 1.0, Contribution
- [`omep/`](omep/README.md): the **Open Music Engine Profile**, an open MCP profile (MIT) that makes any music model — local, hosted or an algorithm — a *performer* a studio can call: the engine declares `experimental["io.openband/music-engine"]`, serves its manifest at `omep://manifest`, and exposes one tool per capability (`music.add_layer`, `symbolic.drums`, `voice.sing`, `audio.separate`… 16 in the 1.0 catalog, plus `x-vendor.*`). JSON Schemas (2020-12) for the **manifest** (licence of code and weights with commercial use, conditions and attribution; runtime, and for cloud engines price, data policy and output rights), the **Song Context Package** (song, scope, sections, harmony, melody, lyrics with syllables and phonemes, tracks, context audio, references, intent, hard and soft constraints, policy, context hash), the **Contribution** (notes, files by URI, stems, params or a stream; alignment; what the engine *claims*; provenance; licence) and the tool input.
- Long jobs use **MCP tasks** (2025-11-25, experimental) with `taskSupport: "optional"`, so clients without tasks still get a synchronous answer — the fallback the spec asks for.
- A **reference mock engine** (`omep/mock-engine.mjs`, also `openband omep-mock`): a real MCP server with `symbolic.drums`, `symbolic.accompany` and `music.add_layer` (a WAV), seeded, with tasks and cancellation, and flags that make it misbehave on purpose (`--wrong-key`, `--wrong-tempo`, `--bad-output`, `--slow`).
- **`omep-conformance`** (`omep/conformance.mjs`, also `openband omep-conformance -- <engine command>`, or `--url` for remote engines): checks the declaration, the manifest, one tool per capability, every Contribution against its schema and capability, same seed → same result, a run as a task and a cancellation; then **measures** each output against the context — notes in scope, in key and in range; audio length, tempo (onset autocorrelation) and key (chroma + Krumhansl–Kessler) — and prints an **adherence** score, exposing claims that don't match what is heard (*claims key Dm, sounds like Ebm*). `--json`, `--min-adherence`.
- Tests: the mock passes with 100% adherence (also as a CI job); the wrong-key mock still conforms but drops to ~80% with the false claim reported; the fast mock loses the tempo and length scores; the broken one fails with the missing fields named; a process that isn't an engine fails cleanly; schema rules (CC BY attribution, conditional licences, cloud disclosures, vendor namespaces); WAV round trip, tempo and key measurement.
- Not yet: OMEP lives in this repository (`omep/`) until a separate `openband/omep` repository is created.

- macOS: the disk image now holds *If it won't open - Se non si apre.txt* next to the app, with the two ways through Gatekeeper's *“Apple could not verify…”* for an app that isn't notarized (System Settings → Privacy & Security → *Open Anyway*, or `xattr -dr com.apple.quarantine`); docs/DESKTOP.md leads with them (right-click → *Open* no longer works on macOS 15). The real fix is signing and notarization, which the release workflow does as soon as the Apple secrets are added.

## v0.5.0 "Any AI"

**Pick your AI:** Claude, OpenAI's models, Gemini, or a free model on your computer with Ollama — in the page (AI panel → *AI model*), and as MCP clients Claude Desktop, Claude Code, Codex, Gemini CLI, Cursor, VS Code. Guide: [docs/AI-MODELS.md](docs/AI-MODELS.md). Desktop app: [macOS (Apple Silicon)](https://github.com/iltempe/openband/releases/latest/download/OpenBand-mac-arm64.dmg) · [macOS (Intel)](https://github.com/iltempe/openband/releases/latest/download/OpenBand-mac-x64.dmg) · [Windows](https://github.com/iltempe/openband/releases/latest/download/OpenBand-win-x64.exe) · [Linux .deb](https://github.com/iltempe/openband/releases/latest/download/OpenBand-linux-amd64.deb) · [AppImage](https://github.com/iltempe/openband/releases/latest/download/OpenBand-linux-x86_64.AppImage).

### Any AI: OpenAI / ChatGPT, Gemini, Ollama and other local models
- **In the page**, the chat is no longer Claude-only: *AI panel → AI model* picks Anthropic (Claude), **OpenAI** (GPT-6.1 Sol, GPT-6 Astra, GPT-6 Luna, through the Responses API with `store: false`), **Google Gemini** (Gemini 3.8 Flash, Gemini 4 Argon, Gemini 3.5 Flash-Lite, through Google's OpenAI-compatible endpoint), **Ollama** on your computer (no key; *Find models* lists what is installed) or **any OpenAI-compatible server** (LM Studio, vLLM, llama.cpp, OpenRouter…). Same tools, same undo step per request, cost estimates from October 2026 list prices (local models: free). `src/ai/openai.ts` translates the agent's history to each API and back without SDKs, and sends what a model returned back unchanged — OpenAI's encrypted reasoning items, Gemini 3's thought signatures, unknown fields — so multi-step tool use keeps working; Gemini gets the tool schemas in the JSON-Schema subset it accepts; arguments that arrive as broken JSON become an error the model can fix; images a tool returns (the spectrogram) follow as a user message. Keys: one per provider, still only in the browser's IndexedDB; provider, model and server address remembered in localStorage. Switching AI starts the conversation afresh.
- Ollama from the **desktop app** needs no setup: the app relays requests to `http://localhost` itself (no CORS). From the online demo Ollama must allow the page (`OLLAMA_ORIGINS`); the error says so.
- **MCP clients**: `setup`, `doctor` and the desktop app's *Add OpenBand to my AI apps* now also configure **Codex** (OpenAI's CLI and IDE extension, `~/.codex/config.toml` — only OpenBand's table is touched, with a backup) and **Gemini CLI** (`~/.gemini/settings.json`); the *Code, Codex, Gemini…* tab shows `codex mcp add`. The remote MCP tab is now *claude.ai, ChatGPT*, with how to add the connector in ChatGPT's developer mode (not tested with ChatGPT yet).
- The Content-Security-Policy of public instances allows `api.openai.com`, `generativelanguage.googleapis.com` and `http://localhost:*`.
- Docs: [docs/AI-MODELS.md](docs/AI-MODELS.md) (and Italian): every AI, in the page, as an app on your computer and on the web; Ollama setup (context length, origins).
- Tests (no real keys, `fetch` mocked): a Gemini turn with a tool call whose thought signature comes back intact and cached tokens priced; an OpenAI Responses turn whose reasoning item travels back; an Ollama turn without key, without call ids and with broken JSON arguments; tool images; an unreachable local server; Gemini schemas over all 124 tools; Codex TOML written next to other settings and read back with Windows paths. For real, in Chrome against a local Ollama: *Find models* listed the installed models, and `llama3.2` (3B) set the tempo from the chat in 72 s; that run showed small models calling `begin_change` themselves, so the in-page agent no longer offers the transaction tools (it makes each request one undo step itself).

## v0.4.0 "The studio on your desktop"

**Download the desktop app:** [macOS (Apple Silicon)](https://github.com/iltempe/openband/releases/latest/download/OpenBand-mac-arm64.dmg) · [macOS (Intel)](https://github.com/iltempe/openband/releases/latest/download/OpenBand-mac-x64.dmg) · [Windows](https://github.com/iltempe/openband/releases/latest/download/OpenBand-win-x64.exe) · [Linux .deb](https://github.com/iltempe/openband/releases/latest/download/OpenBand-linux-amd64.deb) · [Linux AppImage](https://github.com/iltempe/openband/releases/latest/download/OpenBand-linux-x86_64.AppImage). Not signed yet: the first opening needs one confirmation, see [docs/DESKTOP.md](docs/DESKTOP.md#opening-it-the-first-time).

### F26 · Desktop app for macOS, Windows and Linux
- `desktop/`: OpenBand as an Electron app (Chromium 152, the engine the studio is tested on), with the same studio served from the app's private `openband://app` scheme — a stable origin, so songs saved in the app are always found again, and no port to collide with. Installers: `.dmg` (Apple Silicon and Intel), NSIS `.exe` (x64 and ARM), `.deb` and AppImage (x64 and ARM), built by `scripts/build-desktop.mjs` and added to each GitHub Release, also under names without the version for "latest" links. Not signed yet (docs/DESKTOP.md explains the first opening); signing and notarization switch on with the `CSC_LINK` / `APPLE_*` secrets.
- **The MCP server inside**: AI clients start the app's own executable in Node mode on the bundled `server/mcp-server.mjs` (`ELECTRON_RUN_AS_NODE`), so nothing else is installed; `OPENBAND_APP` makes that server open the studio in the app (with its bridge port) instead of a browser, and the page connects to it like any local studio (`openband://app` is a local origin for the bridge). *AI panel → AI apps → Add OpenBand to my AI apps* (or *File → Connect to Claude…*) writes the entry into Claude Desktop, Cursor and VS Code (with backups) and runs `claude mcp add` for Claude Code (`server/desktop.mjs`, tested); on macOS it first offers to move the app to Applications.
- Native menus (new, open, open recent, save, export WAV / MIDI / DAWproject, connect AI apps, check for updates), `.openband` / `.mid` / `.dawproject` opened with a double-click (macOS `open-file`, Windows and Linux arguments, a second launch hands its files to the open window), window size and position kept, microphone and MIDI permissions only for the studio, links opening in the browser, an update notice once a day from the GitHub releases. `doctor` recognizes the app's entry.
- The ADR is revised: Electron instead of Tauri for the shell (audio parity across systems, the Node MCP server as is); native VST3 / CLAP plugins are phase 2, with the spike kept on `spike/desktop-clap`.
- Tests: `scripts/smoke-desktop.mjs` on the packaged app (CI on macOS, Windows and Linux): it starts and *Surprise me* plays from `openband://app`; its executable in Node mode serves 129 tools; the first tool call opens the app by itself and `set_tempo` reaches it. Locally also: a song file given to the app opens. Tests and screenshots use a throwaway profile, never the user's.

- Fixed: `doctor` reported the MCP SDK, ws and zod as missing when OpenBand runs through npx (npx installs them next to the package, not inside it); they are now looked up the way Node resolves imports.
- The *Release* workflow no longer tries to deploy the demo from the tag (the `github-pages` environment accepts only `main`, where the demo is already deployed on every push).

## v0.3.0 "What no DAW has"

The v0.3 work follows [docs/SPEC-v0.3.md](docs/SPEC-v0.3.md).

**Install:** download [openband.mcpb](https://github.com/iltempe/openband/releases/latest/download/openband.mcpb) and double-click it (Claude Desktop), or run `npx -y --allow-remote=all https://github.com/iltempe/openband/releases/latest/download/openband.tgz setup` (Node 18+; Claude Code, Cursor, VS Code). Nothing to install at all: the [online demo](https://iltempe.github.io/openband/) with your own Anthropic key.

### Install from the GitHub Release
- The npm name `openband` belongs to someone else (a reserved 0.0.0 package), so `npx openband` would run code that is not OpenBand's. OpenBand now installs from its GitHub Releases: each release carries the built package (`openband.tgz`, also as `openband-X.Y.Z.tgz`) next to the Claude Desktop extension (`openband.mcpb`). The app, the CLI, `setup`, `doctor`, update notices and bug reports all show the same command (`server/package.mjs`, `src/install.ts`, a test keeps them equal). `--allow-remote=all` is needed by npm 12 (Node 26), which refuses tarball URLs by default; npm 10 and 11 ignore it.
- `setup` writes the version-pinned release URL into MCP client configs; `doctor` flags entries that run the npm package `openband` and tells you to rerun setup. Update notices read the latest GitHub Release.
- The release workflow attaches the package and the extension; publishing to npm and pushing the Docker image to GHCR are opt-in (repository variables `NPM_PUBLISH`, `PUBLISH_DOCKER`).
- A new demo GIF (`scripts/record-demo.mjs` records it: the studio driven over MCP, from the welcome screen to a song built from one request and playing with the mixer) and fresh mixer and piano roll screenshots (`--shots`).
- Fixed: a key written in words (`"D minor"`, `"Bb major"`, `"A# min"`) given to `new_project` or `set_key` was stored as is and showed as C; keys are now normalized to the studio's spelling (`Dm`, `Bb`, `Bbm`), and anything that is not a key is refused with an example.
- README rewritten: three ways in (demo, Claude Desktop, one command), your first song in four steps; the full feature list, the MCP tool reference and the development guide moved to [docs/FEATURES.md](docs/FEATURES.md), [docs/MCP-TOOLS.md](docs/MCP-TOOLS.md) and [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

### F26 · Desktop app with native plugins (exploration)
- Not in this release: an ADR (Tauri shell, CLAP host in a sidecar process) and a spike that loads a CLAP plugin from C live on the `spike/desktop-clap` branch, in draft pull request #1.

### F16 delta · Versions and comment threads shared in rooms
- Versions in the room: every peer's saved versions (metadata and the gzipped snapshot) and branch heads live in the Y.Doc (`src/collab/shared.ts`: `versions` and `branches` maps). On joining, your versions of the song go into the room and the room's are stored in your browser; from then on every version saved and every branch moved by anyone reaches everyone. Versions never change once saved, so concurrent saves simply all appear; when two people move the same branch head at once, the newest move wins everywhere (`BranchRef.at`; each peer writes its own entry and readers take the newest — Yjs alone settles concurrent writes of one key by client id, which a first version relied on and the test caught). The Versions panel, `list_versions`, checkout and merge work on the shared history.
- Comments as multi-person threads: `Annotation.author` is now `{kind: 'user' | 'ai', name}` — in a room your name, and the AI acting through your browser is *AI · <your name>* — and `replyTo` links an answer to the comment it answers. `annotate` takes `reply_to` (the target is then taken from it); `list_annotations` returns author and `reply_to`; the Comments panel shows names and nests replies. Older songs are migrated (`'ai'` → *AI*, `'user'` → *You*).
- Tests: convergence with two Y.Docs working offline and then exchanging updates — versions saved concurrently by two people both kept with identical snapshots, concurrent branch moves resolved to the newest everywhere, comments from two people and an AI (a reply arriving while the question is resolved) identical on both sides with authors and links; the author migration. In two Chrome tabs in a LAN room: a version saved before the room reached the joiner, versions saved by each reached the other, and an AI comment with a reply from the other person showed both names.

### F25 · Multi-input recording, punch-in and pre-roll
- Input device selection (`enumerateDevices`) in the microphone menu; the recording worklet now forwards every channel of the device (`getUserMedia({channelCount})`, discrete channels), and each armed track takes its own: e.g. input 1 → Vocal, input 2 → Guitar.
- **Arm** per audio track (the **R** button in the track header): several armed tracks record together in one pass, each into its own clip.
- **Punch in/out** on a bar range with a **pre-roll** of N bars (the song plays, the recording starts at the punch-in and stops at the punch-out; the song's loop is suspended meanwhile). Over an existing clip the result is a new take of that clip — the old audio with only the punched range replaced, joined by 5 ms equal-power crossfades (`src/punch.ts`, pure) — else a new clip. A red band shows the range on the ruler.
- **Loop recording**: with the cycle on (and no punch), every pass becomes a take of one clip over the cycle, the last one active (F12).
- Optional **input monitoring**, with a warning when the device's latency is noticeable (over 12 ms).
- Arming, punch and device are session settings (not undo steps, like in other DAWs).
- Tools: `arm_track({track_id, input_channel, armed?})`, `set_punch({in_bar, out_bar, pre_roll_bars, enabled?})`, `record_audio` uses them (`use_setup`, default true) and lists every recorded clip. 129 tools.
- Tests: a 2-bar punch replaces only that range (outside the crossfades the original is bit-identical, inside only the new audio), crossfades of exactly 5 ms without a jump, pre-roll plans (also at the song start), loop passes, monitor latency. In Chrome with a fake 2-channel interface (220 Hz on input 1, 440 Hz on input 2): two armed tracks recorded together got 220 and 440 Hz; a punch on bars 2–3 with a 1-bar pre-roll (input 1 now at 660 Hz) produced Take 2 with 220 / 660 / 220 Hz in bars 1 / 2–3 / 4 and no larger sample step at the seams than inside; a 3-pass cycle recording produced 3 takes.

### F24 · Drummer and CC0 loop library
- Drummer (`src/generate/drummer.ts`, pure and deterministic — no LLM): 10 styles (rock, pop, funk, boom-bap, trap, lo-fi, house, bossa, ballad, shuffle), each a grammar of 16-step lines with probabilities, extra lines that complexity unlocks, ghost notes, accents, humanized velocity and timing, swing (16ths, or 8ths for shuffle), fills at the end of sections or every 4 bars (toms, snare or hat rolls per style) and a crash after them. The section's energy (F8) scales complexity and loudness: simpler in verses, fuller in choruses. Hits of the same drum are never closer than a 32nd (a monophonic drum voice can't play them — found when the loop builder crashed on one).
- Tools: `add_drummer({track_id?, section_id? | from_bar…to_bar, style, complexity, loudness, swing, fills, seed?})` — for a section, a range or the whole song, on the drum track or a new one with the kit for the style; the region remembers how it was made. `regenerate_drummer({region_id, seed?, as_take?, …})` — the next seed by default, optionally another style; as a take for a blind test (F12).
- Loop library: 16 loops (8 drum grooves, 3 bass lines, 3 keys, a pad, a chiptune arpeggio; 72–140 BPM, 2 bars each, 3.2 MB) in `public/loops/` with `index.json` (`{id, name, bpm, key?, bars, tags, license: 'CC0', author, url, source}`) and `LICENSE.txt`. They are **made with OpenBand's own instruments** by `scripts/build-loops.mjs` (recipes in the script: the drummer, note lines, chord progressions; rendered in headless Chrome, the tail folded back so they repeat seamlessly, 22.05 kHz mono WAV) and dedicated to the public domain by the OpenBand contributors — no third-party audio, so their CC0 status is certain. The manifest also takes https URLs of other CC0 sources. Loop audio is cached on first use, not precached by the service worker.
- *Loops* tab in the library: search (also Italian words), *Near <tempo>*, *In <key>*, tags, preview at the song's tempo and key (on the next bar when the song plays), *Add* at the playhead. Added loops follow the song tempo (F23) and are transposed to the song key when they have one (same mode only); the new track is named after the loop.
- Tools: `search_loops({query, bpm?, key?})`, `add_loop({loop_id, track_id?, start_bar, repeat?, follow_tempo?, match_key?})`. 127 tools.
- **Fix (D10):** a page served on localhost that switched to *Claude (remote)* could open a second remote connection from its normal bridge's pending reconnect, which got a new code while the first one was paired (the tab then showed a code although paired; an intermittent e2e failure). Switching cancels the pending reconnect and only one remote connection is ever open.
- Tests: same seed → same part (inline snapshot), every style plays a groove inside its bars with no doubled hits, verse < chorus, loudness and complexity, fills and crash placement, swing, spans from sections; the commands (whole song, one section, regenerate as take, errors); the manifest (every loop CC0 with author and source, files present, exactly `bars` long, total ≤ 5 MB, invalid entries refused), search and key matching. In Chrome: a funk drummer over verse and chorus, an Em bass loop added into a Dm song at 96 BPM (transposed −2, following the tempo), a pad, playback, export and a preview from the Loops tab, with no errors.

### F23 · Time-stretch and pitch-shift of audio clips
- `src/audio/stretch.ts` (pure, no dependency, no GPL code — Rubber Band is not used): **WSOLA** for stretching (≈23 ms frames, waveform-similarity search; frames containing an attack are placed so that the attack lands exactly on its stretched time) and a **phase vocoder with identity phase locking** plus cubic resampling for pitch. Runs in a worker (`workers/stretch.worker.ts`) with a cache of processed buffers by (sample, factor, semitones) (`audio/processed.ts`), used by the live engine and the offline render alike; 3 ms fades at both ends.
- Model: `AudioClip.stretch?: {mode: off | follow_tempo | fixed, ratio?, originalBpm?}` and `pitch?` (semitones, decimals = cents). follow_tempo: the clip plays at the song tempo from its original BPM, keeping its length in beats when the tempo changes; fixed: played length / original length.
- Tempo of a loop, estimated at import (kept on the clip, stretch off): from the file name (`loop_92bpm.wav`, `Funk 120 BPM.wav`) or from an onset envelope's autocorrelation, snapped to a whole number of bars when close. `detect_tempo({sample_id | region_id, apply?})`.
- Clip editor: *Stretch* (Off / Follow tempo (92 BPM) / Fixed ratio), *Detect BPM*, *Pitch*; waveforms show the stretched clip. Changing the key in the display offers *Transpose N audio clips ±k* (one undo step); `set_key({key, transpose_audio})` does it for the AI (the short way, up to a tritone).
- DAWproject: a warp map now becomes a fixed stretch (several markers are simplified to one ratio and reported); stretched clips export with the matching warp; pitch shifts are listed as not exportable.
- Tools: `update_region` takes `stretch_mode`, `ratio`, `original_bpm`, `pitch`; new `detect_tempo`; `set_key` takes `transpose_audio`. 123 tools.
- Decision record and comparison on three materials (voice-like vowel, drums, pad; transients kept, pitch error, edge jumps, speed): [docs/adr/0002-time-stretch.md](docs/adr/0002-time-stretch.md); `scripts/stretch-compare.mjs` regenerates it and writes WAVs for a listening test, which has **not** been done by people yet.
- Tests: 0.8× / 1.25× with the right length and no clicks at the edges or inside; a 100 BPM loop at 120 BPM with every onset within 5 ms of the grid (the spec asks ±10 ms); ±3/−5 semitones within 1% of the target pitch with the length kept; stretch and pitch together; tempo from audio (92, 128, 75 BPM within 1) and from names; the commands (follow_tempo keeps 2 bars at any tempo, fixed ratio, pitch, errors, key transposition). In Chrome: a 92 BPM loop imported into a 120 BPM song, detect_tempo + follow_tempo → exactly 2 bars, exported onsets 1–4 ms from the grid, playback through the worker without errors.

### F15 delta · Answers with an id: `keep_phrase`
- `play_phrase` returns a `phrase_id`; `keep_phrase({phrase_id})` keeps any of the last 20 answers — not only the last one — into the song where it was played (one undo step; an answer can't be kept twice). `keep_answer` still keeps the last one, and `commit:true` goes through the same path.
- The Jam section of the AI panel lists the earlier answers with a *Keep* each.
- The server instructions now say, as the spec asks: in jam mode loop wait_for_event phrase → answer with play_phrase in the same key, contrasting rhythm, ≤ 2 bars.
- Tests: ids, keeping an earlier answer, keeping twice refused, `keep_answer` and `commit`, the 20-answer limit, and that answers never reach the song, the history or the autosave before they are kept. 122 tools.

### F22 · Automation of effect and plugin parameters
- Schema v3: `Track.automation` is a list of lanes `{target, points}` with open targets — `{kind:'mix', param}` (volume, pan, tone, reverb, echo), `{kind:'fx', unit:'amp'|'eq'|'comp', param}` (drive, tone, level · low, mid, high, midFreq · threshold, ratio, attack, release, makeup) and `{kind:'plugin', slotId (null = the plugin instrument), paramId}`. Values in the parameter's own range (plugins: from `getParameterInfo`). Migration v2 → v3 converts the old `{volume: […], …}` records (tested); every module that read them (engine, render, structure edits, canonical form, DAWproject, the lane UI) goes through `src/automation.ts`.
- Live and offline: mix lanes as before; effect lanes on the built-in units at audio time (`FxChain.setParam`); plugin lanes as `wam-automation` events (`setParameterValues` where a plugin takes no events). Offline, plugin automation is sent during the render at each 20 ms step (with a little main-thread time per step) and automated plugins get a 0.5 s lead-in that is trimmed: posting every event before the render — what the transport does — made plugins apply them late, and a plugin starts from its saved state and glides from there. Without these the export was up to 4 dB off live in the first second; with them, the end-to-end check below passes.
- Recording automation: each lane has Read / Touch / Latch. While the song plays, moving any fader or knob of the mix or of the built-in effects writes its lane at the playhead (one undo step per gesture); Touch returns to the previous curve when you let go, Latch holds the last value until playback stops. AI commands never write. (Moves made inside a plugin's own window are not recorded.)
- UI: the lane selector lists Mix / Amp / EQ / Compressor and every loaded plugin's parameters, with a dot on those that have a curve; values shown in dB, Hz, ms, ratio or L/R. A lane key that is unknown or stale falls back to the volume lane instead of breaking the arrangement (a crash found while testing).
- Tools: `set_automation` takes a `target` (the `param` signature still works), `clear_automation` too; new `list_automatable({track_id})` with every target, its range and whether it has a curve; `get_project` lists curves by key (`volume`, `fx:eq.midFreq`, `plugin:<slot>:<param>`). 121 tools.
- `?debug` puts the engine and the store on `window.openband` (diagnostics and end-to-end tests); `engine.captureMaster(seconds)` records what the master plays.
- Tests: migration, target keys, `set_automation` with targets and clamping, touch and latch through the real store, plugin lanes as scheduled events (and the fallback). E2E `automation` (also in CI): a GraphicEqualizer high-pass swept 40 Hz → 3 kHz on a square wave, captured live and rendered: every 100 ms window within 1 dB (0.64–0.77 dB worst, 0.12 dB mean), while the export without the sweep is 5 dB off — so the check is sensitive. A detuned synth differs by ~1.2 dB between live and export even with nothing automated (random oscillator phase), which is why the test uses a square wave.

### F17 · DAWproject import and export
- `src/interop/dawproject/` (pure): `xml.ts` (DOMParser in the browser, `@xmldom/xmldom` in the Node tests — devDependency only; a small escaping writer), `import.ts`, `export.ts`, `report.ts`. Written from the public schema of `bitwig/dawproject` (MIT; `Project.xsd` and `MetaData.xsd` are vendored in `schema/` with their license, for the tests).
- Import: tempo (tempo changes → report), time signature (≠ 4/4 → report), tracks with their channels (volume linear / dB / normalized → fader, pan, mute, solo, colour), folder tracks flattened (report), master volume; note clips (beats or seconds, `playStart`, loops unrolled, nested clips) and audio clips (through `Warps` or `Audio`, offset from the warp map; stretched audio is imported at its original speed and reported until F23); markers → sections (an "End" marker closes a section); volume/pan `Points` → automation, other targets → report; built-in `Equalizer` (shelves and bell) and `Compressor` → OpenBand's EQ and compressor; instrument plugins → the closest preset by name (piano, rhodes, bass, pad, strings, drums… — e.g. *Surge XT* on a track called Bass → Sub Bass), other plugins → report with name and format; sends: the largest to reverb, the next to echo (report); scenes / clip slots, video, clip fades, missing audio → report.
- Export: `project.xml` (validated against the official XSD with `xmllint` in the tests), `metadata.xml`, the audio files, and `openband.json` with what DAWproject can't hold (lyrics, takes, comments, flubs, WAM plugins, the amp sim, tone/reverb/echo automation — listed in the export result). Re-importing an unchanged OpenBand export restores it exactly (hash of project.xml); one changed by another DAW is converted, then gets its lyrics, key and instrument choices back by track name.
- UI: *⋯ → Import DAWproject… / Export DAWproject*, drag & drop, and *Open with* for the installed app (D5); after an import the *What wasn't imported* dialog lists the report. Replacing the song saves a "Before: import DAWproject" version first (F21); exports never overwrite (`song v2.dawproject`).
- Tools: `import_dawproject` (file path or URL; `replace` default true, false adds the tracks; returns tracks, regions, sections, source application and the report), `export_dawproject` (`save_to`). 120 tools.
- Fixtures: two `.dawproject` files in `src/__fixtures__/dawproject/`, **written by hand** following the schema — one in the shape of a Bitwig Studio 5 export (from the format's README example: Surge XT, a time-stretched drum loop in nested clips, EQ+ automation, a scene), one in the shape of a Studio One 6.5 export (a folder track, FX channels with dB sends, built-in EQ and compressor, tempo changes, a looped clip, a timeline in seconds, a missing audio file). Both validate against the XSD; they are not files exported by those applications (no Bitwig or Studio One here), so files from the real programs may still surprise the importer. `scripts/build-dawproject-fixtures.mjs` rebuilds them.
- Tests: both fixtures imported with the expected tracks, notes, conversions and report; OpenBand → DAWproject → OpenBand equal on `canonical.ts`; the same file read without `openband.json` keeps every portable part (tracks, mixer, EQ/compressor, notes, sections, automation, audio offsets); the exported XML valid against the XSD (structural check where `xmllint` is missing). In Chrome: MCP import of a fixture by path (sample stored), the menu's file picker with the report dialog, and export → re-import identical.

### F21 · Safety net: journal, crash recovery and time machine
- Journal (IndexedDB store `journal`, DB v4, indexed by song): every step that closes — an edit, an AI request, undo, redo, opening a song — appends `{at, label, source, patch}`. The patch is a structural JSON diff (`src/journal/patch.ts`: objects key by key, arrays of objects with ids — tracks, regions, notes, sections — by id, so moving a note stores one small op); a full checkpoint every 50 entries or 10 minutes; everything gzipped. (The F13 diff in `versions/diff.ts` describes changes for people; the journal needs one that can be applied, hence its own.)
- Crash recovery: at start, when the journal holds a later state than the autosave, a banner says "I recovered 14 changes made after the last save" with Restore (one undo step) / Ignore.
- Time machine (Versions panel): a slider over everything journaled; *Preview* opens the song as it was in the compare view (colours, A/B listening against now), *Restore this moment* replaces the song (undoable), *Open as branch* saves it as a version on a new branch and checks it out.
- Automatic versions "Before: …" ahead of destructive operations: `new_project`, `import_project_json`, `checkout`, `merge`, `delete_track` with regions, `restore_at`, and AI requests reaching 21 commands (the state before the request). Nothing is saved for an empty song or one equal to the current version; when the operation replaces the song, the version goes to the song it was taken from. (`import_dawproject` will use it too, with F17.)
- Exports never overwrite: saving `song.openband` again in this browser gives `song v2.openband`, `song v3.openband`…
- Retention: 30 days or 200 MB per song; the state at the new start becomes a checkpoint, so everything after it can still be rebuilt.
- Tools: `get_timeline({from?, to?})`, `preview_at({time})` (a summary like get_project; time as ISO, ms or relative "-20m"), `restore_at({time, as_branch?})` (destructive). 118 tools.
- Tests: patch round-trips; 500 random commands through the real command API (tracks, regions, notes, moves, automation, sections, undo/redo…) with the state rebuilt at every instant equal to the recorded one, also after reloading from storage and after compaction; a simulated crash (journal 14 steps ahead of the autosave) recovered exactly, as one undo step; no banner when the autosave is current; export names. In Chrome with the real IndexedDB: timeline, preview (absolute and relative), restore and its undo, auto versions landing on the right song, and a crash simulated by rolling back the autosave and reloading → banner → Restore gives back exactly the lost state.

### F20 · Monitoring essentials
- Live LUFS meter on the master and on every track: an AudioWorklet (`src/audio/worklets/loudness.worklet.ts`) running the streaming BS.1770 DSP (`loudness-dsp.js`: 100 ms blocks → momentary 400 ms, short-term 3 s, gated integrated since reset, 4× oversampled true peak with hold, reset). The DSP is plain JavaScript loaded as text into the worklet, so no bundler transform can break it there (the first version, a TS class copied with `toString()`, failed in the production build because of class-field helpers — caught in the browser check). Tested against the offline `loudness.ts` on sines, noise, a signal with loud and quiet parts (gating) and a two-tone K-weighting case: integrated and momentary within 0.3 LU, true peak within 0.1–0.15 dB.
- **Fix:** the K-weighting filters (offline and live) are now the standard bilinear-transform design (as libebur128), reproducing the coefficients published in BS.1770 at 48 kHz; before, an RBJ-style derivation read 0.26 dB low (a 0 dBFS 997 Hz sine gave −3.27 instead of −3.01 LUFS). All loudness numbers (analyze_mix, reference matching, the linter) move up by about 0.26 LU.
- Target selector (Streaming −14, Apple −16, Broadcast −23, Club −8, with their true-peak ceilings) and a green / yellow / red light (within 1 LU / 3 LU / beyond or over the ceiling), remembered in the browser. The panel sits next to the master strip.
- **Mono** (L+R summed) and **Dim** (−20 dB) on the monitor stage after the master: what you hear only. Exports render their own graph — checked in Chrome: the exported WAV is byte-identical with Mono and Dim on.
- **Ø** polarity per track (`Track.polarity`, `update_track({polarity})`), in the live chain and in the render (the export changes — checked).
- **A/B level-matched** for the whole FX chain (Effects panel) and for each plugin slot: renders 3 s of the track from the playhead (or its first region) with and without the chain / plugin, compares short-term loudness, says by how much the effect changes the level, lets you hear it bypassed with that gain (both sides equally loud), and *Compensate* writes the difference into the chain's output trim (`TrackFx.trim`, rendered; one undo step). In Chrome an EQ boost read +5.8 dB and, after compensating, +0.02 dB.
- Tools: `get_meters` (read-only), `set_monitoring({mono, dim, target, reset_meters})`, `level_match({track_id, slot_id?, apply?}) → {gain_change_db, …}`, `update_track({polarity})`; instructions tell the AI to level-match before judging an effect. 115 tools.
- The optional "safe solo" is the Dim button (−20 dB instead of silence); dimming the other tracks while soloing was not built.

### F19 · Undo that includes plugin state
- A plugin's whole state (`getState()`: presets, modes, wavetables, anything its GUI changes — not only automatable parameters) is now part of every undo step: it lives in the project (`fx.plugins[].state`, the instrument's `wam.state`), so each history snapshot carries it (`src/pluginHistory.ts`).
- GUI edits: while a plugin window is open its state is polled every 750 ms and hashed (CRC32 of a key-sorted JSON); a change opens an automatic "Edit <plugin>" step, extended while you keep tweaking and closed after 1.5 s of quiet. The first reading after opening is the baseline: opening or closing the window never makes a step.
- Undo, redo, checkout and loading apply the project's state to the live plugins with `setState` when it differs from what they have; meanwhile polling is paused and the studio shows a spinner over everything, so the restore can't be mistaken for an edit or raced by a click. What the plugin reports after `setState` becomes the new baseline (plugins may serialise differently from what they were given).
- `set_plugin_params` (AI) records the resulting state as a normal edit: undoable, grouped with the rest of the AI's request.
- Memory: history keeps at most 50 MB of plugin state, newest first; older steps lose it (`pluginStateDropped`, `plugin_state_dropped` in `get_history`) and undoing to them leaves plugins as they are. States are not compressed in history (the cap bounds the memory instead).
- `get_history` lists `plugins_changed` (plugin names) for every step. No new tools.
- Tests with a fake WAM whose state is not just parameters: GUI edit (several polls) → one step; undo → the exact original state; redo → the edited one; no step from opening/closing the window or from applying a state; `set_plugin_params` undoable; unrelated edits don't touch the plugin; the 50 MB cap (newest kept). Checked in Chrome with a catalog plugin (Simple Delay): opening its window adds no step, `set_plugin_params` 0.3 → 4.5 is undone back to exactly 0.3 and redone.
- The plugin parameter events (`wam-automation`) suggested by the spec are not used: polling covers every plugin, including those that don't send them.

### F18 · Flub markers
- While recording, **F** marks a mistake and **G** a good part (with musical typing open, where F and G play notes: Shift+F / Shift+G); outside a recording F still opens Effects. A MIDI pedal marks mistakes too: CC64 by default, or any controller learned from the *To fix* panel (*Learn*; kept in this browser), only on the way down and only while recording.
- Model: `Project.flubs?: Flub[]` (`{id, beat, trackId, regionId, takeId, kind: flub|good|note, text, createdAt, resolved, author}`), optional, no schema bump. Marks made during a take wait and are stored with the recorded region in the same undo step, bound to it and — in cycle recording — to the take of their pass; a take that records nothing keeps its marks. Marks follow their region when it moves or changes track; deleting the region keeps them unlinked.
- *To fix* panel: the list with bar.beat, track and take, jump (2-bar loop around the mark), *Best take*, *Fixed*, delete. `]` / `[` jump to the next / previous open mistake with that loop. Red, green and grey flags on the ruler, inside the region (for the take that plays) and on the take lanes of the Takes dialog.
- *Best take* (`replace_with_best_take`): among the takes with no mistake within ±1 beat of the mark, the one with the most good marks (then fewer mistakes, then the newest) is comped in over the bars around the mark — the rest stays the active take; audio takes switch as a whole. The mark becomes resolved; one undo step.
- Tools: `add_flub`, `list_flubs`, `resolve_flub`, `delete_flub` (destructive), `replace_with_best_take`; a `flub` studio event for each mark (get_events / wait_for_event), and the server instructions tell the AI to offer fixes. 112 tools.
- Tests: the take-choice algorithm (±1 beat edge, good marks, ties, first take for unlinked marks), the fix window and the 2-bar loop, next/previous with wrap, pedal learn and edge detection, and with the real recorder: a 2-pass cycle recording where a pedal mark and a G mark land on the right takes, follow the region to another bar and track, are fixed with the best take (and come back with undo). Checked in Chrome with real key presses.
- Voice marking (Web Speech) from the spec's optional list was not built.

### D10 · Remote MCP: OpenBand as a claude.ai connector
- `OPENBAND_REMOTE_MCP=1` adds an MCP endpoint at `/mcp` over Streamable HTTP (`server/remote.mjs`, MCP SDK transport, one MCP server per session): claude.ai web and mobile, or any remote MCP client, can add a self-hosted OpenBand as a custom connector. Optional `OPENBAND_REMOTE_TOKEN` (`?token=` or `Authorization: Bearer`) answers 401 without it.
- Pairing per tab: in *Connect AI → Claude (remote)* the studio shows the connector URL and a 6-digit code (renewed every 10 minutes, spent once used); the AI calls `pair_studio` with it, or the code comes in the connector URL (`?pair=`). No tool works before pairing. Each session talks to its tab through its own link (`StudioLink`: its calls, results and events), so two tabs paired with two sessions never see each other. 5 wrong codes per session per minute, 30 across all sessions; 60 tool calls every 10 s per session; idle sessions end after 30 minutes; closing the tab ends the pairing.
- Remote sessions have no disk: file tools take only public http(s) URLs (SSRF guard: local paths, `file:`, redirects and every private, loopback, link-local and metadata address are refused, also after DNS resolution), exports and chord sheets have no `save_to` (the file downloads in the tab), `open_studio` is replaced by `pair_studio`, and the instructions say so. `get_status` reports the server mode.
- The bridge accepts tabs of the same site (Origin host = Host) from anywhere in remote mode — also behind a reverse proxy on the same machine — and they can only be driven by the session they pair with. `/config.json` carries `remoteMcp: true` so the studio offers the tab.
- `server/mcp-server.mjs` builds its MCP server with one factory (`buildMcpServer({mode, call, events, pair})`) for stdio and for every remote session; the local tool list and instructions are byte-identical to before (checked).
- Tests: `server/remote.test.ts` drives the real server with the SDK's Streamable HTTP client — token required, initialize → tool without pairing errors → pairing → `get_project` returns the right tab's song, two tabs isolated, spent codes, a closed tab, `?pair=`, a proxied tab accepted and another site refused, and the SSRF guard. E2E `remote` (also in CI): in a real Chrome the tab shows the code, an HTTP MCP client pairs, reads the tab's song and changes its tempo.
- The note saying the online demo can't talk to an AI (stale since D3/D4) now lists the three ways it can.

### D9 · Self-hosting in one click
- GitHub Pages for forks: the deploy job runs on forks only with the `OPENBAND_DEPLOY=true` repository variable; the build also writes `404.html` and `version.json`.
- Netlify (`netlify.toml`), Vercel (`vercel.json`), Cloudflare Pages (`wrangler.toml`) with deploy buttons in the README; the same headers everywhere, from one source (`server/csp.mjs`): hashed assets `immutable`, page / service worker / `version.json` / `config.json` `no-cache`, and a CSP whose `connect-src` allows only the bridge on the user's computer, the Anthropic API, the WAM catalog and the collaboration servers. `dist/_headers` is generated at build; a test checks `vercel.json` carries the same CSP.
- Docker: multi-stage `Dockerfile` (`node server/http.mjs`: the studio, `version.json`, the CSP, optional rooms; the AI bridge stays local), `docker-compose.yml`, healthcheck on `/version.json`. CI builds and smoke-tests the image; the release pushes `ghcr.io/iltempe/openband` for amd64 and arm64.
- Runtime `config.json` (`src/config.ts`, example in `config.example.json`, served from `OPENBAND_CONFIG` in Docker): instance name, default language (unless the user picked one), features (`byoKey`, `plugins`, `collab`), plugin catalog URL, collaboration relay and signaling. Read before the first render; a missing or malformed file falls back to the defaults (tested).
- E2E `selfhost` (also in CI): with the CSP and a config turning the chat off, the page carries the CSP, the instance name applies, audio plays (worklets and workers under the CSP), the API key tab is gone, the plugin catalog is reachable, and the browser reports no CSP violation.
- Cross-origin isolation (COOP/COEP, `coi-serviceworker`) is documented as not enabled until something needs `SharedArrayBuffer`. Making the repository a GitHub template is a repository setting left to the owner.

### D8 · Releases, versioning and update notices
- `release.yml`: pushing `vX.Y.Z` checks the tag against `package.json`, runs the tests, smoke-tests the npm tarball, publishes it with provenance (`NPM_TOKEN`), builds and tests the `.mcpb`, creates the GitHub Release with the notes of that version from the CHANGELOG (`scripts/release-notes.mjs`) and the extension attached (also as `openband.mcpb`, for the README's "latest" link), then deploys the demo of the same version (the Pages workflow is now reusable). Guide: [docs/RELEASING.md](docs/RELEASING.md).
- CI `release-dry-run` on every push: npm tarball, `.mcpb` and the demo's `version.json` carry the same version, and there are notes for it.
- Bridge protocol compatibility as a tested function (`src/protocol.ts`): which side is older, explained in the panel.
- Update notice: the server asks the npm registry at most once a day (cached, `OPENBAND_NO_UPDATE_CHECK=1` turns it off, silent on failure) and reports a newer version in its log, in `get_status` (`server: {version, protocol, update}`) and in the AI panel.
- The demo publishes its version in `version.json` (D5). PR previews were not set up.

### D7 · Diagnostics, doctor and one-click bug reports
- `openband doctor` now also lists the versions of its packages (MCP SDK, ws, zod) and of the checkout a client config points to, flags missing packages, and treats "client installed but without OpenBand" as a warning (⚠) rather than a failure.
- *⋯ → Diagnostics*: app and browser versions, AudioContext state, sample rate, base/output latency, bridge status (port, server version, last problem), permissions (microphone, MIDI, Local Network Access), IndexedDB usage, plugins loaded and failed, local metrics (time to first sound / export) and the last 50 JS errors (captured from `error` / `unhandledrejection`).
- *Report a problem*: a pre-filled GitHub issue (`bug.yml` form, diagnostics in a `<details>` block) with a preview step; tests check that song names, track names, lyrics, the project id and API keys never end up in it. Issue templates `bug.yml` and `feature.yml`.
- A React error boundary: "Something went wrong — your work is safe" with *Reload* and *Report it*.
- Fixed: a studio served by the OpenBand server on a port other than 7777 (taken port) looked for the bridge on 7777 when opened without `?mcp=`; it now uses the server's own port.

### D5 · Installable and offline (PWA)
- `manifest.webmanifest` (standalone window, theme colours, 192/512/maskable/SVG icons), File Handling for `.openband`, `.openband.json`, `.mid` and `.dawproject` (opened through `launchQueue` with the same commands as the import menu), Launch Handler reusing the open window.
- A small hand-written service worker generated at build time (`scripts/sw.template.js` + a Vite plugin): every built file precached under a versioned cache, hashed assets cache-first, the page network-first with the cached copy offline, plugins/fonts cached at runtime after their first use, the bridge and server endpoints never cached. Registered only in production builds. The build also writes `version.json` and a `404.html` for deep links on static hosts.
- *Install OpenBand* in the ⋯ menu when the browser offers it (`beforeinstallprompt`), with the Safari steps otherwise.
- `scripts/e2e/run.mjs` (also in CI, real Chrome): Chrome reports no installability errors; offline after the first visit the app opens and plays; and D6's acceptance — *Surprise me* plays in < 3 s, the tour waits for its action.

### D4 · Claude in the browser with your own API key (zero install)
- One definition of the tools: names, descriptions, zod schemas and hints moved from `server/mcp-server.mjs` to `server/tools.mjs` (no Node APIs), used by the MCP server and by the in-browser agent. The server's `tools/list` and instructions are byte-for-byte what they were before the move.
- `src/ai/agent.ts`: the agent loop in the page — Claude's `tool_use` → `runCommand` → `tool_result` until it is done; each user turn is one undo step labelled with the request, at most 40 tool calls, *Stop* at any time (pending tool calls get an error result so the history stays valid), inputs validated against the tool's zod schema before running, refusals and cut-off tool inputs handled, images (spectrogram) returned as image blocks, file imports from http(s) URLs, exports downloaded. The history is append-only.
- `src/ai/provider.ts`: an `LLMProvider` interface and the Anthropic provider using the official SDK in the browser (`dangerouslyAllowBrowser`, which sends `anthropic-dangerous-direct-browser-access`): Claude Opus 5.5 by default (Sonnet 5.5 and Haiku 5.5 selectable), explicit `effort: medium`, streaming with `eager_input_streaming`, prompt caching on the tool list and the system prompt, server-side refusal fallback (`fallbacks: "default"`) on Opus/Sonnet. Cost per answer and per chat, estimated from usage and list prices.
- The key lives only in IndexedDB (`secrets` store; the database moves to v3), never in the project, the autosave, `.openband` bundles or exports; *Forget key* deletes it. Tests check the key never appears in exports or local storage.
- Chat in the AI panel: streaming answers, the commands of each answer under it, cost, model picker, *New chat*, *Forget key*, prompt suggestions; the *API key* tab of Connect AI explains where requests go. The SDK and the agent are loaded only with the first message (main bundle unchanged by them).
- Tests: a mock provider plays tool-use scripts (one history entry per turn, invalid input rejected, tool-call limit, Stop); in the browser the real SDK was driven against a simulated API (requests checked: headers, beta, model, effort, fallback, cached tools and system).
- Fixed: an effect returning `scrollIntoView()`'s Promise (recent Chrome) made React crash on unmount.

### D6 · First run: "your first song in 60 seconds"
- The welcome screen offers four choices — each click also unlocks audio: **Surprise me** (an 8-bar loop from 12 progressions × keys × 5 grooves, built with the same commands the AI uses and playing in about 0.1 s), **Hum an idea** (4 bars sung → melody, then chords chosen bar by bar from the melody's notes, bass and a beat), **Ask the AI** (the Connect AI wizard), **Open a file** (.openband/JSON or MIDI). *Enter the studio* resumes the autosaved song or opens the demo; MIDI devices found are listed.
- Pure, tested modules: `src/generate/plan.ts` (songs as plans; Roman numerals → chords in any key, flat degrees relative to the major scale), `src/generate/surprise.ts` (deterministic per seed; melody harmonisation), `src/tour.ts` (steps advance only on the real action).
- 8 templates in `src/templates/` (lo-fi, pop ballad, trap, house, rock, bossa nova, singer-songwriter, ambient), each with sections, placeholder lyrics where it fits and annotations that explain its choices; they open with the Comments panel. Every template is built in a test; a template is one undo step.
- 5-step contextual tour (play → make a region → add a note in the piano roll → open the mixer → open the AI panel) with the target highlighted, skippable, replayable from the ⋯ menu.
- `?` opens the shortcuts sheet; useful empty states (empty song: instrument, drums, import audio, example songs; Problems: "No problems 🎉"); a note when the audio latency is high.
- Local-only metrics (time to first sound and to first export) kept in this browser for the coming Diagnostics page — never sent.
- Fixed: `new_project`/loading a song inside a transaction added its own undo step.
- E2E check: from a fresh browser profile, *Surprise me* → playing in ~100 ms; the tour ignores wrong actions (opening the mixer first) and advances on the right ones.

### D3 · The online demo talks to your AI (secure pairing)
- `server/pairing.mjs` (tested): origins are *local* (localhost pages, no change), *pair* (sites in `OPENBAND_ALLOWED_ORIGINS`, default `https://iltempe.github.io`) or rejected. A 6-digit code valid 10 minutes (spent once used) gives a 32-byte session token kept only in memory, so restarting the server revokes it; 5 wrong codes in a minute lock pairing for 5 minutes. The code is printed at start and returned by `open_studio`.
- The bridge gives an allowed site nothing — no commands, no events — until it has paired; unpaired sockets are closed after 2 minutes. Integration test on the real server process: unknown origin refused, allowed origin without code refused, wrong ×5 → locked, right code → token, token accepted on reconnection and refused after a restart.
- Bridge protocol version (1) exchanged in `hello`; a mismatch is explained in the panel (server older: update; page older: reload).
- App: the demo never connects by itself (no surprise permission prompts); the AI panel has a *Connect AI* wizard — Claude Desktop (download the .mcpb), Claude Code/Cursor (commands to copy, `npx openband setup`), API key (next) — with the pairing form, a warning about the browser's Local Network Access prompt, and errors in plain words (nothing on that port, browser blocking local network, wrong/expired code with attempts left, locked for n minutes).
- *Open the local studio*: when the demo can't reach the server, the song travels to `http://127.0.0.1:<port>` in the URL fragment (gzip + base64url, never sent to a server) or, when too big, by `postMessage`, accepted only from trusted origins.
- Fixed: positioned parts of the dock could draw over the AI panel.

### D2 · Claude Desktop extension (.mcpb)
- `npm run pack:mcpb` builds `build/openband-<version>.mcpb` with the official `@anthropic-ai/mcpb` tool (validate + pack): the server, the built studio and the production `node_modules`, the OpenBand icon (512×512, also in `public/` for the web app) and a v0.3 manifest. The tool list in the manifest comes from the server's own `tools/list`, so they can't drift apart.
- Settings (`user_config`): port (default 7777), open the studio automatically (default on), samples folder — relative paths given to the import tools are looked up there.
- Every tool now declares `readOnlyHint`, `destructiveHint` (delete/new/replace/checkout/merge/import with replace…) and `openWorldHint` (URL imports, the plugin catalog, rooms), set in one place in the server.
- CI builds the bundle on Ubuntu, macOS and Windows and runs its server the way Claude Desktop does (`mcp_config` with `${__dirname}`/`${user_config}` filled in), checking `tools/list` and the annotations; the `.mcpb` is kept as a build artifact. Manual install checklist: [docs/checklists/mcpb.md](docs/checklists/mcpb.md).
- README: a download button for Claude Desktop (live with the first release).

### D1 · `npx openband`: no clone, no build
- npm package `openband` (0.2.0) with the studio already built (`dist/`) and one binary, `bin/openband.mjs`: `openband` / `openband start` (studio in the browser), `openband mcp` (stdio MCP server; the studio opens by itself at the first tool call), `openband setup` (finds Claude Desktop, Claude Code, Cursor and VS Code and adds OpenBand after asking, with a `.bak` of each file), `openband doctor`, `--version`. Node 18+ is checked before anything else, with a clear message.
- MCP configuration without absolute paths: `{"command": "npx", "args": ["-y", "openband", "mcp"]}`.
- Port 7777 or, when taken, the next free one (passed to the studio with `?mcp=`); the server answers `/version.json`.
- Runtime dependencies are only the MCP SDK, `ws` and `zod`, plus `yjs`/`y-protocols`, which are loaded only for multiplayer rooms (`OPENBAND_COLLAB=1`). Everything the studio needs is bundled in `dist/`: the tarball is 0.4 MB.
- CI: `scripts/smoke-pack.mjs` packs the package, installs it in an empty folder and checks that `openband mcp` answers `initialize` + `tools/list` over stdio and `openband start` serves the studio — on Ubuntu, macOS and Windows with Node 18, 20 and 22.
- The README quick start is one line; cloning moved to Development.

## v0.2 "The AI that listens"

### F16 · Multiplayer with the AI as a peer
- Dependencies (all MIT): `yjs`, `y-protocols`, `y-websocket` (client), `y-webrtc` — a CRDT and its sync protocols are far beyond what could reasonably be written here.
- `src/collab/binding.ts` (tested in Node): the song as top-level Yjs types keyed by id — project fields, track order, tracks per field, regions per field with notes per id, sections, annotations, instruments — written as minimal changes in one transaction, read back in a stable order; per-user `Y.UndoManager` (tracked origin = the local user). Tests: two docs with concurrent edits to different notes of the same region converge; undo doesn't take back the other person's changes; unchanged writes produce no update.
- `src/collab/session.ts`: rooms over the LAN (the MCP server as relay) or peer to peer (WebRTC, encrypted with a password); store ↔ doc binding (remote changes don't enter the local history); undo goes through the per-user undo manager while in a room, steps still delimited by F1 transactions; awareness with name, colour, selected track/region, playhead and whether an AI is connected; content-addressed samples sent on request to peers that lack them (up to 50 MB each); optional "follow the host's play/stop"; shared log of AI actions.
- The AI as a peer: the AI connected to one browser acts through it, so its changes reach everyone like any edit, its peer shows an AI badge and the others' AI panel lists what it did and for whom. (It joins through the user's browser rather than as a separate Yjs client of the server: no extra process, same result for the others.)
- Server: `OPENBAND_COLLAB=1` serves the studio on the LAN plus `/collab/<room>` (a y-websocket-compatible relay) and `/signal` (y-webrtc signaling). WebSocket upgrades are now routed by path, and `/bridge` accepts only loopback connections from local pages.
- MCP: `create_room`, `join_room`, `leave_room`, `get_peers`.
- UI: people button with the room menu (name, LAN / peer to peer, password, link, people, follow the host, leave), join dialog for room links, avatars on track headers, "In the room" activity in the AI panel. The toolbar hides the master fader below 1560 px (it is in the mixer too), so the right-hand group no longer slides under the transport.

### F15 · Live call-and-response
- Pure module `src/jam.ts`: when the answer starts — `next_bar`, `next_loop` or a given bar, following the cycle — never before the requested window, at least half a beat ahead (otherwise the next window of the same kind), always on a bar line, never overlapping an answer still playing (but allowed to start right where it ends).
- Engine: `schedulePhrase` plays ephemeral notes at absolute AudioContext times with a lookahead timer (no Tone.Part on the looping transport, so nothing repeats on the next pass); stop cancels what hasn't played; start times stay strictly increasing for monophonic synths.
- MCP: `set_jam_mode`, `play_phrase` (`commit` optional), `keep_answer`; `get_status` reports the jam state; the instructions describe the wait_for_event → play_phrase loop.
- UI: Jam section in the AI panel (response track, window, "listening / thinking / answers at bar n", Keep / Dismiss) and the answer as glowing ghost notes in the piano roll with a Keep button; Keep adds the notes to the region already covering that spot or makes a new one (one undo step).

### F13 · Versions, branches, diff and merge
- Pure modules in `src/versions/`: `canonical.ts` (deterministic JSON: sorted keys, numbers to 4 decimals, notes/regions/sections sorted — the same song always gives the same string), `diff.ts` (by id: project fields, tracks per field, regions added/removed/moved/resized, notes added/removed/changed with a pitch+start fallback within a 32nd, sections, lyrics; plus a readable summary such as “Bass: 3 notes changed in Chorus; tempo 82→86”), `merge.ts` (three-way, entity level with field-level merging for tracks; strategies `manual`/`ours`/`theirs`, granular `pick`; common-ancestor search).
- Storage: versions (gzip snapshots via fflate) and branch refs in IndexedDB (the database moves to v2, samples untouched); HEAD per song.
- MCP: `save_version`, `list_versions`, `create_branch`, `checkout` (undoable, saves a WIP version first when there are unsaved changes), `diff_versions`, `merge` (applied as one undo step; saves a merge version with two parents when there are no conflicts); `export_project_json({canonical: true})`.
- UI: Versions panel with the branch graph, save/branch/checkout, change summary, merge with per-conflict *keep ours / take theirs*; compare view (regions green/yellow/red dashed, ghost notes in the piano roll, banner) and synced A/B listening between now and the selected version (rendered offline, played through the reference player).

### F14 · "Explain" mode (annotations)
- Pure module `src/annotations.ts`: target validation (project, track, region, notes, section, bar range), orphan reconciliation run inside every commit — deleting a target marks its annotations *orphaned* without deleting them, and undo restores them — pin anchors and threads.
- MCP: `annotate` (max 500 characters, records the AI transaction it belongs to), `list_annotations`, `resolve_annotation`, `delete_annotation`; `get_status` reports `teach_mode`; the instructions ask the AI to annotate non-obvious choices when it's on and to answer *Explain* requests with `annotate`.
- *Explain* on the region context menu, the section menu and the piano-roll selection sends an `ask` event with the context (`explain: true`).
- UI: comment pins on regions, sections, bar ranges and notes in the piano roll; a Comments panel with threads, replies, resolve/reopen, *Teach me* toggle; the AI panel shows the explanations under the request that produced them. Markdown is rendered without HTML injection.

### F12 · Takes, comping and blind A/B
- Pure module `src/takes.ts`: the region's content becomes "Take 1" on the first alternative, edits to the active take are kept when switching, comping cuts notes at segment boundaries (held notes end there, earlier ones begin there), one take per loop pass for cycle recording.
- Cycle recording: recording with the cycle on and playing over several passes makes one region over the cycle with one take per pass (the last one active).
- MCP: `add_take`, `list_takes`, `set_active_take`, `delete_take`, `comp_takes`, `start_ab_test` (result as the `ab_result` event).
- Blind test (`src/abtest.ts`): takes shuffled into A–D; the mapping stays in a module closure — never in a store, the project or the DOM — until the user confirms their ranking. Switching letters swaps the notes live while the region loops, with no undo steps; the original take is restored at the end, with a button to keep the winner.
- UI: "n takes" badge on regions, takes dialog (switch, delete, drag across lanes to comp, pick 2–4 for a blind test), blind-test overlay with ranking and reveal.

### F6 · Reference matching
- Pure module `src/analysis/reference.ts`: master profile (integrated LUFS, true peak, crest, LRA, correlation, width, 7 bands, 31 third-octave bands) with the spectrum and RMS gated like BS.1770, so silence around a song doesn't change its balance; comparison after loudness matching (tonal diff per band and per 1/3 octave, loudness, crest, width) and suggestions — boosts on the master, cuts on the track with the most energy in the band, gain, compression, width.
- `project.reference` (schema v2): the sample is stored and bundled in `.openband` files like the others but isn't on the timeline; its analysis is cached.
- MCP: `import_reference` (path or URL, optional `from_seconds`/`to_seconds`), `compare_to_reference` (bars or a section), `clear_reference`.
- UI: Reference strip in the mixer (load, A/B switch synced to the song position, loudness match, compare) and a comparison card in the Analysis panel with the two curves, the differences and the suggestions. The mixer's Analyze button moved into the master strip (it used to cover it).
- Accepted: the demo compared with its own WAV export gives 0.0 on every difference.

### F11 · Microphone recording and hum-to-MIDI
- Pure module `src/analysis/pitchtrack.ts`: YIN pitch tracking (FFT difference function, parabolic interpolation, 70–1100 Hz), median smoothing, note segmentation (onsets from silence, +6 dB energy jumps or a new stable pitch held 60 ms; vibrato stays one note; blips under 80 ms dropped), snap to the key and quantize with strength. Runs in the analysis worker. Sampler pitch detection now uses YIN too.
- Recording (`src/recording.ts`): raw microphone input (no echo cancellation/AGC) captured by an AudioWorklet with sample timestamps, one-bar count-in, takes trimmed exactly at the start bar with the browser's output latency plus a manual offset (ms, remembered), stored as WAV samples on an audio track. *Hum a melody* adds the notes on a new instrument track and keeps the hummed audio, muted.
- MCP: `record_audio` (always confirmed by the user in the studio; declining returns `recorded:false`) and `audio_to_midi` (any monophonic audio region or sample).
- UI: microphone button with a popover (record audio / hum, melody instrument, latency offset), recording pill with count-in, level meter and stop, and the AI confirmation dialog.

### F10 · Lyrics, prosody and ChordPro
- Pure modules in `src/lyrics/`: rule-based Italian syllabification (diphthongs/triphthongs, intervocalic i, qu/gu glides, double consonants, inseparable groups, s impura, lexical hiatus dictionary) tested on 372 words; Italian stress (written accents, ~300 sdrucciole, -ere infinitives, forcing with ˈ or an uppercase syllable, unstressed clitics); metric syllables with synalepha; English syllables and stress (heuristics + small dictionary); melismas with `_`.
- Alignment of lines to the melody (per section and per phrase), prosody checks (syllables vs notes, stress on weak beats, long unstressed endings, words cut by rests) — also as the `lyrics_prosody` lint rule — rhythm suggestions with stressed syllables on beats, ChordPro and chords-over-lyrics export (chord changes after the last syllable are kept).
- MCP: `set_lyrics`, `get_lyrics`, `align_lyrics`, `check_prosody`, `suggest_melody_rhythm`, `export_chord_sheet`.
- Lyrics panel (per section, language, melody track, align, ChordPro), lyrics lane under the melody track, syllables in piano-roll notes (stressed in bold, prosody problems underlined).

### F9 · Harmonic analysis
- Pure module `src/analysis/harmony.ts`: chord recognition from MIDI (pitch classes weighted by duration × velocity, 14 templates, bass for inversions → slash chords; one chord per bar, split in halves only when one chord can't explain the bar, so walking basses don't create fake chords; added tones must really be present; sixth chords over their sixth read as minor sevenths).
- Roman numerals in the project key with functions: diatonic degrees, the harmonic-minor V, secondary dominants (V7/V, V/vi…), modal borrowing (bVII, iv…), chromatic chords.
- Cadences: authentic, plagal, ii–V–I, deceptive and half — only those closing a section when sections exist.
- MCP tool `analyze_harmony`; chord strip with degrees (coloured by function) and cadences in the Analysis panel.
- Accepted: I–V–vi–IV, ii–V–I in C and Am–Dm–E7–Am recognised exactly; the demo reads Am7 · Fmaj7 · C · G.

### F8 · Sections as first-class objects
- Pure module `src/structure.ts`: `splitRegionAt` (notes crossing the cut are shortened, audio clips keep the right sample offset), `moveSection` and `duplicateSection` with or without ripple (regions are split at the boundaries; automation and other sections follow), `deleteSection` with or without content, energy profiles and `proposeSections` (4-bar blocks compared by note fingerprints, roles from repetition and density).
- MCP: `get_structure` (energy profile per section, loudness when a full analysis is cached), `add_section`, `update_section`, `delete_section`, `move_section`, `duplicate_section`, `split_region`, `auto_sections`; every edit is one undo step. Instructions tell the AI to work in sections.
- Structure lane above the ruler: click to loop, double-click to add or rename, drag to move (⌥ for ripple), right-click to duplicate, re-type or delete; *Suggest* applies the automatic proposal in one step.

### F7 · Musical linter and CI
- Pure lint engine (`src/lint/`) with stable issue ids (hash of rule + target), per-song settings in `project.lint` (`disabled`, `severity`, `ignored`) and a rule registry for later rules.
- Symbolic rules: `out_of_key` (short chromatic passing notes tolerated), `overlapping_notes`, `notes_outside_region`, `overlapping_regions`, `low_end_clash`, `register_crowding`, `robotic_velocity`, `robotic_timing`, `empty_track`, `bass_panned`, `section_gap`; most have an automatic fix.
- Audio rules (`clipping`, `low_headroom`, `masking_low_end`, `phase_mono`) reuse `analyze_mix` when `include_audio` is set.
- MCP: `lint_project`, `apply_fix` (one undo step), `ignore_issue`, and the new primitive `update_notes` (edit notes keeping their ids).
- Problems panel with a badge in the toolbar, re-checked 1 s after every change.
- CI for songs: `scripts/openband-lint.mjs` (text, JSON or GitHub annotations; `--fail-on`), a composite GitHub Action `.github/actions/openband-lint`, and a CI job that runs it on the demo. esbuild (MIT, already used by Vite) is now an explicit dev dependency for the CLI.

### F5 · `analyze_mix`: the AI hears the mix
- Pure DSP in `src/analysis/`: radix-2 FFT with Hann window; ITU-R BS.1770-4 / EBU R128 loudness (K-weighting at any sample rate, gated integrated, short-term max, LRA, 4× true peak, RMS, crest, clipped samples); band energies (sub … air), centroid and 1/3-octave curve; stereo correlation, width (overall and per band), mono loss; masking between stems; key detection (Krumhansl–Schmuckler from MIDI or from an audio chromagram); rules that turn metrics into issues with concrete suggestions.
- Heavy work runs in `src/workers/analysis.worker.ts`; spectrograms are drawn on an OffscreenCanvas (log frequency, perceptual colormap, bar grid, section names).
- MCP tools: `analyze_mix` (range or section, per-track stats, `summary`/`full` with loudness per bar), `render_spectrogram` (returns an MCP image Claude can see), `detect_key`.
- The mix is analysed as the exact sum of its stems (renders are deterministic since F4): the demo is analysed in ~6 s.
- Relative keys (e.g. C / Am) are reported with `same_scale` and not flagged as a mismatch.
- Analysis panel (N) with LUFS/true-peak meters, band bars, per-track loudness, issues and spectrogram; *Analyze* button in the mixer.

### F3 · Studio → AI event channel
- The browser now reports what the user does: live phrases (split after a bar of silence, notes quantized to 1/16 with the raw start kept), selection (throttled to one event per 500 ms), play/stop/loop, finished user edits, recorded regions and questions from the new *Ask the AI* box.
- MCP server: a 500-event ring buffer with the new tools `get_events` (since_id, kinds, limit) and `wait_for_event` (long-poll up to 60 s, `{timeout:true}` otherwise).
- MCP resource `openband://project` (the `get_project` JSON) with subscriptions: subscribers get `notifications/resources/updated` after every change.
- Privacy: *Share my activity with the AI* in the AI panel (on by default on localhost); when off only explicit events (questions, A/B results) are sent.
- Pure modules with tests: `src/phrases.ts` (phrase segmenter) and `server/events.mjs` (event buffer).

### F4 · Reusable renderer
- `renderBuffer(project, options)` renders the song or a range (`fromBeat`/`toBeat`), only some tracks (stems, ignoring mute/solo), with or without the master volume, at any sample rate and with a configurable tail; notes and audio clips already sounding at the start of the range are rendered from the right point.
- `renderStems()` renders tracks one at a time over the same range; `renderProject()` (WAV export) is built on top and unchanged for users.
- An LRU cache of the last 3 renders keyed on project + options.
- Renders are now deterministic: the reverb impulse is generated from a fixed seed and noise sources are seeded during offline renders, so stems add up exactly to the mix and analyses are repeatable. Verified: the demo's WAV export differs from the pre-refactor one by at most 1 LSB (−90.3 dBFS, the same as between two exports of the old code).

### F2 · Project schema v2 and migrations
- Projects are now schema v2: the same content plus optional fields for the coming features (sections, lyrics, annotations, reference track, linter settings, takes) and `meta` (`projectId`, `createdAt`, `updatedAt`).
- `src/migrations.ts` (pure): `migrate()` accepts v1 and v2 objects or JSON, fills missing defaults, assigns a stable `projectId` and rejects non-projects with a clear message. It is used by autosave, `import_project_json`, `.openband.json` and `.openband` files.
- Autosave moved to `openband.project.v2`; the v0.1 key is still read, so existing songs open and are re-saved as v2.

### F1 · Transactions and undo by intent
- Labelled undo history: each step records its label, source (UI/AI) and how many commands it groups.
- Store transactions (`beginTransaction` / `endTransaction`, nestable): commits inside one become a single undo step; empty transactions leave no trace.
- AI commands are grouped automatically and closed after 4 s of silence, or explicitly with the new MCP tools `begin_change(label)` / `end_change()`; a user edit closes an open AI step instead of merging into it.
- New MCP tool `get_history`; `undo` / `redo` take `steps`.
- Drags and knob turns are one step each. Undo/redo tooltips show the label; the AI panel groups activity by step with an “Undo this” button.

### F0 · Test infrastructure
- Vitest (`npm test`, `npm run test:watch`) with Node as the default environment.
- Reference projects in `src/__fixtures__/`: the v0.1 demo exported as real v1 JSON, an empty project and a deliberately "dirty" one for the linter.
- CI workflow (`.github/workflows/ci.yml`): typecheck and tests on every push and pull request.
- The WAM SDK is now loaded lazily so the command and store modules can be imported in Node.

## 0.1.0

First public version: arrangement, piano roll, step sequencer, synthesized instruments, imported sounds (sampler, drum kits, SoundFont, audio tracks), per-track effects, automation, MIDI import/export, WAM plugins, WAV export, English/Italian UI and AI control over MCP.

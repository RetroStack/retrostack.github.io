# Changelog

One entry per plan, newest first.

## 0.3.0 - 5 December 2026 - Test harness diagnosis links

- A KiCad Viewer link can colour every part by a diagnosis: suspect red, undecided orange,
  partly tested yellow, not tested outlined yellow, good green, not reached grey. A legend
  counts them and lists the suspects; a click shows one in both views.
- Marks travel in the viewer's own address as `mark=suspect:Z19,Z20`, survive every change of
  view, and agents set and read them with `kicad_set_view`.
- The TRS-80 Model I Expansion Interface Rev D is hosted in the KiCad Viewer and listed on the
  TRS-80 Model I page.
- https://retrostack.github.io/h/ is the harness's short link; without a diagnosis it opens the
  harness's user guide.

## 0.2.0 - 21 November 2026 - Codebase sweep

A twelve-dimension sweep of the whole repository: dead code, documentation,
messages, duplication, structure, bugs, logging, UI usability, inconsistencies,
support, partly built features and security. It lands phase by phase; each
phase adds its line here.

### Phase 1 - Data integrity: the file system, the shared database and recovery

- A save that could not be stored is now reported as failed. A write whose
  commit the browser refuses - a full disk, most often - rejects with the
  reason instead of resolving, and stays in the journal for the next start even
  when a later write succeeds.
- Saving a file or a character set keeps its notes. A note added or deleted
  while a set was open is no longer undone by the next save.
- Bundled content still seeds when a file of the user's holds one of its names;
  the taken paths are reported instead of stopping the rest.
- The character library still opens, and still lists the user's sets, when the
  bundled sets or the tool's folder could not be stored.
- A new character set never replaces one that already has its name. Imports and
  share links save beside it as "Name (2)"; Save As, Duplicate and New say the
  name is taken, in the dialog, and keep it open.
- A character set whose name holds a "/" is saved under that name with a "-"
  in its place, instead of as a file inside a folder named after the first
  half. The two bundled TRS-80 Model 4 sets ("... for Model 4/4P") were listed
  as "4P" because of it.
- Saving a new set opens the set that was stored. "Save & Edit", Save As and
  Duplicate no longer land on "Character set not found".
- A local deploy can no longer publish the ROMs in `public/roms/`.
- Character sets saved with the previous release are brought into the library on
  the first visit, once, with their pins, tags, notes, snapshots and any
  unsaved session. The old copies are left in place, and the database reset no
  longer clears them.
- A database upgrade blocked by a second open tab is reported on every page that
  needs storage, at once. Pages no longer hang on "Loading" or show an empty
  library with no reason.
- A save that was interrupted is recovered on the next start even when its name
  has been taken since: it is kept as "name (recovered)" beside the other file.
  A recovery that cannot be stored yet no longer stops the file system from
  opening. A taken name or a full disk no longer opens the "database
  corrupted" dialog.
- Pressing Escape or clicking outside "Recover Unsaved Changes?" no longer
  deletes the recovered work. Only the Discard button does, and the prompt says
  that it is for good.
- The database-error dialog lists what its reset really deletes for the tool
  it is shown in, says why a reset did not finish, and offers a reload and a
  link to Files as ways out that delete nothing.
- A request the browser's storage refused (a taken name, a bad key, an aborted
  transaction) is no longer reported as a damaged database. A connection the
  browser closed while the tab slept is reopened and the read or save tried
  once more; the database-error dialog appears only if that fails too.
- "Reset Database" does the same thing in every tool. It never deletes while
  another tab holds the database, and says to close that tab instead. In the
  Binary ROM Editor it also removes the documents a browser without IndexedDB
  kept in localStorage. In Chiptune Studio the example songs come back after
  it, and whenever one has gone missing.
- When the file store itself is what failed, the database-error dialog now
  resets the file store and says that this deletes every tool's files. It used
  to run the open tool's reset, which never touches the files, and came back.
- Each tab keeps its own record of saves that have not reached the database
  yet. With two tabs open, one tab's save used to erase the other's record, so
  a save cut short by a closed or crashed tab could be lost. The next start
  now recovers what every tab left.
- A change to a file or folder made in one tab shows in every other open tab
  at once. A second tab used to keep saving from what it had loaded, which
  undid a rename made in the first tab and brought back a file deleted there.
- The page showing the database-error dialog no longer re-renders without end.
  Once a fault was flagged, the hook behind the dialog subscribed again on
  every render and each subscription caused the next render.
- A tab left open while another tab loads a newer release, or resets the
  stored data, now shows a banner that says so and offers to reload. Saving in
  that tab used to stop with the browser's own "requested version" error.
- When Files cannot open its storage it gives the one reason that applies.
  It used to add a hint about private browsing under every cause, including
  the one fixed by closing another tab, and agents got both run together.
- In a browser without IndexedDB, a song library or document index that can
  no longer be read is kept under its key with "-corrupt" added before the
  next save replaces it. It used to be treated as empty and overwritten.
- Assembly IDE: one damaged saved project, or saved layout, no longer costs
  the others. The readable ones load, the stored value is kept as it was, and
  a message says how many could not be read. The whole list used to load as
  empty, and the next save wrote that over every project.
- GAL Assembler: an edit that cannot be saved in this browser is reported,
  with the reason, once while it keeps failing. It used to fail silently, and
  the source was gone at the next visit.
- One answer to what a full store looks like, shared by every tool. A full
  disk in Firefox is now reported as one by Files and the Binary ROM Editor,
  and blocked site data is no longer called "quota exceeded".
- Opening a document that is stored but cannot be read now says why. The
  Character ROM Editor said "not found", and the Binary ROM Editor opened an
  empty document. A binary document whose stored bytes are damaged is refused
  instead of opening as zero bytes, which the next auto-save then wrote over
  it.
- The character export wizard says how many sets named in a link no longer
  exist, instead of quietly exporting fewer.
- A link or bookmark to a character set made before sets were files opens it
  again: a bundled set by the id it always had, a saved set by its old id. The
  editor then moves the address on to the set's current id. These links
  answered "Character set not found".

### Phase 2 - Editor document state and work-loss bugs

- Character ROM Editor: saving keeps the undo history and the selected
  character. The editor read the set again after every save, which emptied
  the history and went back to the first character.
- Character ROM Editor: editing a set's info (name, description, tags) no
  longer throws away unsaved pixel edits. The same re-read put the stored
  pixels back, with nothing left to undo.
- Character ROM Editor: the unsaved marker follows undo and redo. Undoing
  past a save shows the set as unsaved again, and undoing every edit since it
  was opened shows it as saved. An edit made while a save is still running
  stays unsaved. Chiptune Studio already worked this way; both now share one
  hook (`useDirtyHistory`).
- Character ROM Editor: restoring a whole snapshot is one step that Undo takes
  back, and the set shows as unsaved afterwards. It used to empty the history
  and show the set as saved, so the characters it replaced were gone and
  leaving gave no warning. The assistant's restore no longer asks first, since
  nothing is lost.
- Character ROM Editor: recovered changes show as unsaved, so Save is on offer
  and leaving warns. They used to show as saved although they were in no
  store.
- Character ROM Editor: a snapshot taken before the set was resized restores
  correctly. Restoring all of it brings back the size the set had then;
  restoring some characters resizes them to the size the set has now, and says
  so. They used to go in at their old size, which the next save cropped. The
  preview draws the snapshot at its own size, a snapshot that cannot be read no
  longer leaves the previous one's preview in place to be restored under its
  name, and the count in the toast is the number of characters that went in.
- Character ROM Editor: Copy From with several characters selected copies into
  all of them, as one step Undo takes back. Only the last one changed, and the
  history gained a step for each.
- Character ROM Editor: a selection being moved is committed to the character
  it was moved on. Going to another character first wrote the moved pixels
  over that one and left the original untouched.
- Character ROM Editor: New Set, Import Set and Export Set (and the E shortcut)
  ask before leaving unsaved changes: Save, Don't Save or Cancel. Export says
  that the file is made from the saved set and offers "Save and Export"; it
  used to export without the unsaved drawing and say nothing.
- Keyboard shortcuts no longer act on the document behind an open dialog. In
  the Character ROM Editor "I" inverted and "R" rotated the character under
  the ASCII map and "E" left for the export wizard; in the Binary ROM Editor
  Ctrl+Z undid bytes behind "Reset?"; in Chiptune Studio it undid the song
  behind the mixer, and Escape stopped playback as well as closing the panel;
  in the Logic Simulator Delete removed the selected device behind the export
  dialog. Each editor now switches its shortcuts off while anything is open
  over it, and the shared shortcut hook ignores keys pressed inside a modal
  dialog.
- Character ROM Editor and Binary ROM Editor: Ctrl+Z and Ctrl+Y in a text field
  undo and redo what was typed there, not the document. Ctrl+S still saves
  from a field.
- Character ROM Editor: M closes the ASCII map as well as opening it, as its
  footer always said.
- Assembly IDE: switching machines saves the BASIC program as well as the
  assembly one, and shows the new machine its own BASIC program. The last half
  second of BASIC typing was dropped, and a machine with nothing stored kept
  the previous machine's program and saved it as its own.
- Assembly IDE: loading an example, a saved program, a tutorial step or a share
  link first writes what was just typed into the buffer it replaces.
- Assembly IDE: a machine without BASIC puts the editor back in assembly, and a
  BASIC build that cannot run says so instead of doing nothing.
- Assembly IDE: a project file opened in the editor is saved back into the
  project. Edits used to be saved over the machine's own program and never
  reached the project, so reopening the file or exporting the project gave the
  text as it was first written. Selecting a project opens its main file, the
  Projects panel marks the file the editor actually holds, and an export
  includes what was typed a moment before.
- Assembly IDE: Save no longer cancels the pending auto-save of the buffer it
  made a named copy of.
- Assembly IDE, for agents: creating or selecting a project asks before it
  opens the main file over edits that are not saved yet, as opening a file by
  name already did.
- Assembly IDE: deleting a saved program, a project or a project file asks
  first, in the site's own dialog, and says "Deleted" once confirmed. A saved
  program and a project file were deleted by one click on their ×, and a
  project through the browser's `confirm()`. The question uses the wording the
  agent's confirmation already had.
- Assembly IDE: Save, Share and Ctrl+Shift+S work on the program the editor
  shows. In BASIC mode Save stored the assembly program under the name given
  to the BASIC one, Share linked to the assembly program and the download was
  the assembly program as `.asm`. A saved program and a share link now carry
  which of the two they are and open there, in that mode; programs saved and
  links made before open as assembly, as they always were. Ctrl+Shift+E offers
  no binary in BASIC mode, since the one in hand is the assembly program's.
- Assembly IDE: opening a saved program or a share link for the machine already
  selected no longer takes its BASIC away until the next machine switch, and a
  link the page opens on keeps the machine's other stored program.
- Binary ROM Editor: "unsaved" now means the editor holds bytes the store does
  not. Undo, redo and the history slider never touched the flag, so undoing
  past a save looked saved and was not written by auto-save or on leaving; an
  edit made while a save was still running was marked saved with it. Undoing
  back to the saved bytes is clean again.
- Binary ROM Editor: restoring a snapshot is one step that undo takes back, and
  the document is unsaved until it is saved. It replaced the document and its
  history and called the result saved, so it asked first; now it does not ask.
- Binary ROM Editor: Edit Metadata stores the new name and details and keeps the
  undo history. It saved the document from before the edit and said "Metadata
  saved"; the details were gone after a reload. A save that fails is shown in
  the dialog.
- Binary ROM Editor: a character set opened as a ROM is saved back into the
  set. Save, auto-save and the save on leaving wrote it to the binary store
  under an id nothing reads, so the edit was "saved" and gone from both
  editors on the next visit. A built-in set, or a ROM whose size was changed,
  is refused with the reason and "use Save As"; for those the leave dialog
  says the changes are lost instead of promising to keep them.
- Logic Simulator: knows when the sheet holds work that is in no file, and
  asks before it is lost. A reload or a closed tab gets the browser's warning,
  and an agent call that navigates asks first; neither happened before. New
  and Open ask only over unsaved changes, in the site's dialog instead of a
  browser confirm box that came up over a blank sheet too. The agent's
  `logic_new_schematic` and `logic_open_file` follow the same rule, and
  `logic_get_state` reports `unsavedChanges`. The Open button's tooltip reads
  "Open Schematic". A change to a device's or a pin's configuration counts as
  unsaved work too, though it moves nothing on the drawing.
- Chiptune Studio: saving keeps the crash copy of an edit made while the save
  was still being written. The save cleared it when it finished, leaving that
  edit in no store at all.
- Character ROM Editor, Binary ROM Editor and Chiptune Studio say when
  auto-save has stopped working: one message when it starts failing, and a
  note in the status bar for as long as it does. A full browser store, or a
  character set that would not take a ROM's bytes, only ever reached the
  console. The Character ROM Editor's tip no longer says "Your work is never
  lost".
- Character ROM Editor, Binary ROM Editor and Chiptune Studio: on a small
  screen Back asks before it leaves unsaved changes, as it does on a large
  one. Under 1024px the compact header is the only way out of an editor, and
  it left without a word.
- Binary ROM Editor: edits that were saved under a character set's id before
  this, where nothing could read them, come back as documents of their own,
  named "<set> (binary edits)". A record holding exactly what its set holds is
  removed; nothing else is.
- Binary ROM Editor: a character set listed as a ROM offers no Pin, Delete or
  selection in the library, in list view as in the grid, and Select All does
  not count it. Delete said "deleted" and removed nothing, Pin failed, and
  Delete on the open ROM did the same.
- Binary ROM Editor: Reset goes back to the last saved version, as its dialog
  said and as the Character ROM Editor's does ("Reset to Last Saved?"). It went
  back to the document as the page first loaded it: after a save that was
  older than the stored bytes, and after Open File it was the previous
  document. The agent's tool says the same.
- Binary ROM Editor: Open File asks before it replaces a document with unsaved
  changes, in the words an agent's call is asked.
- Binary ROM Editor: the file panel's size and checksums follow a jump along the
  history.
- Assembly IDE: the menus ask before they write over or throw away what an
  agent's call was already asked about. Save under a name that is taken, Save
  State into a slot that holds one and Save Layout As over a layout ask
  "Replace ...?"; deleting a layout, Reset Layout and Default ask too, and each
  says what it did once confirmed.
- Assembly IDE: New Disk is not offered when every drive holds a disk. It went
  into drive 0, over the disk there. A layout cannot be saved as "Default",
  the name that means a reset, where it could never be loaded.
- Assembly IDE, for agents: opening a share link asks about the program the
  link replaces. It asked about the assembly program only, so a link to a BASIC
  program went over a BASIC program of the user's without a word, as did a link
  for another machine over the program stored for that machine.
- Assembly IDE: each buffer - a machine's assembly program, its BASIC program,
  each project file - has its own undo history. They shared one, so the first
  Ctrl+Z after switching to Basic brought the assembly program into the BASIC
  buffer, and auto-save stored it as the machine's BASIC program.

### Phase 3 - Security hardening

- KiCad Viewer: a board or project file can no longer ask the viewer for
  unbounded work. A dashed line of no width hung the page; a hatch pitch, a
  track width or an arc radius far outside what boards have asked for
  millions of lines, labels or points; and sheets reused at every level
  multiplied into millions of instances. Each now has a limit well above
  real boards, and is drawn or refused at it.
- Chiptune Studio: a song may play half a million notes at most. A pattern
  repeats until its clip ends, so a shared song of a kilobyte could ask for
  tens of millions of notes, laid out on the page's own thread for a MIDI
  export or the VGM check. It is now refused by counting, with a message
  that says what to change.
- Logic Simulator: a schematic file can no longer ask a device for more pins
  than twice what the properties panel offers. A decoder with 32 input bits,
  or a gate with a hundred million inputs, was a file of a few bytes that
  hung the tab on Open; it is now refused with the name of the setting.
- Assembly IDE: the Spectrum TAP, Atari CAS and MSX CAS readers count the
  signal a tape asks for as they build it, as the TZX, UEF and CSW readers
  already did. A file of a few kilobytes could ask for billions of signal
  changes and take the page's memory with it.
- Deploys: the job that can write to the repository no longer installs or
  builds anything. Dependencies are installed and the site is built by a job
  with read access only, which hands the export to a second job that does
  nothing but publish it.
- GAL Assembler: an agent's call that would replace a design the user wrote
  asks first, as the IDE and the Logic Simulator do. The page keeps one copy
  of the source, and the editor's undo does not outlive a reload. Nothing is
  asked over an example nobody has changed or over what an agent itself
  wrote. The three tools are `destructive` where they were `edit`.
- Content security policy: an exported page now runs only the inline scripts
  the build wrote into it. A build step hashes them and adds the hashes in a
  second policy tag on every page, and CI opens every tool page in a browser
  to check that the page's own scripts run and an injected one does not.
- Datasheet corpus: `npm run import:corpus:check` now runs in CI, and also
  holds the committed artefacts to what the importer is known to publish:
  no key it does not write (a claim's `quote` among them), no object where a
  value was, no description longer than a line, no stray file.
- Local test servers: the servers Playwright starts - the static export's
  and the dev server - and the assistant evaluation's server listen on this
  machine only. Each served the site, the gitignored ROMs with it, to the
  local network while a run lasted. `npm run dev` itself is unchanged.
- Binary ROM Editor: importing text no longer stalls on what its patterns
  cannot match. A listing with tens of thousands of blank lines held the page
  for minutes while the import asked which format it was; an unterminated
  string of backslashes, a very long identifier, or thousands of unclosed
  comments or braces did the same in the assembly and C-array readers. What
  the importers return is unchanged.
- Agent tools: every tool now says whether content the site did not write
  can reach an agent through it. 153 of 283 said nothing, which read as "no"
  unlooked-at; 95 of those do carry such content and are marked for a
  browser's agent - a name handed back, a history label or an error message
  that quotes one, an id kept as a file gave it, a file's bytes as hex, a
  share link, datasheet text in the Substitution Finder. The surface test
  fails on a tool that leaves the flag out.
- KiCad Viewer: a project's text variables cannot multiply each other
  without end. A thousand of one inside another, three deep, asked for a
  gigabyte of text on import and again when a sheet was drawn; a text now
  grows by 4,096 characters at most, and a reference whose value would take
  it further stays as written. `${constructor}` and other names every
  object has are no longer taken for variables.
- Agent file input: a file named by its Files path is refused by its recorded
  size before it is read, and a KiCad folder import's files are held to the
  16 MB of one file argument together.
- Compressed files are unpacked up to a size, not whole. A gzipped UEF and a
  Z-RLE CSW tape stop at 32 MB with "The tape's compressed data unpacks to
  more than 32 MB"; a megabyte of either used to be a gigabyte built on the
  emulator's thread. A KiCad archive may hold 64 MB a file, 128 MB and 2,000
  files of KiCad data; an IDE project archive 8 MB a file, 32 MB and 2,000
  files. Each says so when it holds more. What an entry unpacks to is
  measured, so a size the archive states for it is not taken on trust. Input
  that unpacks to nothing - bytes after a stream's end, a gzip header that
  never closes - is given up on after 128 KB, not read to its end.
- Offline cache: the service worker removes the hashed files of builds that
  are gone. It kept every deploy's chunks for good, about 15 MB each time,
  in the storage the user's files are written to. It now keeps this build's
  and the previous build's, from a list the build stamps into it; the first
  deploy with this worker removes nothing, and the next one clears the rest.
  Each caching strategy also looks only in the cache it writes to.
- GAL Assembler and Assembly IDE: a call that asks nothing no longer makes
  the user's work the agent's own. Writing a GAL design back unchanged, or
  inserting a line into an IDE program, was followed by a replacement that
  asked nobody.
- Agent tools: `chiptune_share_link` is an `export`, as the other two
  editors' share links are, and is no longer announced as read-only. The
  rules for choosing a class where two could fit are written beside
  `AgentEffect`, and the Logic Simulator's and the IDE's notes on what undo
  restores are corrected.
- Chiptune Studio: a song file or share link with a broken instrument, chord
  or section no longer crashes the song every time it is opened. A partial
  instrument is completed from its chip's default, a chord of an unknown
  quality and a null in either list are dropped, a section whose name is not
  text gets a plain one, and each repair is listed with the song's issues. A
  note's voice lock and slide are no longer stripped when a song is read, and
  a locked note now plays on the voice it names.
- Chiptune Studio: exporting a song too long to hold in memory says so and
  suggests a shorter length or stems, instead of never finishing. A song's
  length stops at 10,000 bars, the length a saved song is read back with.
- Chiptune Studio: a song's issues quote at most 64 characters of a schema
  version, pattern id or track name from the file. Five more tools that hand
  back file names or repair notes mark their results as text the site did
  not write.
- Assembly Converter: an agent's call that would replace source the user
  typed asks first, since the page keeps no history. Converting over an empty
  pane or over an example nobody has changed asks nothing.
- Tape images: a file may describe 20 million signal changes and four hours
  of tape at most, in the IDE's tape deck and in the Tape Converter. Five
  bytes of TZX are a tone of 65,535 pulses and four bytes of UEF a silence of
  any length; a small file could ask for more than the tab has memory for.
  Writing a WAV or CSW refuses the same four hours before it makes room.
- Tape Converter: a BBC BASIC program whose line says it is shorter than its
  own header ends the listing. It was listed again and again until the tab
  ran out of memory.
- Character ROM Editor: an export link cannot write code into the C header
  or assembly file it produces. The array name and label read from a link
  are made identifiers, the directive must be one the wizard offers, colours
  must be `#rrggbb`, and a set's name can neither end the comment it is shown
  in nor start a new line. Names typed in the wizard are written as typed.
  The agent's `arrayName` and `labelName` must be identifiers. The IDE's
  disassembly export keeps a file's name on its comment line.
- Character ROM Editor: the PSF, BDF and image importers refuse a file whose
  own header declares sizes no font or sheet has - four billion glyphs, a
  glyph a hundred thousand pixels wide, a sheet a billion columns across, an
  image over 16.7 million pixels - and say which number is wrong. Each of
  these hung the tab or ran it out of memory. PSF and BDF files over 5 MB are
  refused before they are read. A BDF font may have 65,536 glyphs and 16.7
  million pixels in all, is read one line at a time however it is broken,
  and a glyph with fewer bitmap rows than its box says no longer draws the
  next glyph's lines into itself. A PNG sheet's own grid settings are used
  only when the grid fits the image.
- Character ROM Editor: a share link may hold 65,536 characters, 262,144
  rows and 16.7 million pixels at most, checked when a link is made and when
  one is opened.
  A link of about 4 KB could carry four million 1x1 characters, and opening
  it froze the tab.
- Agent calls: when a call is cancelled or times out while its binding is
  still running, the next call waits for that binding to finish (two seconds
  at most) instead of starting beside it, and the page it would have opened
  at its end is not opened.
- Agent confirmations: allowing a call to leave a page with unsaved work no
  longer toasts "Open a page: allowed". Reset in the Character and Binary ROM
  Editors asks only over unsaved changes, and does nothing without them
  instead of dropping the undo history; Clear History asks only when there is
  history. Removing bookmarks names them in the question. Chiptune Studio's
  delete question says "removed from this browser", as the other libraries do.
- Agent tools answer with the error code that says what happened: `failed`
  when a save, snapshot or note could not be written (it was `unavailable`,
  which means the browser cannot do it), and `conflict` when nothing is open
  or nothing is waiting to be recovered. Seven tools that hand back a name, a
  source or a converted listing now mark their result as text the site did
  not write.
- On-device assistant: a failed call's message reaches the model fenced as
  data, escaped and cut to the room the turn has left, as a result does. It
  went in raw, though tools quote file names, zip paths and link fields in it.
- Deploys: the publishing job takes only plain files and folders from what
  the build job made, and refuses an archive with a link in it.
- Deploys: a manual run on a branch other than main stops before it builds
  unless it was started with "Publish a branch other than main" ticked, and
  no longer cancels a running deploy of main.
- CI checks the registry signatures of what it installs and prints the open
  advisories in what ships. Dependabot opens weekly update pull requests for
  the npm packages and for the pinned actions. `docs/follow-ups.md` lists the
  advisories open today.

### Phase 4 - IDE, emulator and media formats

- Tape Converter: a UEF's explicit data blocks and security cycles are
  played; both were stepped over, and the tape went on without them.
- Tape Converter: a C16 tape image (TAP version 2) is read, as half waves
  under its own signature, and a TAP's times go by its machine's clock for
  the PET, the C5x0 and C6x0 and the two further C64 video standards. A TZX
  Set Signal Level block moves the line, where the pulse after it was lost
  and the rest played upside down; two older TZX blocks no longer end the
  tape. An MSX listing hides the colon the machine stores before ELSE.
- Assembly IDE: a file no tape format claims, played as the machine's own
  tape, is held to the same size as any other tape.
- Assembly IDE: the C64's second CIA pulls NMI, as the machine's does,
  where both pulled IRQ. A CIA's control registers read back, its
  interrupt register has bit 7 when it is asking, a one-shot timer stops,
  timer B can count timer A, and a short latch no longer runs a timer below
  zero for good. The colour RAM is its own four-bit memory and not the RAM
  under it, and a write to the I/O area that no chip takes goes nowhere.
- Assembly IDE: the SWTPC's 6850 keeps its interrupt for every byte of a
  burst that is typed or pasted, where only the first raised it, and raises
  one for the transmitter when asked.
- Tape Converter: a BASICODE tape has every byte with its highest bit
  inverted, as the format has it, so it opens with 82H and not 02H, and
  ends with a second of tone; a tape written the old way is still read.
- Assembly IDE: the SDK-85's 8279 holds eight keys and says when it is
  full or has lost one, where eight waiting read as none; a read gives the
  display's memory when that is what was asked for.
- Assembly Converter: a program goes between the 8080 and the 8085
  unchanged, but for RIM and SIM, which an 8080 has not.
- Assembly IDE: a throttled machine runs at its clock whatever the
  keyboard is doing. Every key press bought a frame, and a key held down
  ran the machine half as fast again; and each frame was timed from the one
  before, so it ran some four per cent fast with no key at all.
- Assembly IDE: a Z80's EI no longer lets an interrupt in straight after
  it, or turns interrupts on inside the routine an NMI enters, and it is
  kept in a saved state. The interrupt mode is 0, 1 or 2. A DD or FD that
  another prefix follows is listed as a byte of its own, and the
  instruction after it as the CPU runs it.
- Assembly IDE: a ROM image shorter than the one before it leaves nothing
  of that one behind, and an upload says when the image is not the size of
  the ROM it goes into.
- Assembly IDE: an 8080 state saved just after EI enables interrupts when
  it is loaded and run on, where it came back with them off. A flags
  register written by name, or restored, keeps the bits that are no flags.
  An 8085's AND sets the auxiliary carry, as the chip does. The 8080
  listing shows CBH as the jump the CPU makes. The execution log of a 6502
  no longer has FLAGS:00→00 on every line. A name every object has, such as
  `constructor`, is no register.
- Assembly IDE: a MACRO defined in a branch of an IF that is left out is
  not defined, and of two with one name in an IF and its ELSE the one
  assembled is the one used; the second always won. An INCLUDE in a branch
  that is left out is not read, so a file that is not there no longer stops
  the build for it.
- Assembly IDE: a word that begins with a letter is a name inside an
  expression as it is outside one: `LD A,FFH+1` read FFH as 255, and a
  label never defined but spelled like hex was a number. The 6502 assembler
  reports an operand an instruction has no use for, where `LDA #$10,X`
  assembled as `LDA #$10`. The syntax detector sees `EX AF,AF'`.
- Assembly IDE: a character the machine does not have is reported in a
  BASIC program: an error where it is part of a statement, with a word
  about straight quotes for curly ones, and a warning inside a string or a
  remark. Each went in as the low byte of its code, an é as a token. A
  C64's π, £, ↑ and ← are stored as the machine's own.
- Assembly IDE: a tutorial's Load into Editor shows the assembly buffer it
  loads into, under no other file's name; in BASIC mode nothing was seen to
  change. A watch added while the machine is paused has its value at once,
  in the panel and in an agent's answer, where it showed a dash until the
  next step.
- Assembly IDE: the C64's raster counts an NTSC machine's lines, 263 of 65
  cycles, which is the clock it has; it counted a PAL machine's. D019 has
  bit 7 when the VIC is asking for an interrupt.
- Tape Converter: a file that is its format and holds no signal, such as
  a 24-bit WAV, is refused with the reason; it opened as a tape of nothing
  and converted to an empty file. Convert All makes no re-encodings of a
  tape that decoded to no bytes.
- Assembly IDE: the TRS-80's double-density disk controller reads and
  writes the side its latch selects; with side 1 selected it read side 0,
  and wrote over it. A write to a sector the track does not have ends in
  Record Not Found, where it was taken and dropped. A disk image that says
  it is write-protected (a JV3's byte after its table, a DMK's first) is
  not written to, and the controller says why.
- Tape Converter: the Dragon/CoCo encoding is the one those machines use,
  a cycle to a bit, each byte from its lowest bit and unframed, after 128
  bytes of 55H and a 3CH; it was the Kansas City encoding under another
  name. FSK tapes are read whatever the length of their leader: a UEF's
  data was lost after a carrier of an odd number of cycles.
- Assembly Converter: a line with no 8080 equivalent keeps its label and
  its comment; both went with the instruction, and jumps to the label
  named nothing.
- Assembly Converter: a string comes out as the assembler reads it back, a
  newline, a backslash or a quote in it escaped; it broke the line, or
  swallowed its own closing quote. An ALU instruction through IX or IY is
  reported as having no 8080 equivalent, where `AND (IX+5)` became
  `ANA (IX+5)`; and an 8085's RIM and SIM are reported on the way to a Z80.
- Tape Converter: an Apple II tape is the one the Monitor ROM reads. It
  goes from the header to the data by the sync bit, not by a byte of 16H,
  and its checksum starts from FFH; a tape a machine wrote is read by the
  same rule. A COSMAC VIP tape opens with four seconds of 0s, as the VIP's
  manual has it, so a first byte of 80H or more is no longer read a bit
  late.
- Assembly IDE: a saved state is the machine's memory, taken from and put
  back into the chips that hold it. Loading one wrote every address back
  through the bus: the disk controller's status became a command, the
  Apple I printed its last character again, and on the C64 the RAM under
  a ROM was neither saved nor restored. The cycle count is restored too.
- Assembly IDE: Step Over, Step Out and the BASIC step stop for a
  breakpoint by the rules a run does: its condition, a logpoint, a
  watchpoint. Continue runs on from a breakpoint a step ended on. Two
  breakpoints on one address both count.
- Assembly IDE: Step Out runs to the routine's return, where it stopped at
  the first pull off the stack; Step Over comes back from the call it is
  on, through recursion and past data put after the call; and either says
  so when it gives up. The execution log arrives while the machine runs
  with Track PC on, and before the pause a breakpoint or watchpoint makes.
- Assembly IDE: Machine Reset is the processor's reset on the KIM-1, the
  MPF-1 and the C64, where it was the NMI: the ST key, the MONI key and
  RESTORE. A reset while paused shows where the machine now is.
- Assembler: the 6800 takes the accumulator written after the mnemonic, as
  Motorola writes it (`NEG A`, `LDA A #5`, `STA B 0,X`), and refuses
  `INCA B`, which assembled as INCA. The Z80 refuses `SET 8,(IX+0)`, which
  assembled as `SET 0`; and BIT, SET, RES and the shifts at (IX+d) cost 20
  and 23 T-states where they cost 24 and 27.
- Assembly IDE: the memory view, watches, search and saved states look at
  a register without using up what is in it. A saved state on the Apple I
  took the key that was waiting, and a memory view on the C64's CIA took
  its interrupts. Twelve chips whose read changes something now have a
  look that does not.
- Assembly IDE: the C64's raster interrupt is held until the program
  acknowledges it at D019. A match while interrupts were off was lost, and
  a program waiting on D019 never saw one. The 6502's INC, DEC and shifts
  on memory write the old value before the new, as the NMOS part does,
  which is what makes `ASL $D019` an acknowledgement.
- Assembler: a macro call keeps its label (`START: PUSHALL`, and
  `LOOP PUSHALL` where a label needs no colon). A comment beside a call or
  a MACRO line is no part of its arguments or parameters, arguments are
  cut only at commas outside quotes and brackets, and a call with too few
  or too many arguments is an error where a missing one was a "0".
- Assembly IDE: a Level II BASIC program is stored as the ROM stores it. An
  apostrophe remark after a statement was `?SN ERROR` when run: it is now
  a colon, REM and the apostrophe's token, and ELSE has its colon. A
  program typed in small letters keeps them only in quotes, DATA and
  remarks; on the C64, which has none, not in quotes or DATA either. The
  Tape Converter lists such a program as the machine does.
- Assembler: a directive's arguments are read strictly. `ORG 8E00`, an
  address with its H forgotten, was 8, and is now an error that names it;
  `DEFB 10 20` was the one number 1020 cut to FCH, and is now an error
  that asks for a comma or an operator; `DEFM "HELL","O"+80H` ends in CFH,
  where it ended in 4FH and 80H.
- Assembler: DS, DEFS, FILL and RMB reserve 64 KB at most and not past
  FFFFH, and ALIGN takes 65536 at most. `DS 1000000000` hung the page.
- Disassembler: an 8080 or 8085 listing writes a number that starts with a
  letter with a zero before it (`JMP 0C000H`), so the exported file
  assembles again. An instruction the file ends inside is listed as its
  bytes, not filled out with zeros; and a file longer than 64 KB is listed
  as far as an address reaches, once, and the page says so.
- Tape Converter: a tape saved as a WAV keeps its last edge. A Spectrum,
  TRS-80 or Apple I tape saved as WAV and opened again came back a byte
  short or not at all.
- Tape Converter: an MSX CAS file's markers are no longer written onto the
  tape as eight bytes of data at the head of every block, and each file's
  header block gets the long leader, with silence before every block.
- Tape Converter: the BASIC tab no longer takes any bytes for a program.
  A word of text was "Detected: Commodore BASIC 2.0", with a listing of
  nonsense. A Microsoft BASIC program is now known by its chain of lines,
  and listed as far as the chain holds; BASICODE by its numbered lines.
- Tape Converter: a Spectrum TAP or TZX decodes to the program on it. Each
  block is read from its own pilot tone; the hex view and the BASIC listing
  showed the header and then garbage for every tape of more than one block,
  which is every tape SAVE writes.
- Assembly Converter: a Z80 `IN A,(C)` or `OUT (C),A`, whose port is in a
  register, is reported as having no 8080 instruction. It was converted to
  an IN or OUT of something called C.
- Assembly IDE: the SDK-85's 8155 answers as the chip does. Its first
  register reads as the status, not the last command; port C reads its pins
  while it is an input; and the timer starts on the command's order, counts,
  and raises the status's timer flag.
- Assembly IDE: the MPF-1 has its own memory map, 4K of ROM and RAM at
  1800H, where programs are loaded. It had the MPF-1 Plus's, ROM to 1FFFH:
  nothing a program stored where it ran was kept, a return address included.
- Tape Converter: an Atari CAS file is read as the format has it, chunks
  from its first byte. The reader started in the middle of the first
  chunk's header and misread most real files; it also took a record's gap
  for tens of milliseconds, and the fsk and turbo (pwm) chunks for
  something else.
- Disk Converter: a double-density disk converts to DMK, with each sector
  in its own density; the conversion was refused, and before that ran off
  the end of the image. A disk whose sectors are numbered from 1 no longer
  converts to an empty DMK.
- Assembly IDE: stepping a BASIC program a line at a time works. Every step
  used to run a million instructions and stop on "line -1": the cell it
  watches holds the current line's number, and was compared with addresses.
- Assembly IDE: a watchpoint stops the program for what the program does.
  The debugger's own reads (the memory view, the stack, the disassembly, a
  watch, a search) and its writes (a memory edit, a loaded program) set
  watchpoints off too, so with a read watchpoint in the memory view Continue
  stopped again before running an instruction.
- Assembly IDE: a memory edit on the C64 changes what the processor has at
  that address. An edit of $D020 went into the character ROM and the border
  stayed as it was; one under a banked-out BASIC or KERNAL patched the ROM.
- Assembly IDE: `NAME EQU value` and `NAME = value` define a name in every
  syntax, with or without a colon and wherever on the line they start. In
  the default syntax of the Intel and TRS-80 machines the first was an
  "Unknown instruction", and the second was read nowhere.
- Assembly IDE: Format Document no longer changes a program. It took the
  spaces out of strings (`DEFM "A  B"` lost one), ran a long label into its
  instruction (`MAINLOOPLDA`), and lost track of the comment after `AF'`.
- Assembly IDE: every row of CPU State can be edited. The 6800's ACCA and
  ACCB, the 8080's Flags, the Z80's alternate pairs and every flag were
  refused, and the Z80's C and H flags were written to registers C and H.
- Tape Converter: a CoCo or Dragon BASIC listing has its real line numbers
  (10 was listed as 2560), names its functions and its Extended, Disk and
  CoCo 3 statements (`PRINT CHR$(65)` was listed as `PRINT {ff}NEXT(65)`),
  and a Dragon program is listed with the Dragon's own tokens.
- Disassembler: a file loaded near the top of memory is read on round to
  0000, where those bytes were shown as 00 and the listing ran past the
  file's end; and a file that fills all 64 KB is listed, where it listed
  nothing.
- Assembly IDE and Tape Converter: a TZX tape's loops are played as many
  times as they say (they played once), and a tape with a block that is not
  read yet (a generalized data block, a Z-RLE CSW recording) is refused by
  name where the block used to be left out without a word. A UEF tape's
  defined data blocks are sent with the data bits, parity and stop bits they
  ask for (parity was never sent), and its 300 baud sections at 300 baud.
- Assembly IDE: switching machines empties the cassette deck, the floppy
  drives and the terminal. After TRS-80 to KIM-1 the deck still said Playing
  and the drives stayed loaded.
- Assembly IDE: a screen recording is stopped and saved when its panel goes
  away, is made as MP4 where the browser cannot make a WebM, and says so
  when the browser cannot record at all; the screenshot and record buttons
  say when there is no screen to capture. They used to do nothing.
- Tape Converter: Convert All stops when another tape is opened while it
  runs, where it went on against the new tape, and shows which conversion it
  is on.
- Assembly IDE: the shortcuts sheet is the one the character and binary
  editors use.
- Assembly IDE: watch expressions follow the processor. On a 6800 a word is
  read high byte first (`w$1000` and `w(IX)` came out byte-swapped), and `X`
  and `CC` name its index register and flags; on a 6502 `(SP)` reads the
  stack page, not zero page; and a logging breakpoint prints the 6502's
  stack pointer as the byte it is.
- Assembly IDE: the memory value editor shows and takes text in memory
  order on a big-endian processor ("AB" was shown as "BA"), and works on
  the machine's own bytes: a 16-bit edit of the last byte on show used to
  write 00 over the byte after it.
- Assembly IDE: the 8085 runs to its own clock. It took every instruction's
  T-states from the 8080's table; a third of them differ (register moves and
  increments are shorter, stack and 16-bit ones longer, a conditional jump
  not taken stops after 7), so delay loops on the SDK-85 and SBC-85 ran at
  8080 timing. The 8080's own XCHG takes 4 T-states, not 5.
- Assembly IDE: the 6502 steps past its unofficial opcodes by their true
  length. 77 of them were taken for one byte, so the operand of a two- or
  three-byte one ran as instructions of its own. The twelve JAM opcodes lock
  the processor up until it is reset, as they do on the chip.
- Assembly IDE: resetting a machine leaves its tape where it stood. The
  tape's clock was zeroed and its place was not, so it went silent for as
  long as it had already played, and a recording in progress was scrambled.
- Assembly IDE: `STX name,Y` and `STY name,X` assemble on the 6502 (they
  have only a zero-page form, and a name was refused), and on the 6800 an
  expression such as `STAA 4*64` gets the extended form where it used to be
  written as a direct address of 00.
- Disk Converter: a conversion says what it would lose before it is made. A
  second side, double density, sectors that are not 256 bytes and
  deleted-data marks were dropped without a word; each is now listed beside
  the format's button, and returned to an agent with the file. A JV1 is no
  longer written from a disk it cannot hold (it came out scrambled from a
  disk of 18 sectors a track), nor a DMK from more than 10 sectors a track;
  the button is disabled and says why. The format notes no longer claim the
  formats' fidelity for the converter.
- Assembly IDE: Apple I tapes are the Apple I's. The Apple 1 ACI encoding
  wrote a 1 as the 2 kHz cycle where the machine writes it as the 1 kHz one,
  and could not read its own tapes at all; a tape made here loaded into an
  Apple I with every bit inverted. The emulated cassette card toggled its
  output on half of its addresses only, so a tape the Apple I's own ROM
  wrote came out with half its header and part of its start bit missing.
  Both now match what the card's ROM writes and reads.
- Assembly IDE: a Commodore 64 reset starts from the KERNAL's reset vector
  whatever was banked in. With the KERNAL banked out it started from the RAM
  under it.
- Assembly Converter: Z80 loads through an address reach the 8080 as `LDA`,
  `STA`, `LHLD` and `SHLD`, with a number or a label; each used to become a
  "No 8080 equivalent" comment. `IN A,(0FEH)` and `OUT (10H),A` keep their
  port: they came out as port 0 and port 10 decimal.
- Disassembler: a binary with no extension in its name exports as that name
  with `.asm` added.
- Assembly IDE: the load address is read as the assembler reads a number:
  `0x4000`, `$4000`, `4000h`, or decimal. The field said "(hex)" and read
  decimal unless it began `0x`; anything else was dropped without a word and
  the program loaded at its origin, or at whatever digits the text began
  with. A load address that is not a number now stops the build and says so.
  A program loaded somewhere other than where it was assembled for says so
  too, as a warning of the build.
- Assembly IDE: the debugger's hex fields read hex one way. Breakpoint,
  watchpoint, go-to, memory address, register and search fields take `4000`,
  `0x4000`, `$4000` or `4000h`, and nothing else: `12zz` used to be 12H. An
  address field that cannot read what was typed says what it takes.
- Assembly IDE: Cancel in the ROM dialog goes back to the machine that was
  working. It only closed the dialog, on a machine that cannot boot, and the
  next page load put the dialog back up.
- Assembly IDE: a breakpoint mark in the Memory and Disassembly panels does
  what it offers. On a breakpoint set on a source line, "Remove" added a
  second breakpoint and the condition went nowhere; a breakpoint that was
  switched off was drawn as none and deleted by "Add". Switched-off
  breakpoints are drawn as such.
- Assembly IDE: on a small screen the strip of panels follows the panels.
  One added or hidden from the menus did not appear or go.
- Assembly IDE: a new JV3 disk keeps whole sectors. New Disk wrote a JV3
  whose entries said 128 bytes, so the second half of every sector a program
  saved was dropped; its entries say 256. New JV3 disks, and JV3 images from
  the Disk Converter, are no longer marked write-protected.
- Assembly IDE: DMK images are read and written as the format lays them
  out. A single-density track that holds every byte twice is read (it gave
  nonsense), a sector written into an image gets its CRC, and the Disk
  Converter's DMK output says it is single density, which is how it is laid
  out. Images the converter wrote before are still read.
- Assembly IDE: disks carry their CRCs. A DMK image written by the Disk
  Converter has the CRC after every ID field and after every sector's data,
  where it had zeros and nothing; the double-density controller's Read
  Address ends the ID field with its CRC.
- Assembly IDE: loads that fail say so. A machine whose config cannot be
  loaded (a chunk of the build, after a deploy or offline) raises a message
  instead of leaving the emulator empty; the list of machines shows the ones
  that did load; a failed example says so. The browser's ROM storage failing
  is reported once as "ROM storage unavailable", and a custom ROM that could
  not be removed stays marked as custom.
- Assembly IDE: the emulator answers every read it is asked, also when it has
  nothing to answer with. An agent's read on a page with no machine loaded
  waited two minutes and reported a timeout; it is told at once.
- Assembly IDE: `IF`, `IFDEF` and `IFNDEF` see what the program defined
  above them. `DEBUG EQU 1` and then `IF DEBUG` left the block out without a
  word, because only the machine's own symbols were looked at; such blocks
  assemble now. A condition that names something with no value yet, or is
  more than a number or a name, says so. Macros rename only their own local
  labels: `.FCB`, `.DFB` and `.EQ` in a macro body are directives again, and
  text in quotes is left as written.
- Assembly IDE: a Z80 indexed operand takes any displacement. `(IX+$10)`,
  `(IX+10H)` and `(IY+SPR_X)` were "Unknown instruction"; only a decimal
  number was understood. One that does not fit in -128 to 127 is refused by
  name instead of as an unknown instruction.
- Assembly IDE: BASIC keywords run up against a number are crunched -
  `GOTO100`, `THEN20`, `TO10` - and a DATA statement's items are stored as
  typed, so `DATA ON,TO` reads back as words. A keyword followed by a letter
  is still left alone, so names such as FOREST stay names.
- Assembly IDE: Commodore tapes decode. A TAP byte is a whole cycle of the
  read line, from one falling edge to the next, and was read as a single
  edge, which doubled every pulse; real TAP files decoded to nothing. The
  C64 encoding writes whole cycles of 352, 512 and 672 microseconds, where
  it wrote half of each.
- Assembly IDE: the Altair 8800's and the IMSAI 8080's front panels work.
  The switches set the machine's sixteen switches and stand where it has
  them; EXAMINE, DEPOSIT and their NEXT forms, RUN, STOP, SINGLE STEP and
  RESET do what they do on the machine; the lamps show the program counter
  and the byte there while it is stopped, and what a program last put out
  at port FF while it runs. Nothing on either panel was connected. A
  program reads the left-hand eight switches at port FF. Agents work the
  panel through `ide_type_keys` (`switches`, and the control switches in
  `keys`). Both examples step slowly enough to watch.
- Assembly IDE: Reset reaches the monitor on the KIM-1 and the SWTPC 6800.
  Each monitor ROM answers at the top of memory as on the board, where the
  CPU reads its vectors; nothing did, so Reset, NMI, IRQ and BRK went to
  FFFF. Both also get the RAM their monitor keeps its stack and variables
  in (1780-17FF on the KIM-1, A000-A07F on the SWTPC).
- Assembly IDE: the 6530's timer counts as the chip does. It keeps counting
  after it runs out, and a timer loaded to interrupt (registers C-F) is
  loaded; before, such a write did nothing.
- Assembly IDE: a running machine no longer takes the keys typed elsewhere
  on the page. A name typed into Save As or a breakpoint's condition arrived
  with letters missing; keys in a field, a dialog or an open menu stay there,
  Space and Enter press a button reached with Tab, and Tab always moves the
  focus - out of the terminal too, where Ctrl+I sends the machine its tab.
- Assembly IDE: a hex number that begins 0B is the number its H says it
  is. `DB 0B0H`, `EQU 0B0H` and `ORG 0B000H` were read as the binary number
  0B0 and assembled as zero, with no word of it. `0b12` is an error now
  instead of 1. `//` opens a comment in the two syntaxes that declare it.
- Assembly IDE: a WAV recording whose data chunk says the wrong size - cut
  short, or written by a recorder that left 0 or FFFFFFFFH there - is read
  to the end of the file instead of decoding to no audio.
- Assembly IDE: the floppy controller steps with the update flag. Step,
  Step In and Step Out written as 30H, 50H and 70H matched no command, so
  the head never moved; and the track register counts the step now rather
  than being handed the head's position.
- Assembly IDE: the KIM-1's, the MPF-1's and the ET-3400's displays light.
  Their six digits show what a program puts on them - scanned through the
  6530 at $1740 on the KIM-1 and through ports B and C of the 8255 on the
  MPF-1, written a segment at a time to the latches at $C110-$C16F on the
  ET-3400 - as each monitor does, and each machine's example counts on the
  real display. No digit ever lit.
- Assembly IDE: the SDK-85 is laid out as the board is. The 8155's RAM is
  all of 2000H-20FFH, where programs load - its registers sat on the first
  six bytes of every program and are I/O ports 20H-25H now; the 8279 is in
  memory at 1800H and 1900H instead of on every I/O port; its display
  shows what is written to it; and the keypad's GO, SINGLE STEP, EXAM REG,
  NEXT and EXEC send the codes the monitor knows them by. The key drawn as
  "." is RESET, and the one drawn as "," is gone: the board has neither.
  The example writes HELLO.
- Assembly IDE: the assembler says when it assembled something other than
  what was written, as warnings that do not stop the build: a value cut to
  fit a byte or a word (`LD A,300` loads 44), a label defined twice, a line
  it did not understand, text left over after a statement, a string with no
  closing quote and a character that is no part of the language. The build
  toast and the agent's build summary count warnings apart from errors
  (`warningCount`).
- Assembly IDE: the Commodore 64's screen shows what is in screen memory,
  with the border and background a program sets. It was drawn from nothing.
- Assembly IDE: `?` opens the shortcuts sheet only where it is not a
  character on its way somewhere. In a field, in the terminal and while a
  machine with a keyboard runs it is typed - it never reached a running
  TRS-80, where it is PRINT. It closes the open sheet too.
- Assembly IDE: a breakpoint set on a line after a build stops the machine.
  It had no address until the next build and was never armed. Run to Cursor
  takes its breakpoint away again at the next stop, and the editor's gutter
  sets no assembly breakpoint on a BASIC program.
- Assembly IDE: the stack panel and the agent's stack dump start at the top
  of the stack on a 6502 and a 6800. A 6502's was read out of the zero page,
  and a 6800's a byte too low.
- Assembly IDE: a breakpoint condition written with `==`, as the panel, the
  agent tool and the README write it, is understood. It never fired.
- Assembly Converter and Tape Converter: Copy says that it copied, or why it
  could not. Neither page showed the message.
- Assembly IDE: a character set chosen from a bank whose file is not in
  `/roms` no longer blanks the screen. The machine's own set is drawn, and
  the missing file is named once.
- Assembly IDE: the KIM-1's, the MPF-1's and the ET-3400's keypads reach
  the machine. The KIM-1's 21 matrix keys are read through the 6530 at
  $1740 as the monitor scans them, and RS and ST reset and interrupt the
  CPU; the MPF-1's 32 are read through the 8255, which is now at I/O ports
  00-03 where the board has it, with USER KEY, MONI and RS on their own
  lines; the ET-3400's 16 are read at $C003, $C005 and $C006, with RESET on
  the reset line. Nothing a key did got there before. **Changed:** the
  ET-3400 no longer has a PIA at $C000, which the board never had.
- Assembly IDE: the C64's keyboard reaches the machine. CIA 1 reads the
  8 by 8 key matrix as the KERNAL scans it, and host keys go by the C64's
  own key map; they went by the TRS-80's, to a chip that took no key.
- Assembly IDE: the trainers' on-screen keypads press keys. The buttons on
  the KIM-1, MPF-1, ET-3400 and SDK-85 were drawn and connected to nothing.
  The MPF-1's keypad gains the keys it lacked (ADDR, DATA, PC, REG, CBR,
  SBR, INS, DEL, MOVE, RELA, RS), the ET-3400's seventeenth key is RESET,
  as on the board, and its rows no longer run into one another. An agent
  presses any of these keys by its label, with `keys` in `ide_type_keys`.
- Assembly IDE: a key pressed on the Apple I, or on any machine but the TRS-80
  with its Expansion Interface, no longer sends the CPU through its NMI
  vector as well as latching the key.
- Assembly IDE: Reset works on the Altair, the IMSAI, the SDK-85, the SBC-85,
  the ET-3400 and the SWTPC, whose processors have no NMI for it: it resets
  the CPU. The button did nothing there.
- Assembly IDE: Step Over on a 6502 stops after a JSR instead of running on.
- Assembly IDE: the SDK-85 and SBC-85 assemble RIM and SIM. They have a
  syntax of their own, `i8085-intel`, which a stored setting or an agent
  naming `i8080-intel` for those two boards is moved to or pointed at.
- Assembly IDE: a disk image named `.dsk` is read as what it holds - JV1,
  JV3 or DMK - in the drive and in the disk converter. It was read as DMK
  whatever it was.
- Assembly IDE: in the Motorola, Motorola AS, EDTASM and Merlin syntaxes a
  star multiplies, and alone in a value's place it is the current address,
  so `LDAA #4*8` loads 32 and `BRA *` branches to itself. A star was a
  comment wherever it stood, and `LDAA #4*8` assembled as `LDAA #4` without
  a word. **Changed:** a star still opens a comment at the start of a line,
  but a comment after an instruction now needs a semicolon.
- Assembly IDE: a symbol used before the line that defines it has its real
  value in `EQU`, in a reserved size and in `ORG`. `COUNT: EQU TEND-TABLE`
  above its table assembled as zero and reported success; a `DS SIZE` above
  `SIZE` left every later label at one address in the symbol table and
  another in the program. Symbols defined from each other are now an error
  that names them.
- Assembly IDE: a program with more than one `ORG` assembles and loads each
  stretch of code at the address it declares. It used to come out as one run
  of bytes at the last `ORG`, so a vector at `$FFFE` landed straight after
  the code and the code itself at the vector's address. The listing shows
  every line's own bytes, the binary download is the image from the lowest
  address to the highest, a load address other than the origin moves every
  segment alike, and the agent's build summary says where each segment went.
- Assembly IDE: a TRS-80 `.cas` tape loads into the cassette deck. The deck
  went by the file's extension, which Atari and MSX tapes share, so every
  TRS-80 tape - the IDE's own recordings included - was given to the Atari
  reader and refused. A recording is now written as other emulators expect
  it, with the leader and sync byte before the data, and a file that brings
  its own leader is played as it is instead of behind a second one. The
  file picker no longer offers `.t64`, which nothing reads.

### Phase 5 - Logic, GAL, KiCad and corpus correctness

- KiCad Viewer: a shape of very many outlines is drawn as its file
  winds them, so a crafted board cannot stall the page while its fills
  are prepared.
- KiCad Viewer: a pad takes the mask and paste margins of its footprint
  where it has none of its own, before the board's. A custom pad is
  grown by its margin on the mask and paste layers, where it was drawn
  at copper size. A round rectangle whose two paste margins differ keeps
  its resized height: a 2 x 1 mm pad with +10% paste was drawn 1.6 mm
  tall, and is 1.2 mm. Held to KiCad 9's own plots of the same pads.
- KiCad Viewer: a symbol or a footprint is picked over the whole of an
  arc in its outline, and a round footprint is picked whole however it
  is turned. At 45 degrees its box had no height.
- KiCad Viewer and Character ROM Editor: a project or a character set
  that is locked in Files is not offered for renaming or deleting. Its
  card shows both disabled, with where to unlock it, and an agent's call
  is refused before anything is asked. Before, the library asked
  "Delete?" and failed after the answer, and of several selected it
  deleted the ones before the locked one.
- KiCad Viewer: shapes that overlap are filled where they overlap. The
  body of every OR gate on a sheet, which is two filled arcs, was drawn
  with a hole where the two meet, and a custom pad's parts cancelled
  each other the same way.
- KiCad Viewer: a table whose column count is no whole number is not
  read, and is not drawn. Such a file stopped its sheet from showing.
- Logic Simulator: a box, an image or a text frame shrunk past its
  minimum from its west or north handle stops there. Its far edge slid
  along with the mouse.
- Logic Simulator: a truth table an agent asks for is run a row at a
  time, as the panel runs it, and no longer holds the page for the whole
  table: 256 rows could take 256,000 ticks in one go. One table is run
  at a time on a sheet; a second is refused until the first is done.
- Logic Simulator: a truth-table row's settle time is the ticks it took,
  without the 50 idle ticks it waits to be sure, so a gate reads 0 and
  not 50. A bus that toggles is seen as oscillating, where its row ran
  to the timeout.
- Logic Simulator: a device that has failed drives its bus Invalid on
  every line. Past a splitter the lines read as floating.
- Logic Simulator: a clock keeps its period whatever its duty cycle. A
  period of 2 at 75% ran as 3 ticks, and any period at 100% ran a tick
  long.
- Logic Simulator: a constant's value is kept to the bits it has, so its
  body shows what its pins drive. At 4 bits a value of 200 read 0xC8
  over pins driving 8, and narrowing a constant could turn 0000 into
  1111.
- Logic Simulator: a Reference Point's bus is as wide as its Bus Width.
  A file that gave the width without naming the lines got a bus of one
  line, and its wire was a width mismatch.
- Logic Simulator: a file is checked against the devices it will build.
  A ROM or RAM written without its data width was read as having eight
  data pins and built with four; a pin called toString or constructor
  passed for a real one, in a file and in an agent's call; and an id or
  a counter too large to count on from made every new wire replace the
  last. All three are refused on open, with the reason.
- Logic Simulator: a circuit seeded from its connections draws one wire
  between two pins that go both ways, where it drew two on top of one
  another.
- Logic Simulator: pin options for several selected devices are offered
  for the pins all of them have. With a 4-input and a 2-input gate
  selected, which pins were listed went by the order they were selected
  in, and an option could be stored on a pin a gate does not have.
- Logic Simulator: clicking inside a text that is being edited on the
  sheet moves the caret. It dropped the selection, and dragging across
  the text drew a selection rectangle.
- Logic Simulator: the preview of an ellipse and of an image frame is
  the shape that is created when the mouse comes up.
- Logic Simulator: a picture for an image frame can be up to 16 MB, the
  limit an agent's call already had, and a larger one is refused with
  both sizes named. A frame's picture no longer slows every change to
  the sheet: with a 5 MB photo, each one took about 58 ms longer.
- Logic Simulator: the ghost of a ROM or a RAM being placed shows the
  four data pins the placed device has, where it showed eight.
- Logic Simulator: an export made with a wire or a junction selected no
  longer has the selection's glow in it.
- Logic Simulator: seven decade counters (74LS160, 162, 168, 176, 190,
  192, 196) show a preset past 9 as it was loaded and count on from it
  as their data sheets' state diagrams have it. A preset of 12 showed 9
  on five of them and 2 on a sixth. The carry of the 168, 190 and 192 is
  given at 11, 13 and 15 as well, as on the parts.
- Logic Simulator: the 74LS180 puts both outputs HIGH with both parity
  inputs LOW, and both LOW with both HIGH. It had the two the other way
  round.
- Logic Simulator: the 74LS46, 47 and 48 draw the 6 and the 9 without
  tails and the 74LS247 with them, and all six decoders light the same
  segments for 10 to 15. The 46 and the 47 had disagreed on four of
  those.
- Logic Simulator: seven 74xx parts take an Invalid clear, preset or
  output enable for released, as the other parts do. The 74LS71 cleared
  and the 74LS72 preset on a conflict, the 74LS122, 123 and 221 cut
  their pulse short, and the 74LS373 and 374 drove their outputs.
- Logic Simulator: 22 of the 74xx gates pass an Invalid input on to the
  output it decides, as the 74LS00 and its like did. A conflict on an
  input of a 74LS05, a 74LS132 or a 74LS38 came out as a clean level.
- Logic Simulator: a change to a device's settings or to a pin's options
  reaches its pins at the next tick. A constant kept driving its old
  value in Debug, and an input made inverting kept reading the old
  level, until Reset.
- Logic Simulator: a wire between two buses of different widths is still
  in the circuit, and still reported, after Save and Open. It was dropped
  on Open with nothing said, though the sheet went on drawing it.
- Logic Simulator: Escape cancels a sniffer rename in the Digital
  Analyzer. It committed the name it should have thrown away.
- Logic Simulator: the export dialog no longer shows the failure of an
  earlier visit; the Items list does not open a new sheet's device
  because the last sheet's device of that id was open; and the tick log
  does not open a tick of a new run for the same reason.
- Logic Simulator: the arc "Fill %" slider keeps the arc's start angle,
  and shows the span of an arc that runs through 0 instead of a negative
  figure.
- Logic Simulator: open-collector 74xx outputs wired together no longer
  raise a "driven by several outputs" warning. The wired-AND is what
  those parts are for.
- Logic Simulator: the selection brackets, the rubber band and the export
  frame sit where a device turned 90 or 270 degrees is drawn. They were
  off to one side by half the difference of its width and height.
- Logic Simulator: a file whose decoration holds the wrong kind of value
  is refused with a message. A text that was not text opened and then
  took the whole editor down.
- Logic Simulator: a wire drawn by hand ends on its pins. It stopped 2 to
  5 short of pins that are off the grid, which every two-input gate has;
  a dragged segment no longer pulls the wire's ends off their pins; and
  a junction put on an off-grid stretch sits on the wire.
- Logic Simulator: moving a device keeps a wire of five or more points in
  straight stretches. The stretch at the pin ran askew.
- Logic Simulator: two bus pins that name their lines differently are
  matched by position, the first line to the first, with the
  `BUS_SIGNAL_MISMATCH` warning. A splitter on a renamed maker's bus read
  High-Z on every output. Sheets with such a pair behave differently now.
- Logic Simulator: a bus line cannot take a name another line has, nor
  BUS on a Bus Maker or Splitter. Either made one pin of two; the
  Properties panel marks the name and does not take it, and the agent's
  configure tool refuses it. Widening a bus gives each new line a name
  no line has.
- Logic Simulator: a new warning, `BUS_SIGNAL_MISMATCH`, when two bus
  pins wired together name their lines differently. A maker whose lines
  were renamed left every output of its splitter High-Z, with no word of
  why.
- Logic Simulator: a property field that is only focused and left no
  longer marks the sheet unsaved. Every blur committed what the field
  showed, typed in or not.
- Logic Simulator: patterned fills are painted in Chrome and Firefox. The
  pattern's id held the colour percent-encoded, which those browsers
  decode before they look the id up, and the shape stayed unfilled.
- Logic Simulator: property text fields show the text as it is stored.
  They were styled upper case, so two Reference Points named clk and CLK,
  which are different nets, read the same in the panel.
- Logic Simulator: resizing a rotated or flipped decoration moves the
  handle that is dragged and keeps the opposite side in place. On a box
  turned a quarter the handle at the bottom did nothing when dragged
  down, and on a flipped one the wrong edge moved.
- Logic Simulator: Shift, Ctrl and the Multi-Select mode work on every
  kind of item. A click with Shift adds a decoration, a wire or a
  junction to the selection, Ctrl or Cmd takes it out, and Multi-Select
  toggles it; decorations did Shift alone, and wires and junctions
  replaced the selection. A Shift-click or a rubber band on devices no
  longer drops the selected decorations. Selected wires and junctions
  are drawn as selected among several. Shift-click in the Items list
  selects the whole range, where it selected the two ends. Duplicate is
  offered for several decorations.
- Logic Simulator: a drag let go of outside the canvas ends there. A
  device, a shape, a wire segment or a rubber band let go of over a panel
  or the toolbar went on following the pointer when it came back.
- Logic Simulator: Add Device and the drawing tools work from the Pan
  mouse mode. Choosing one goes back to Select, where the click that
  finishes it is heard; picking Pan puts the tool away.
- Logic Simulator: a PDF export with "Fit to Content" keeps a drawing
  taller than it is wide on its page. Most of it fell off the page.
- Logic Simulator: the brackets around a selected device follow it when a
  setting changes its size, such as a gate given more inputs.
- Logic Simulator: 47 of the 74xx decoders, multiplexers, buffers,
  adders and comparators pass an Invalid input on to the outputs it
  decides, as their siblings did. They took a conflict on an input for
  LOW, or inverted it into HIGH, and put out clean levels.
- Logic Simulator: six more 74xx parts follow their data sheets. The
  74LS92's second section divides by three and then by two, so QD is the
  square wave at a twelfth of the clock. The 74LS97 passes as many of
  every 64 clocks to Z as its rate says, spread through the cycle; it
  gave one long pulse a cycle. The 74LS137's latch enable is active-low:
  low lets the address through, high holds it. The 74LS47's unlit
  segments, the 74LS45's unselected outputs and the 74LS181's A=B are
  open-collector and let go where they drove HIGH. Sheets that use these
  parts behave differently now.
- Logic Simulator: ten 74xx parts follow their data sheets' function
  tables where they did not. The 74LS121, 122 and 123 start a pulse when
  their trigger gate opens, whichever input opens it: one A low is
  enough on the 121 and 122, both B inputs must be high on the 122, and
  the 122 and 123 trigger on clear rising. The 74LS279's two-input
  latches set when either S is low. The 74LS74, 76, 109, 112 and 114
  drive both outputs HIGH while preset and clear are both low. The
  74LS91 shifts in A AND B, where it shifted in their NAND, and has its
  complement output QHB. Sheets that use these parts behave differently
  now.
- Logic Simulator: twenty-three 74xx catalogue demos can show what
  their part does. In seventeen the switch changed nothing, because its
  other side was open, or was VCC on an input that reads HIGH when open
  anyway; it is ground now (74LS06, 74, 75, 100, 116, 125, 126, 157,
  164, 165, 245, 257, 259, 279, 373, 375, 595). In seven an LED sat on
  an open-collector output with no pull-up that reached it and went dark
  where the part means HIGH; each has a pull-up on its input (74LS06,
  17, 170, 189, 289, 685, 689).
- Logic Simulator: the Digital Analyzer draws each sample under the tick
  it was taken at. A sniffer added after others had run was drawn from
  the left edge, its first sample under their first.
- Logic Simulator: a sniffer, the truth table and the agent's signal
  reads show a conflict between drivers as Invalid (X in the table,
  amber in the analyzer, `?` to an agent) where they showed High-Z, and
  read a pin that is both an input and an output (a Reference Point, a
  switch, a pull resistor, a transceiver) where they always showed
  High-Z.
- Logic Simulator: four ways a saved sheet came to be refused on Open
  are closed. A deleted device or decoration leaves its group, and a
  group left with one member is dropped. A wire finished on the pin or
  junction it started from is not drawn; it was stored with one point
  and the pin connected to itself. A file with an image frame that has
  no picture yet opens. A file that is refused over a decoration says
  which of three things is wrong: an unknown type, missing geometry, or
  an image that is not stored in the file.
- Logic Simulator: duplicating or pasting several decorations makes a
  copy of each. All copies took one id and one was left. A pasted
  decoration lands a step away from its original with every paste; it
  landed exactly on it.
- Logic Simulator: a net drawn through more than one junction is one
  net. Tapping a junction's branch for a third input put a second
  junction on it that joined its inputs to no output, so the new input
  was driven by nothing. Deleting a wire or a junction now disconnects
  exactly the pins that nothing on the sheet joins any more: the far
  side of a net when the link to it goes, and no pair that another wire
  still joins.
- Logic Simulator: cutting a wire that ends on a junction, or joining
  two wires where one does, leaves that junction listing the wires that
  exist. It went on listing the old wire, and the saved file would not
  open.
- Logic Simulator: eleven catalogue demos do what their captions say.
  The D, JK and T flip-flops, the counter, the shift register, the FIFO,
  the stack and the edge detector are clocked by a push button that
  drove nothing when released, so a click never clocked them; each
  button's net now has a pull-down. The RAM demo's two banks of switches
  are wired to the address and data inputs and a button pulses WE. The
  2-to-1 MUX's SEL is pulled LOW while its switch is open. The gated D
  latch has toggles on D and EN.
- Logic Simulator: an image frame with no picture in it yet survives
  Undo, Redo, Save and Open; it vanished at the next undo and was not in
  the saved file. A file chosen as its picture that is no image is
  refused with a message instead of becoming a broken picture.
- Logic Simulator: every pin of every device can be picked with the
  mouse. The BCD decoder's decimal point lay on segment g, two of the
  RAM's data inputs lay two pixels from address inputs, and the
  counter's carry output shadowed its last count output at 6 and 7 bits.
  The RAM's data inputs now sit below its address inputs in a taller
  body, the decimal point one row below g, and the carry output a row
  below the last count. Wires already drawn to a pin that moved keep
  their old end until the device is next moved.
- Logic Simulator: wires and junctions show their level in Debug, where
  every one of them was the yellow of a conflict, and a wire shows the
  level of its net whichever way it was drawn. A wire begun at an input,
  the far half of a wire split by a junction and a branch out of a
  junction were all High-Z blue in Run.
- Logic Simulator: "add point" on a curve puts the anchor under the
  pointer on a sheet that is zoomed or panned and on a curve that is
  turned or flipped, and a resize no longer jumps by the zoom and the
  pan on its first move.
- Logic Simulator: Run in the Sheet Test panel goes through the script
  and stops when it is done. It repeated its first tick for ever.
- Logic Simulator: Undo, Redo, New, Open and a change of mode end the
  gesture in progress. A wire begun at a device that Undo then took
  away was added on the next click, and the file saved after that
  would not open.
- Logic Simulator: a click on a pin's own stub starts a wire from the
  pin, and in Debug highlights it for a sniffer. It selected the device
  in Edit and did nothing in Debug; only a click just beside the pin
  worked.
- Logic Simulator: the 74LS181's carry out is right when it subtracts
  (A minus B with nothing borrowed reported a borrow), and the
  74LS381's is no longer HIGH for every subtraction.
- Logic Simulator: the 74LS248 and the 74LS49 drive their segments
  active-high, as their data sheets have it; both drove them as the
  active-low parts do. The 49's outputs are open collectors: a lit
  segment is released, and its demo has the pull-ups it needs.
- Logic Simulator: the demos of the 74LS46, 47, 49, 247 and 248 show
  the digit that is set. The display was dark or showed the inverse.
- Logic Simulator: the 74LS07 buffers. It inverted, which is the
  74LS06: a HIGH through it and a pull-up read LOW.
- Logic Simulator: the 74LS168's ripple carry is active-low, as its
  enables are, and its demo counts (the enables were tied to VCC).
- Logic Simulator: the 74LS191's ripple clock and the 74LS192's carry
  and borrow repeat the low part of the clock, so the next stage steps
  as the count rolls over. They pulsed half a period early: two 192s
  read 19 between 09 and 10. The 191's MAX/MIN shows the terminal count
  whether or not the counter is enabled.
- Logic Simulator: the 74LS595's serial input enters at QA (its outputs
  were mirrored, so QH and QH' disagreed), and with its two clocks tied
  together the outputs are one pulse behind the shift register.
- Logic Simulator: the 74LS299, 74LS323, 74LS199, 74LS178 and 74LS179
  shift from their first stage. The serial bit entered at the far end
  and moved back. Sheets that use these parts read differently now.
- GAL Assembler: the editor marks the errors of the source it opens with.
  A stored source is compiled before the editor has loaded, and its
  errors got no squiggle until the next edit.
- GAL Assembler: the Internals drawing wires only an output's own terms
  into its OR gate. Its enable (and on the GAL20RA10 its clock, reset and
  preset) leaves the array by a marked stub; a registered output with an
  enable equation shows its EN; the dashed lines between macrocells sit
  where the macrocells begin (one lay on the array's top edge and none
  divided the last two), and the GAL22V10's SP row is set apart.
- GAL Assembler: the editor colours keywords and suffixes in any case, as
  the compiler reads them, and the text after DESCRIPTION as prose; a
  half-typed suffix (`Y.CL`) completes to suffixes, not pin names.
- GAL Assembler: the Internals view fits itself again when a design for
  another device is loaded; `/Y = GND` is reported as `Y = 1`.
- Catalogue: a section confirmed with `npm run confirm:component` stays
  confirmed. The corpus merge ran after the confirmation was carried
  forward and wrote over it, stamp and content, on the next
  `generate:catalog`; a confirmed pinout is no longer listed as a
  conflict either. Nothing is confirmed yet, so no entry changes.
- `npm run check:datasheets` runs. It crashed on a generated file that is
  no list of entries before it had probed a link. It reads the catalogue
  through the generator's own readers now, prints why it stopped rather
  than a stack trace, and refuses a `--limit` that is not a whole number.
- Corpus importer: every query states its order and every sort is by code
  unit, so the committed output no longer depends on the machine's locale
  or on SQLite's query plan. The output is unchanged.
- `npm run schematics:note` checks that the note can be saved before it
  copies a picture into the project: a note refused for its id had
  already overwritten the committed picture of the note that held it. A
  picture has to be a .png, .jpg, .jpeg or .webp, and replacing a note
  takes away the picture it no longer names, if it is one this command
  wrote (images/<id>.<kind>): a path from the stored file is not followed
  anywhere else.
- GAL Assembler: slips in a source are reported as what they are, where
  they are. A "/" with no name after it is error 3 and one in the middle
  of a name error 10 (both were "unknown pin" or a missing "=" at the end
  of the line, and in the pin rows one error for every pin after it); two
  pins with nothing between them are error 49; a "." with no suffix says
  a suffix is expected; `Y.E = A + B` is error 29, not 30; a pin named
  twice is marked at the second name. A letter the language does not have
  is reported, where it was dropped and the rest compiled as some other
  design ("ÄB" was the pin B); a no-break space is still a space.
- GAL Assembler: a file that cannot be read says so when opened; Copy on
  the JEDEC tab says "Copy Failed" when nothing was copied; a fault in
  the parser itself is reported as an internal error, where the page
  showed a failed compile with no errors under it.
- GAL Assembler: suggestions and hovers in the editor are no longer shown
  once more for every return to the page, and pin-name suggestions come
  from the design on screen.
- GAL Assembler: the Fuse Table says what each macrocell is configured as
  and an output's polarity. The Chip Diagram's legend explains every kind
  of pin it draws (OE and NC were missing), and the diagram and the
  Internals view draw GND in one colour.
- GAL Assembler: an output with an enable equation is burned with its
  product terms. A control equation (.E, .CLK, .ARST, .APRST) cleared
  every row after its own in the macrocell, which erased the output's
  terms, so every tristate output with an enable was constant false; on
  the GAL20RA10 a .CLK equation erased the reset, preset and output rows.
  **JEDEC files made for such designs were wrong and should be made
  again.** Four recorded goldens held the fault and are re-recorded.
- GAL Assembler: a registered output in mode 3 of the GAL16V8 and GAL20V8
  takes eight product terms, as the part does; the eighth was refused.
- GAL Assembler: the signature line is free text. One that was no legal
  pin name ("Counter16", "4-bit") failed the compile, a space in one was
  dropped and a semicolon cut it short.
- GAL Assembler: AR and SP are reserved only on the GAL22V10. On other
  chips a pin may be named AR or SP and its equation is burned; it
  compiled and was then left out. A second AR or SP equation on the
  GAL22V10 is an error (40), where it replaced the first.
- GAL Assembler: the Internals view and `gal_get_output` no longer OR an
  output's enable (or its clock, reset and preset) into its equation, and
  report `Y = VCC` as 1 rather than 0. Each active row says what it is: a
  control row is titled as one, and agents get its `role`.
- KiCad Viewer: a label that names its sheet is netlisted as it is drawn.
  The netlist expanded the project's text variables only, so a global
  label "${SHEETNAME}_CLK" on a sheet placed twice was one net named as
  written; the sheet's name, path, page and title block are expanded now.
  The date and KiCad's version are not, so a bundle stays byte-stable.
- KiCad Viewer: a project file that links to a hosted project the site no
  longer has says so, where it pointed at a page that is not there; and
  an import cancelled, or left, just as it finishes or while it is being
  saved no longer opens the viewer.
- KiCad Viewer: files that begin with a UTF-8 byte-order mark import.
- KiCad Viewer: two bus groups of one name that nothing stronger names
  are numbered apart on the group's own name (DATA_1{A B}, with members
  DATA_1.A); a piece of the sheet path was spliced in ("DATA_1A{A B}").
- KiCad Viewer: a note's or capture's anchor that the design no longer
  has is shown as one that cannot be followed, with the reason, where a
  click on it did nothing.
- KiCad Viewer: a project whose name has no ASCII letter or digit imports
  (it had no id and failed); either of two projects that share a folder
  imports (both failed); and a .KICAD_PRO in capitals is no longer offered
  as a choice that could only fail.
- KiCad Viewer: the import page says why nothing can be imported when this
  browser's files cannot be opened, and answers a drop with the same
  reason. It showed two disabled buttons and let a drop vanish. A drop is
  ignored while an import runs, starting an import ends the one running,
  and the same file can be chosen twice in a row.
- KiCad Viewer: a sheet kept in a folder finds the sheets beside it. Sheet
  files were all looked up from the top of the project, so a nested
  sheet's own sub-sheets went missing; a file reached by two spellings of
  its path is one sheet. A sheet with an empty file name no longer stops
  the site's importer.
- KiCad Viewer: the sheets of a KiCad 6 project keep their page numbers
  and are listed in page order. Every sheet but the root had none.
- KiCad Viewer: built-in projects cannot be selected, since only imports
  can be deleted; selecting one made the bulk delete fail part-way. A
  project's name may take two lines on its card and is there in full as a
  tooltip (two boards were cut to the same text), and the card's summary
  is readable in the light theme.
- Logic Simulator: a wire from a device's output back to its own input
  keeps both ends on their pins when the device is dragged, rotated,
  aligned or given more pins. The second end stayed where the pin had been.
- Logic Simulator: updates lost at the simulation queue's 10,000-item
  limit are counted and stay reported until the simulation is reset. The
  only sign was an "unsettled" warning that went away with the next tick.
- Logic Simulator: the device test runner applies an Invalid input a case
  gives, and fails a device whose compute threw. No device fails for it.
- Logic Simulator: a file whose device ids have a hyphen in them (U1-A) is
  refused, with the reason and a name to use instead. Such a device was
  read as the one before the hyphen, so deleting U1 took U1-A's wires. A
  hand-made file with such ids opened before and no longer does; ids
  without a hyphen (U1, IC_2) still open.
- Logic Simulator: the 74LS167's demo counts. Its SET9 input was left
  open, which a TTL input reads as HIGH, and held the count at 9; it is
  tied low. Its test cases drive SET9 too, and the part leaves the
  known-failing list. The model itself was not checked against a data
  sheet, none being to hand.
- Logic Simulator: the 74LS198 shifts the way its mode says. Shift right
  takes DSR in at Q0 and moves data toward Q7, and shift left takes DSL in
  at Q7; the two had each other's direction. It leaves the known-failing
  list.
- Logic Simulator: the 74LS196 and 74LS197 have a B data input of their
  own, and A, B, C and D load QA, QB, QC and QD. They had one "AB" pin for
  both, C loaded QB, D loaded QC and QD could not be loaded. AB is the A
  input and keeps its name, so saved sheets still open; a sheet that
  loads one of these parts now reads QB from B, which floats HIGH until it
  is wired. The 74LS197 leaves the known-failing list.
- Logic Simulator: the 74LS165 passes its own test cases and leaves the
  known-failing list. Its model was right and one case was not (a bit
  loaded at A cannot reach QH in two clocks). Its two clock inputs now
  share one gate, as on the part: CLK INH clocks the register while CLK is
  held low, where only CLK did.
- Logic Simulator: deleting several devices at once takes a junction they
  met at with them when it is left on one wire. It was left standing, and
  saved with the file.
- Logic Simulator: a file that names "toString", "constructor" or another
  name every object answers to as a device type is told the type is
  unknown. It was read as a device.
- Logic Simulator: a bus input that loses its last wire reads as a bus of
  floating lines, as it does after a reset, and no longer as one floating
  value. An Invalid line on a bus stays Invalid through the wire and the
  bus splitter, where it became a floating line.
- Logic Simulator: a sub-sheet no longer turns an input its parent could
  not decide into a clean LOW; Invalid goes in as Invalid (High-Z and an
  unwired pin still read LOW). Two sheet ports with one label are a sheet
  that cannot be read, where the second silently replaced the first. A
  device that faults inside a sub-sheet, or a sub-sheet that does not
  settle, is a warning on the device that stands for the sheet, at any
  depth of nesting.
- Logic Simulator: an agent can set a config key only to what the
  Properties panel could. A percentage is stored as its fraction from 0 to
  1 and a list of names as a list, where both were stored as text (a file
  that would not reopen, and a bus of one signal a character). A number
  outside its field's range, a name the panel's field would refuse, a list
  of the wrong length and a read-only key are refused with the reason, and
  nothing in the call is applied.
- Logic Simulator: a ROM whose contents are written with separators reads
  one value to an address at any data width. "0 1 2 3" at 8 data bits read
  01 and 23. A value wider than the data width keeps its low bits, so
  "FF 00" at 4 bits is now F, 0 and no longer F, F, 0, 0. A string with no
  separators is cut into values of the data width as before.
- Logic Simulator: two clicks on a paused circuit both count. Two switches
  of a DIP package clicked in a row left only the second on, and two clicks
  on one switch left it on; the agent's click now reports the state the
  click produced.
- Logic Simulator: a device showcase demo runs when it opens. It opened in
  Run mode at tick 0 with dark LEDs, under captions that describe a running
  circuit, and nothing on the page could start it. Run mode has Play and
  Pause beside Reset, and the toolbar and the runtime panel use the same
  two words for the state, Running and Paused (the panel said Stopped). A
  sheet opened in Debug mode starts at the debug clock of one tick a second.
- Logic Simulator: the two tool rails scroll on a window too short for
  them. Layer Order, Alignment and Distribution at 1280x720, and the Image
  tool on a phone, were below the fold with no way to reach them and no
  shortcut. Their menus and tooltips are placed against the window, so the
  scrolling rail does not cut them off, and a menu that would run past the
  bottom of the window is lifted into it.
- Logic Simulator: the Delete button shows its icon; it was the error
  colour on the error colour, a blank red square. The mode in use, an
  active tool and the primary buttons are readable in both themes; their
  labels were the page's text colour on a solid fill, 1.2 to 1 on cyan in
  the dark theme. The debug toolbar's two buttons have names, and say what
  they are waiting for while disabled.
- Logic Simulator: a sheet whose wires came from a showcase or a loaded
  circuit saves to a file that opens again. Those wires had ids the reader
  refuses; they have proper ones now, and a file saved with the old ids is
  opened with each such wire renamed.
- Logic Simulator: a junction can be dropped on a wire that is not on the
  grid, which is every wire of a showcase. The click did nothing.
- Logic Simulator: the Sheet Test tab appears when a Sheet Input is placed,
  where it took a reload, and its columns follow a renamed input. The test
  script and its log survive a switch of tab and a collapse of the panel.
  Clear is Clear Script, and asks before it empties a script that has rows.
  The item list's connections follow the wires drawn since it was opened.
- Logic Simulator: the side panel's Properties tab edits a bus's signal
  names as a list, a field to a name. It showed them as one text and wrote
  that text back when the field lost focus, which renamed the pins after
  its characters.
- Logic Simulator: Delete removes a selected junction, and so does
  `logic_delete_items`, which reported one deleted that was still there.
  Two wires that met at it become one wire; three or more are left where
  they are, loose at that end.
- Logic Simulator: a locked rectangle, circle, ellipse or line shows no
  resize handles and cannot be resized, as it cannot be dragged.
- Logic Simulator: a config value or a pin option set on a device is an
  undo step. It made none, so Undo passed it by, and undoing the next
  change took the edit with it. What a simulation sets, a switch clicked
  while running or the inputs of a truth-table run, makes no step.
- Logic Simulator: the monostables (74LS121, 122, 123, 221) end their pulse
  after its ticks with the inputs held, where it lasted until the inputs
  had changed a few times more, and one half's pulse no longer depends on
  the other half's inputs. The 74LS124 oscillates. An Edge Detector's
  pulse, and a Breakpoint's in edge mode, lasts one tick.
- Logic Simulator: a truth-table run stops when its panel is closed, a
  second Run replaces the first, and the Truth Table Inputs are put back to
  the values they had; the run left them all high, and they are saved with
  the sheet. The agent's `logic_run_truth_table` does the same.
- Logic Simulator: changing a device's config brings the device in line
  with it. A pin that goes takes its connection with it, and its wire stays
  on the sheet with that end loose and a notice saying so; such a sheet
  could be saved and then not opened. A pin that comes starts at the value
  it rests at, where the device read it as Invalid. A Reference Point that
  is renamed, or copied, is on the net of the name it shows.
- Logic Simulator: Reference Points of one name are one net. What drives
  any of them is weighed once for all of them, so two driven against each
  other read Invalid and settle, where they wrote over each other until
  the tick gave up, and a pull-up on one gives way to a driver on another.
- Logic Simulator: a wire drawn from an input to an output is taken out of
  the circuit when it is deleted, where it stayed live; and a wire from an
  input to a pin that goes both ways runs towards the input.
- Logic Simulator: a sheet with a clock at 0 % or 100 % duty cycle, the two
  ends of its slider, or a Truth Table Input with a label other than A to H,
  opens again; it could be saved and then not opened. A label typed into a
  Truth Table Input is kept to one of the eight letters.

### Phase 6 - Character, binary, ROM export and Files correctness

- Files: when another tab stores a file under the name of a file this
  tab created and could not store, this tab's file becomes
  "<name> (recovered)". Both used to be listed under the one name, and
  Rename or Delete on this tab's file changed the other tab's.
- Files: a file whose folder was deleted in another tab before the file
  was stored is kept at the top level as "<name> (recovered)". It used
  to be stored under no folder: listed nowhere, impossible to delete,
  and still counted by search and by the space meter. Files already
  stored that way are brought back the same way when Files opens.
- Files: setting a file's notes no longer undoes a rename, a pin or a
  delete made at the same moment, from another tab or an overlapping
  action. The same for tool metadata and for a built-in being updated.
- Files: a document saved through the shared document hook stays marked
  as changed when it was edited while the save was under way. No tool
  uses the hook yet; the editors that move onto it will.
- Files: a save that could not be stored is no longer lost by pinning,
  locking, renaming or moving the file afterwards. That change
  replaced the save's recovery record with one that had no contents;
  the session still showed the save, and the next start did not have
  it. The change now carries the unsaved contents with it.
- Files: renaming or moving a tool's folder no longer doubles its
  built-in files. After "Character ROMs" was renamed, the next visit
  wrote all the bundled sets again at the old path; each was listed
  twice and neither copy could be deleted. A built-in is now found by
  its key, wherever it sits, and brought up to date there.
- Character ROM Editor: in Reorder Characters, Escape while a character
  is picked up by keyboard puts it back and leaves the dialog open. It
  closed the dialog, and every move made since it opened was lost.
- Binary ROM Editor: the ROM chip picker marks only the chip that was
  chosen. Choosing AMD's AM2716 also put the selected ring on Intel's
  2716 and ST's M2716, whose part numbers are inside that text.
- Binary ROM Editor: search results go when the bytes they were found
  in change. After Open File the new document showed the old one's
  matches, and after an edit or an undo the highlights stayed on bytes
  that no longer matched. The search text is kept.
- Binary ROM Editor: importing assembly reads a string up to the quote
  it began with. `DB "it's"` came in as "it", and every byte after it
  sat one place early.
- Character ROM Editor: a shared character set's page has a title and
  description of its own ("Shared Character Set - RetroStack"), where
  the tab and link previews showed the site's default. A tool page
  given a toolbar with no items no longer starts under the site header.
- Files: the details show the file as it is after Lock, Pin or Rename.
  They kept the file as it was when it was selected: Lock went on
  reading "Lock" and locked again, Delete stayed on for a locked file,
  and a renamed file was acted on under its old path.
- Files: for a file whose tool does not read Files yet (binary and
  machine ROMs, songs, assembly and GAL sources, logic schematics) the
  button reads "Go to <tool>" and says that the file is not loaded,
  where it read "Open" and landed on a tool that ignored the file.
  Opening such a file by a double click stays in Files and says why.
  `files_open_item` and `files_get_item` answer with `loadsFile`.
- Files: Open on a character ROM opens the set in its editor. The link
  carried the file's id as `?file=`, which the editor did not read, so
  it showed "No character set ID provided". The same for an agent's
  `files_open_item`.
- Binary ROM Editor: number fields take the whole text or none of it.
  Go To went to offset 12 for "12G" and to 0xFF for "FFZ"; the New
  Document size read "1e3" as one byte. The export page's Start Address
  fields keep what is typed, can be emptied, say what is wrong with an
  address and build nothing until it is right.
- Binary ROM Editor: importing a C array keeps negative values at the
  element's width (-1 in an `int16_t` array is FF FF, where it came out
  as FF 00) and reads literals with a suffix such as `0x12u`, which
  stopped the import. S-Record files with addresses from 0x80000000 up
  import at those addresses; they came out negative.
- Binary ROM Editor: a paste that runs past the end of the document
  says how many bytes went in; the rest were dropped without a word.
  Pasting into an empty document no longer adds a history step for an
  edit that changed nothing, and a paste over a selection no longer
  renames the history entry before it.
- Binary ROM Editor: the New Document wizard will not create a document
  while the size typed is one it cannot have; it used the last size
  that had been valid. Save As says that a name in use gets a second
  document, where it warned of an overwrite that never happens, and
  Delete names the document. The tips and the tour describe what the
  editor does: no ASCII editing mode, bytes-per-row setting, checksums
  of a selection, comparison with a snapshot or crash recovery, and
  Home and End are described as they work.
- Binary ROM Editor: a file opened from the library gets a URL of its
  own once it is saved, so a reload opens it where it found an empty
  editor. And after Save As or Duplicate the editor shows the copy the
  URL names; it stayed with the file that was opened, and auto-save
  went on writing that one.
- Binary ROM Editor: the assembly importer reads Motorola sources.
  `fdb` words are written high byte first, a label without a colon
  (`TABLE FCB $01`) no longer makes its line vanish, `.word -1` is
  FFFF, and a `;`, `#`, `//` or `*` inside a string is not taken for a
  comment. Lines that are no data directives are listed as warnings
  where they were passed over in silence; symbol definitions and `org`
  are not.
- Binary ROM Editor: the Snapshots dialog has Delete All, which asks
  first and says how many. `binrom_delete_snapshot` takes `all`.
- Binary ROM Editor and Character ROM Editor: deleting a document or a
  character set deletes its snapshots. They stayed in the browser's
  storage, up to ten copies each, where nothing listed them again.
- Binary ROM Editor: `binrom_remove_bookmarks` removes every bookmark
  it is given. Given several, it reported all of them removed and
  removed only the last.
- Binary ROM Editor: an export keeps the dotted parts of a name.
  "kernal.901227-03" was offered and downloaded as "kernal"; only an
  export's own extension (.bin, .hex, .s19 and so on) is cut now.
- Binary ROM Editor: the hex grid's cursor and selection show on bytes
  tinted by a region or a search match, as rings over the tint. They
  did not show there at all, and a character ROM is tinted from end to
  end. Editing from the keyboard works through: Enter no longer opens
  the editor again on the byte it just committed, and the arrows work
  after an edit. The grid shows a ring when the keyboard reaches it and
  is announced as a grid whose active cell is the cursor's.
- Binary ROM Editor: the library shows placeholders while it is being
  read, and "Failed to load library" with the reason and Try again when
  it could not be. It showed "Open a ROM file to get started" in both
  cases, so every visit flashed that card and a library that could not
  be read looked like an empty one.
- Binary ROM Editor: Open File, in the library (button and drop) and in
  the editor, opens an Intel HEX or S-record file as the bytes it
  describes. It opened the file's own text. A file named as one that
  does not add up is refused with the line that is wrong; a raw ROM,
  whatever its name, and other text open as before. `binrom_open_file`
  and `binrom_load_file` do the same, and the first returns
  `decodedFrom`.
- Binary ROM Editor: the Data Inspector's LE and BE buttons switch the
  byte order, and it is kept for the next visit. They were on the page
  and did nothing, so big-endian values could not be read.
  `binrom_set_view` takes `endian` and returns it.
- Binary ROM Editor: when Import to Library cannot save, the import
  page says why ("Could not add it to the library: ..."), and for a full
  browser storage what helps. The button came back on and nothing else
  happened.
- Binary ROM Editor: the Export Binary Data page uses the site's page
  layout. Its back link and title sat under the fixed header, and on a
  phone its three cards ran 110 px past the right edge of the screen.
- Binary ROM Editor: `binrom_create_snapshot` returns the id of the
  snapshot it made. With an older snapshot of the same name it returned
  that one's, so a restore or delete that followed acted on the old one.
- Binary ROM Editor: a Motorola S-Record export no longer writes data
  over itself. S19 addresses stop at 0xFFFF, and anything past that was
  written at 0000 again, so a 128 KB image came out with its second half
  over its first. The format now starts as the smallest that holds the
  data (S28 for that image, and the file is named `.s28`); a format that
  is chosen and cannot hold it is refused, with the reason on the page
  and Export File and Copy off. `binrom_export_document` answers
  `invalid-input`, and `binrom_get_export` carries `problem`. More than
  65,535 records are counted in an S6 record.
- Character ROM Editor: Save As (Ctrl+Alt+S) and Reset (Ctrl+Alt+R) are
  found by the key's place on the keyboard as well as by its letter.
  With Alt held, a Mac and several other layouts report another
  character for the key, and the shortcut was looked for by that.
- Character ROM Editor: the image importer lets go of the file it was
  showing when another is chosen, when the page is left, and when the
  file turns out unreadable. Every file chosen stayed in memory for as
  long as the page.
- Character ROM Editor: the character list measures its own width, so a
  set of narrow characters gets the nine or ten columns that fit where
  it always had eight. The image, font and text importers measure their
  preview once it appears; they laid it out for a size nobody has.
- Character ROM Editor: Text Preview's All Characters shows every
  character, sixteen to a line. It was built as text, where character
  10 is a line break: that character was missing and the first line
  broke after ten.
- Character ROM Editor: the image and font importers hold what is typed
  into their number fields to what they can take. A gap of -8 crashed
  the image importer's page, a hundred million forced columns were laid
  out one by one, and an End Code of 0 in the font importer turned into
  255. `charrom_import_image` answers `invalid-input` for a grid whose
  cells have no size.
- Character ROM Editor: the library's search finds sets by their kind
  ("built-in", "user", "custom") from the word or its first four
  letters on. Any letters inside those words used to match: "t" found
  every set, "in" every built-in one, "us" every one of the user's.
- Character ROM Editor: a pencil or brush stroke drawn quickly is a
  continuous line. Only the pixel under each pointer report was set, so
  a fast drag left dots with gaps between them.
- Character ROM Editor: a BDF font whose bounding box starts left of
  the origin imports with "preserve offset" on without losing the first
  column of the glyphs at that edge.
- Character ROM Editor: the binary ROM importer takes a file of any
  name, up to 1 MB. It took five extensions and refused dumps named
  after their socket (`901225-01.u5`) or made as `.64c`, though its own
  comment said otherwise. A new "Skip Leading Bytes" field leaves out a
  header before the ROM and starts at 2 for a `.64c` or `.prg`, which
  begin with their load address; `charrom_import_binary` takes it as
  `skipBytes`.
- ROM Export: one PNG of several sets draws its cells as large as the
  largest set's characters, where a taller or wider set than the first
  lost rows or columns. It carries the description of its grid that a
  sheet of one set carries, so it imports again without settings.
- ROM Export: the last step names the file as it will be saved. It
  showed `.pdf` for a reference sheet, which is a PNG unless a PDF is
  asked for, and `.h` for a zip of headers; the name the wizard
  suggests follows the same rule. The size shown for a binary is the
  file's, as its slots, banks and padding make it, where it was the
  ROMs' bytes added up; for other formats it is called "ROM Data Size".
  `romexport_get_export` returns the binary's size as `fileSize`. The
  "Preview will be available in a future update" placeholder is gone.
- Character ROM Editor: **changed key.** With pixels selected, Delete
  and Backspace clear those pixels and no longer ask to delete the
  character; with none selected they ask as before, and in the
  character list they always mean the characters. The shortcut sheet
  says which is which.
- Character ROM Editor: a shared set whose save fails stays on the page,
  with the reason beside the button and in a toast, and can be saved
  again. The page showed "Unable to Load" in its place. A save that
  works says "Saved to library", also when an agent's
  `charrom_save_shared` makes it. The page is one of the site's now,
  with its header, title and footer.
- The button that keeps a shared item reads "Save to Library" in the
  Character ROM Editor, the Binary ROM Editor and Chiptune Studio.
- ROM Export: a zip of several sets keeps every set. Two sets of one
  name, or of names that come to the same file name ("C64 Upper" and
  "c64-upper"), were written to one entry and the first was lost; the
  later ones now get `_2`, `_3`. A set with no Latin letter or digit in
  its name is `charset`, where its file had no name.
- The zips are built with fflate, which the rest of the site uses, and
  `jszip` is no longer a dependency. With it went the one script the
  site's policy refused on the ROM export page.
- Character ROM Editor: a PNG exported with a transparent background
  imports again as the glyphs it was drawn from. The importer laid it
  over white and read the ink's polarity against a background the sheet
  does not have, so white ink came back as solid blocks. The export now
  marks such a sheet, and the importer reads its ink from the alpha.
  Sheets exported before this are read as they were.
- ROM Export: **changed default output.** A binary or source export
  starts from the padding, bit order and byte order its first ROM's set
  is stored with. It started from right padding and the top bit first
  whatever the set said, which shifted every row of a set stored the
  other way with characters narrower than their bytes: all 117 built-in
  sets are stored padded on the left, and 50 of them are 5 to 7 pixels
  wide. A layout chosen by hand, by a link or by an agent still stands,
  and so does the chip or system preset the options step applies when
  the first ROM names one it knows: for 36 of those 50 built-in sets
  that preset says right padding, so their default export from the
  wizard is as it was.
  When the chosen ROMs are stored differently from one another, the
  options step says so, and so does `romexport_get_export`
  (`byteLayoutNote`).
- Character ROM Editor: sets imported from PSF and BDF fonts are stored
  padded on the right, as those formats keep their glyphs and as every
  other font import stores a set; they said left. With the line above
  their exports come out as before. A set imported from such a font
  earlier keeps the layout it was saved with, so its default export of
  characters narrower than a byte is now padded on the left: choose
  Right on the options step to have the old bytes.
- Character ROM Editor: the arrow keys in the character list move by a
  row or a column of the grid, once. The sidebar and the page's own
  shortcuts each handled the same press again, so ArrowDown landed one
  character on. Delete with every character selected says that a set
  keeps one, and no longer asks first.
- Editors: a key that the focused control has taken is not a page
  shortcut as well (Character ROM Editor, Binary ROM Editor, Chiptune
  Studio). In the Binary ROM Editor's hex grid, Cmd+Home and Cmd+End go
  to the start and the end of the file, as Ctrl does.
- Character ROM Editor: the PSF importer reads gzipped fonts (`.psf.gz`
  and `.psfu.gz`), which is how Linux ships its console fonts. It took
  the file by its name and then failed on the packed bytes with "Not a
  valid PSF font file". What a packed font unpacks to is held to the
  5 MB a font file may be. The picker, the page's text and the agent's
  `charrom_import_psf` name the type.
- Character ROM Editor: a pinch on the character canvas no longer draws
  along the first finger, and a stroke under way ends when a second
  finger comes down. A touch the system cancels ends the stroke too; it
  used to leave the undo step open, so every later edit was undone with
  it.
- Character ROM Editor: Ctrl or Cmd with the wheel over the character
  canvas zooms the canvas alone. The page zoomed along with it, and so
  did a trackpad pinch.
- ROM Export: the padding, bit order and byte order chosen on the
  options step are kept when the wizard comes back to it. Each return
  applied the first ROM's chip's layout again, and Download used that.
  The chip's layout is applied once for a format, and not at all over a
  layout that a link carried.
- Character ROM Editor: a built-in set can be pinned from the editor.
  Edit Info offers a built-in its pin alone and says why, and the
  agent's `charrom_update_set` pins one too; both tried to save the
  whole set, which a built-in refuses, and reported "Failed to update
  info".
- Character ROM Editor: Edit Info stays open when its save fails. It
  closed, leaving the failure's toast behind.
- Character ROM Editor: characters pasted as hex at another size than
  the set's are fitted to the set, from their top left, and Paste Hex
  says so while its size differs. They were added as read, and Save
  kept only the set's rows and columns of each without a word. The
  agent's `charrom_paste_bytes` fits them the same way.
- Character ROM Editor: Select All and Delete no longer empties a set.
  A set keeps at least one character, and the editor now says so in
  place of "N characters deleted". The dialog counts what is selected
  and says that Undo brings a deleted character back, where it said the
  deletion could not be undone.
- ROM Export: a Mirrored export of a set with no characters ends, with
  the target filled; it never returned.
- Character ROM Editor: the keys shown on the toolbars and in the
  character menu are the keys that work. Selection showed S (which
  shifts the character down), Rectangle R (rotate), Ellipse E (leaves
  for the export page) and Copy From C (the ellipse tool). The hints
  are now read from the shortcut table: Rectangle is U and Ellipse C,
  as they always were.
- Character ROM Editor: two new keys. Q picks the Selection tool, whose
  own S could never fire, and K opens Copy From.
- Character ROM Editor: Delete and Backspace clear the pixels of a
  selection while there is one. They deleted the selected characters
  instead.
- ROM Export: a layout the chosen ROMs cannot be built into is not
  exported. The options step showed the reason and Next, Download and
  the agent's `romexport_export_roms` went ahead: two 4 KB sets in 2 KB
  slots failed with a RangeError or wrote one set over the other. Next
  is now disabled on that step, and Download and the agent tool refuse
  with the reason.
- ROM Export: choosing Slot starts at the smallest slot the largest ROM
  fits, where it started at 2 KB whatever the ROMs were. A layout that
  needs more ROMs than are left after one is removed goes back to Pack.
- ROM Export: a slot, page, bank or target size read from a link is held
  to between one byte and 64 MB, and a filler to one byte; a value that
  is no number takes the layout's default.
- Character ROM Editor: a WOFF2 font is imported. The picker offered
  .woff2 and the page answered with the parser's own "WOFF2 require an
  external decompressor library"; the file is now unpacked first, with
  a Brotli decoder (`brotli`, a new dependency) that is fetched only
  when such a font is chosen. The agent's `charrom_import_font` takes
  one as well.
- Character ROM Editor: a font file that cannot be read says "This font
  file could not be read." in place of the parser's reason.
- Character ROM Editor: a WOFF2 font is unpacked into the size its own
  directory lists and no more, so a small file built to unpack to
  gigabytes is refused at once. A font the import worker has found
  unreadable is not read a second time on the page's own thread.

### Phase 7 - Chiptune, resources and shell correctness

- Binary export page: a document load that has been superseded no
  longer lands. A late one put the file name back to the document's
  bare name, taking away the extension of a format chosen since, and
  a document asked for before the address changed could replace the
  one asked for after.
- Typing with an input method (Japanese, Chinese, Korean and others):
  the Enter that chooses a candidate is no longer taken as the page's
  own. It sent the assistant a half-written message and made a tag of
  half a word, and it committed names in the rename, snapshot, Save As
  and new-file fields, a schematic's text labels and the KiCad search.
- Chiptune, three faults a song file could bring. A VGM export wrote
  an AY-3-8910 track and a YM2149 track under one chip type; the
  second is now left out, with the reason, as a track on another
  clock is. A note pinned to a voice late in a song took that voice
  from every note before it, so an early chord lost a note; a pin now
  holds its voice for its own rows only. And two notes, clips or
  tracks sharing an id were edited as one; a repeated id is now given
  one of its own when the file is read.
- Chiptune: an edit made while a song plays no longer makes the sound
  jump. Each edit rebuilt the chips, so a held note started its wave
  again and the standing level under an AY note came through as a
  thump: up to nine tenths of full scale, at every step of a fader
  dragged during playback. The chips and filters now carry on across
  an edit that does not change a chip itself.
- Chiptune: moving the playhead, or editing while a song plays, no
  longer strikes SID notes again. Each seek reset the chips and then
  raised the gate on every sounding voice: held notes were struck
  again, ones that had died away came back, and release tails went
  silent. Every edit made during playback is a seek, so dragging a
  fader did this five times a second. Each voice's envelope is now
  put where its note has brought it.
- Chiptune stem export and playback with muted or soloed tracks do
  less work. A track that is not heard had its chip run all the same
  and the result thrown away, so a stem export of N tracks ran N
  chips for each of its N files. The files and the mix are sample for
  sample what they were.
- Chiptune: clicking a piano key, a drum cell or a preset answers
  sooner. Each click rendered about three seconds of sound before it
  played any, though most sounds are over in half a second; it now
  renders only as far as the sound can be heard. Measured here, a SID
  note went from 2.7 s of work to under half a second, an AY note
  from 270 ms to about 50. A preset's waveform picture is worked out
  once, not on every hover.
- Chiptune playback recovers after its render worker fails to start.
  The dead worker was kept, so the next Play showed Pause over
  silence; a new one is now made for the next attempt. A song that
  cannot be loaded is reported once, not once for every chunk that
  was asked for with it.
- Chiptune plays a song whose chip is clocked slower than the sound
  card. A song file may give an AY any clock from 100 kHz; under
  about 384 kHz the chip makes fewer samples than the output takes,
  and playback, WAV and VGM export and audition all failed with an
  error. The chip's level is now held between its samples. Songs at
  the usual clocks are sample for sample what they were.
- Chiptune: a SID note one row long is heard at tempos where a row is
  shorter than the 20 ms step the chips are driven at (above 3,000
  rows a minute, which only a song file reaches today). It began and
  ended on one step and never sounded. The issues list now says when
  a song's rows are that short.
- Chiptune stems and SID register dumps keep their own file names.
  The name was the song's and the track's cut to 64 characters
  together, so under a long song name every file of an export got the
  same name, and two tracks of one name collided as well. The song's
  part is now cut first, and names that still match are numbered.
- Chiptune, three faults in the chips. A YM2149 channel at volume 0
  was not silent: it held a level 22.5 dB under full scale, so idle
  channels hummed and a decayed note went on sounding. A SID pulse
  voice whose pulse-width macro came from a file with no steps was
  silent; an empty macro now counts as none, in the player and when a
  file is read. And a pulse combined with a sawtooth or triangle no
  longer works the bus model out afresh on every chip cycle; the
  sound is the same, sample for sample.
- Offline, opening another document in an editor opens the editor. The
  service worker kept an editor's page under the address it was asked
  for, document id included, so with the page stored for one document
  a visit to another fell back to the homepage. It now answers from
  the same page under any query before it falls back.
- The screensaver's drive noise comes back after the tab was hidden.
  Hiding the tab pauses the run and lets go of the audio device, and
  only the start of a run took it back, so after Resume the run was
  silent until it was closed and started again.
- The assistant says what is wrong when a browser has WebGPU but no
  usable GPU. It is only offered where there is WebGPU, so that was
  the one way to reach its "no GPU" text, which named other browsers
  to try. It now points at the graphics driver and the browser's
  hardware acceleration setting. A download that will not delete is
  reported in the model picker; it failed with nothing on screen.
- File sizes of a terabyte and more are named. The units stopped at
  GB, so a browser that reports a storage quota that large read
  "1.1 undefined" in the storage meter on Files and in the Save and
  Open dialogs. Sizes now go on to TB and PB, and something that is
  not a size reads "0 Bytes".
- The audio decimator's block form returns the sound it was given. It
  pushed a whole block before reading any of it, by which time all but
  the block's tail had been overwritten, so a block came out as
  near-silence. Nothing in the site calls it yet.
- Installing the site as an app. After a "no" to the browser's install
  prompt the Install button stayed, and a second click used the spent
  prompt, which fails; the button now goes until the browser offers
  again. An iPad, which calls itself a Mac, is offered the manual steps
  like an iPhone, and those steps no longer say Safari. The installed
  icon keeps its lettering: the device crops a "maskable" icon to its
  own shape, and the art ran to the edges, so there is now a padded one
  for that. Every page linked the manifest and the touch icon twice.
- Five promises that could fail with nobody listening are heard out:
  the install prompt, the screensaver's audio starting, stopping and
  being put to sleep, and the assistant's engine being told to stop.
- Five small faults in shared components. Enter on the onboarding
  tour's Next button went on two steps. A tooltip could open after the
  pointer had left, when its button had been focused and then hovered.
  A tag typed but not yet entered was dropped when the field was left.
  The tips overlay opened its first section again whenever the last
  one was closed. And "None" in a selection bar could not let go of the
  last selected item, in lists that may have none selected.
- Toasts and danger controls can be read in the light theme. A toast
  sat on a dark shade of its own colour under the page's text, which is
  near-black there: 2.45:1. The button that confirms a deletion
  measured 1.93:1 and a menu's Delete entry 2.56:1. Toasts now share the
  theme's own surface and say their kind with a border and an icon;
  danger and warning controls use the status colours. The contrast
  check opens a toast, a delete confirmation and a card's menu in both
  themes, and its measure now reads colours that carry an opacity.
- Phones: a tool's sidebar sheet holds its content and scrolls it. The
  content ran off the bottom of the screen, where nothing scrolled: on
  a 390 x 844 screen a long character grid ended at 1,447 px, and the
  assistant's message box went the same way after a few answers. The
  sheet also has a close button, takes the focus while it is open and
  gives it back to what opened it.
- Dialogs: Enter confirms from a field, and only when the dialog can be
  confirmed. It confirmed whatever had the focus: on Cancel it applied
  the change being cancelled (Resize, Scale, Save and five more), on
  the confirm button it confirmed twice, in a text area it confirmed
  instead of starting a line, and it confirmed with the button
  disabled. In the binary editor's Go to Offset, Enter closed the
  dialog without going anywhere. Escape in a snapshot's name or a note
  being edited gives up that edit, where it closed the whole dialog.
- Datasheets: an opened part has the page to itself and says where it
  stands. The list of all parts stayed up while a part loaded; a part
  the corpus does not have left the list there with no word; a part's
  file that failed to load was reported as the whole index failing, and
  stayed reported whatever was opened next. It now says "Loading …",
  'No part "…" in the corpus.', or "This part's details could not be
  loaded." with Try again; the index and the Substitution Finder's
  table have Try again too. A pin the sheets name differently is marked
  "≠", not by colour alone. The page said 72 databooks above a list of
  74, and "1 parts".
- Small amber and violet text can be read in the light theme. Badges,
  notes and active buttons that put the amber accent on its own tint
  measured 2.44:1 there (the "Unconfirmed" badge on every part page,
  the read-only badge of every editor, library tags, KiCad import
  notes); they now use the weight of amber made for text, and small
  violet text the weight of violet. 57 places; the dark theme's amber
  is unchanged, its small violet text is a little lighter.
- Files: a search with more than 200 matches says "Showing 200 of N."
  and "Show more" lists the next 200. It said "N matches" over a list
  cut at 200, with no way to the rest.
- Substitution Finder: its two lists say when they stop short. The
  substitutes stop at 60 and the search matches at 25, and neither said
  so: "60 parts could stand in" read as the number there are. It now
  reads "106 parts could stand in · the best 60 shown", and the search
  "25 of N matches shown. Keep typing to narrow them down." The agent's
  tools report `found` beside what they list.
- Datasheets: the list says how many parts there are and reaches all of
  them. It stopped at 200 and gave that as the count ("200 of 2533
  parts" with nothing typed), so 2,333 parts could be reached only by
  searching for them by name. It now counts every match, says "Showing
  200 of N." when there are more, and "Show more" adds the next 200.
- Substitution Finder: a part that fits but does a different job says
  so on its card ("Different job"), and is listed after the parts that
  do the same job. With the toggle on, an AND gate was a "Drop-in" for
  a NAND like any other, and such parts filled the list of 60 ahead of
  real stand-ins, which were cut off. `finder_get_substitutes` reports
  `sameFunction` for each.
- Substitution Finder: "What else fits this socket" on a Datasheets
  part opens the Finder on that part. Every such link opened an empty
  Finder, since nothing there read the part in the address. A part that
  comes in one package goes in the socket; one that comes in several
  has its packages listed (`&pins=` picks one). The page also says
  'No part matches "…"' for a search or a link that finds nothing,
  suggests the toggle only while it is off, reports a failed load
  without the server's status line, and says "pin" in the pin map's
  legend as it does everywhere else.
- Chiptune Studio, AY: the Buzz Bass sounds at the pitch of its note.
  Its triangle envelope, which follows the note, ran at half the note's
  frequency, so the bass sounded an octave below what was written. The
  same holds for any AY instrument with a note-following triangle
  envelope (shapes 10 and 14); sawtooth shapes were right.
  (Changed playback and exports: such notes sound an octave higher.)
- Chiptune Studio, MIDI export: checked that a song with 5, 7, 9, 10,
  11, 13, 14 or 15 rows to the beat stays in time (a note is at most
  half a tick from its place and beats are exact), and corrected the
  note in the code that said every such number divides 96. No change
  to any file.
- Chiptune Studio, SID: a slow release is heard to its end. A note
  whose release is one of the four slowest (3 to 24 seconds) was
  dropped from its voice after 2.56 seconds, and at the end of a song
  the file was cut off there. The song now runs until its slowest
  release is over (25 seconds at most), and the export page's estimate
  counts it. A voice that still sounds without a note, or while it is
  prepared for the next, stays in the filter its note was in.
  (Changed output: songs with such an instrument export longer; no
  preset has one.)
- Chiptune Studio: a second share link opened over the first shows the
  second song. The shared page read the address once, and kept showing
  (and would have saved) the first.
- Chiptune Studio, MIDI export: a part of pads gets Pad 2 (warm), the
  patch its table names; it got Pad 3 (polysynth). And a part of some
  tens of thousands of notes exports, where the export threw.
  (Changed output: the program byte of a pad part is 89, was 90.)
- Chiptune Studio: the "out of range" warning goes by the pitch a clip
  plays. A clip transposed out of the chip's range went unwarned, and a
  pattern written out of range kept its warning however its clip was
  transposed, although transposing the clip is the fix the warning
  names. "Why is this silent" goes by the played pitch too.
- Chiptune Studio: a click on the ruler before the first Play is where
  the playhead goes and where Play starts; it was ignored. And the
  wheel over the piano roll scrolls once: the pane scrolls, and at its
  top or bottom the window of keys moves on. It did both at every step,
  and jumped back to the clip's notes.
- Chiptune Studio: four failures that nobody heard are reported. An
  export whose render worker cannot be made ends with its reason, where
  the page stayed on "Rendering…" for good. A song file that cannot be
  read says so. A repaired import whose save fails stays on offer with
  the reason. And Play says "Playback could not start" when the browser
  gives the page no audio.
- Chiptune Studio: "Zoom to fit" fits the song into the arrangement. It
  set the zoom a song opens at, whatever the song's length. The agent's
  `chiptune_set_view` with `zoom: "fit"` does the same.
- Chiptune Studio, SID: notes start on their tick. Most began up to
  33 ms late, each by a different amount, because the chip's envelope
  cannot start an attack until its counter has come round, and nothing
  brought it round. The driver now prepares a voice for the two ticks
  before each note, as players on the machine do (a "hard restart").
  (Changed playback and exports: a SID note followed by another on its
  voice ends up to two ticks early; a short one keeps at least half.)
- Chiptune Studio: a looped song starts again straight after its last
  row. Each time round it used to play on for the two and a half
  seconds kept for the final notes to die away, and wait a moment more,
  before it began again. (Changed playback: notes still ringing at the
  end are cut where the loop turns. Without Loop, and in exports, the
  tail is kept.)
- Chiptune Studio, WAV stems: each track's file holds that track. A
  muted track's file was silence, and with one track soloed so was
  every other track's. (Changed output: stems of songs with muted or
  soloed tracks. The mixed WAV still follows mute and solo.)
- Chiptune Studio, VGM export: every note on an AY hardware envelope is
  struck in the file. Only the first of a run was; the rest had been
  left out as repeats of the same register value. VGM files of songs
  with such notes change.
- Chiptune Studio, SID: ring modulation folds the triangle on both
  voices' top bits together, as the chip does. With the other voice at
  rest a ring-modulated sound was a sawtooth an octave up; it is now
  the triangle. The Ring Bell and any sound with Ring on sound
  different.
- Chiptune Studio: jumping to another point while a song plays no longer
  plays a moment of the old place first, with the position jumping
  back.
- Chiptune Studio, AY: a note on the hardware envelope (the Buzz Bass)
  goes on sounding after a seek into it, or an edit made while the song
  plays. It fell silent until its next note.
- Chiptune Studio: a built-in song can no longer be marked changed. Its
  pattern Length and clip Pattern are locked like its other controls,
  and its tempo box sets the tempo it is heard at without changing the
  song, so a built-in can still be tried faster or slower. Before, each
  of the three left unsaved work that Save refused. (Changed behaviour:
  Length and Pattern could be changed on a built-in until now.)
- Chiptune Studio: Space works the button, switch or drum cell that has
  focus; it started playback and never reached the control. Escape in
  an open list closes the list without stopping the song. Esc (Stop)
  is in the shortcut sheet.
- Chiptune Studio: a fader dragged from end to end, or a macro painted
  across its steps, is one step to undo. Each position along the way
  was a step of its own, and the history holds a hundred: one sweep
  pushed out the steps that could have brought back a deleted clip.
  The same goes for a key held down on a slider.
- Chiptune Studio: "Export (N)" in the library exports every selected
  song. The export page knew one song, looked the list of ids up as one
  id, and said "That song is no longer in your library". It now lists
  the songs, takes one choice of format for all, and exports each in
  turn to files of its own, naming any it could not. For agents,
  `chiptune_go_to` takes `ids` for the export page, and
  `chiptune_export_song` exports all of the page's songs or the `ids`
  named.
- Chiptune Studio: Ctrl+Y redoes, as the Redo tooltip said it would. The
  tooltips of Save as File, Export Audio and Share no longer name keys:
  two of those did nothing here, and the third, E, picks the eraser.
- Chiptune Studio: hovering a chord plays the chord. Its pitches were
  auditioned one at a time and each audition stops the one before, so
  only the last note was heard. The agent's `chiptune_audition` did the
  same while reporting every note as played.
- Chiptune Studio: the drum grid, the Clip tab and the Sound tab follow
  the open clip when another track is selected in the rail. They took
  the selected track: a hit on the grid put the other chip's drum into
  the pattern and auditioned silence, the Clip tab said nothing was
  open, and the Sound tab offered the other chip's presets. An audition
  handed the wrong chip's settings plays through the sound's own chip.
- Chiptune Studio, AY: a note ends when it ends. The default Square Lead
  and four more presets held their level for two and a half seconds
  after every note, and a song stopped in the middle of that. A sound
  that dies away by itself (Bell, Pluck, the drums) still rings out,
  and a volume macro with a release point still plays it. Songs with AY
  tracks sound different.
- Chiptune Studio, SID: a note that follows another on the same voice
  starts its envelope again. It did not, so a plucked or percussive
  sound played its first note and then silence: runs of notes, drum
  runs and each further pass of a looping clip. And "Release when the
  note ends" now does something: turned off, the note holds until
  another takes its voice. Songs with SID tracks sound different.
- Shell: the theme toggle changes the page even when the browser refuses
  to store the choice, and only a theme the site knows is taken from
  storage. The year in the footer no longer raises a hydration error on
  every page once the site is opened in a later year than it was built.
  The Binary ROM Editor's card on the home page has its icon.
- Logic Simulator and GAL chip view: a sideways swipe on a trackpad, or
  Shift with the mouse wheel, moves the view sideways. It zoomed in one
  step for every such event.
- Character ROM Editor: after selecting characters by dragging a finger
  across them, the next tap is taken; it was swallowed. And a mouse
  drag that is released outside the grid ends there; back over the
  grid, the mouse went on selecting with no button held.
- Assembly IDE: a tap on a trainer's keypad (KIM-1, MPF-1, ET-3400,
  SDK-85) presses the key once. It pressed it twice, once for the touch
  and once for the mouse events a browser sends after it. A key is
  released where it was pressed, and when the system cancels the touch.
- Touch: a touch the system takes away (a gesture of its own, a call) no
  longer leaves a long press armed, a drag selection going or a pinch
  stuck in the Character ROM Editor. The grid went into selection for a
  finger that was no longer there.
- Tips: the "Show on startup" switch does what it says. It was bound to
  the first-visit setting, which the first close overrides for good:
  the switch read "on" and the tips never came back. It now starts off,
  and turned on it opens the tips at every start. Nobody who has
  already seen the tips starts seeing them again unasked.
- Keyboard shortcuts on a character such as "?" work from a real
  keyboard. Typing "?" holds Shift, the shortcut said nothing about
  Shift, and it was matched as "without": Chiptune Studio's Help key
  never fired. The same now holds for a digit shortcut on a keyboard
  that puts digits behind Shift.

### Phase 8 - Test and CI safety net

- The check that every tool serves agents closes three gaps: a tool
  whose coverage maps are missing fails where it passed with nothing
  mapped; a spec no page lists is looked for in every agent module, not
  only those named `specs.ts`; and a page counts as contract-tested by
  the call that runs its cases, not by its route appearing in a file.
- The commit gate passes a failed check's output on: the type error or
  lint error is in what the hook reports, where it used to say only
  which check failed. The corpus evidence suite fails when the
  committed files it checks are missing; it used to skip.
- Jest's configuration keeps only what Jest needs different from
  `tsconfig.json`; a suite is `*.test.ts(x)` and nothing else; 77 suites
  no longer restate the default environment; coverage counts `index.ts`
  files and `scripts/`. Five more shared directories have a coverage
  threshold beside the virtual file system's: the agent registry, the
  shared hooks, the editor and library frames, and the catalogue's
  functions.
- `npm run validate` runs what CI runs, then the e2e and visual suites:
  it gains the corpus artifact check, the device allowlist report and
  the build. CI's unit-test step runs with coverage, so the virtual
  file system's threshold, the only one set, is checked there; it
  never was. The contributor guide lists the steps and says the visual
  suite matches on macOS only.
- The lint rules that keep tools apart now cover every tool. The list
  of tools was written out and had never been given the Files browser
  or the Substitution Finder; it is read from `src/tools/`. `src/layout`
  is held to "nothing outside a tool imports a tool", and a tool may
  take from the resources section only what is in a `lib/` folder.
- The visual specs share what they used to restate: how a screenshot
  is compared (in the Playwright configuration), how a theme is chosen
  (`pinTheme`), and which projects a case is for (`chromiumOnly`,
  `largeScreenOnly`, in place of 116 inline checks). Cases that set
  their own window size run on one project, and 106 baselines that were
  the same picture again, or a picture of an empty box, are gone.
- Visual baselines, in both themes, for ten surfaces that had none:
  the KiCad Viewer's header, a pane's bar and its inspector, the Files
  details card, a Substitution Finder result, a part on the Datasheets
  page, a catalogue part, the assistant's panel and the confirmation an
  agent's call waits on. Each is a picture of one element.
- The agent browser specs fail on an exception the page did not catch
  and on anything its content security policy refuses, through a
  shared test fixture; console errors are attached to the report. The
  static export's service worker is checked too: registered from
  `/sw.js` and in control of the page. CI's job said it covered both
  and looked at neither.
- Files: reading many files at once no longer hands one back empty
  when its write lands during the read. The read decided per file
  whether to take the content still held in memory or ask the store,
  then waited on the store; a write that landed meanwhile was dropped
  from memory, and the store had not been asked for it. The character
  library showed it: a set with no preview and no characters until the
  next load. It is also what made the library's full-page screenshots
  differ from run to run by one row of pixels.
- `npm run start` serves the static export in `out/`. It ran
  `next start`, which refuses to run for a site built as a static
  export, so the script only ever printed an error. The README's row
  for `test:devices` now says what it runs: every suite of the logic
  simulator.
- The binary editor's storage tests wait for the migration that runs
  when the storage module loads, where they waited a fixed 50 ms. On a
  loaded machine that was too short: the test then read the database
  first and found it without its stores. They also read through the
  app's own opener now.

Landed early, as the part needed before Phase 2:

- `npm run test:e2e` no longer runs the visual specs, whose baselines exist
  for macOS only; `npm run test:visual` runs them. `validate` and `test:all`
  ran every visual spec twice.
- The older end-to-end tests of the character and binary editors now check
  what they say they check. Twenty of them wrapped every assertion in a
  visibility test that does not wait, so they passed whether or not the control
  was there; the editing, undo, transform and shortcut tests pressed keys and
  asserted nothing; the binary editor's ran with the tips overlay covering the
  grid. They now compare what the canvas has drawn, read where the hex cursor
  is, and fail on anything the page throws. The screensaver's "does not start
  early" test runs with the screensaver switched on, and the transform toolbar
  has the screenshot its test never took.
- The end-to-end tests that open a document in the Binary ROM Editor hand it
  over before the page loads, through one helper. They used to write it into an
  open page and reload, and the page being replaced could take the file first:
  once the tests checked that the document was there, three runs in twenty
  failed on WebKit. The page-error check ignores the dev server's own cancelled
  requests.
- The Substitution Finder's end-to-end tests wait for the page to be ready
  before typing. On WebKit all four typed into a search box nothing was
  listening to yet, and timed out.
- CI and the deploy run on a named runner image (Ubuntu 24.04). `ubuntu-latest`
  had moved to an image Playwright 1.57 cannot install a browser on, and the
  deploy stopped before it built anything.
- CI keeps the Playwright report and traces for a week when the agent e2e run
  fails, and no longer buries the test output under the static server's
  request log. A suite that is skipped for want of ROMs or KiCad sources
  raises a warning in the run's summary.

### Phase 9 - Dead-code removal

- The logic simulator loses two state flags of the 74LS221 that could
  not differ from what its pulse counters already say, props that no
  caller passed, a preview timer that was always off and a set its
  validation filled and never read. Comments in the runtime that
  described functions since removed, or behaviour since changed, say
  what the code does.
- The IDE's tape code, converter and chip models lose a gap encoder
  and a byte writer nothing called, a constant nothing read, an
  inline copy of the shared half-cycle measure and four fields that
  were written and never read. The Z80 to 8080 converter says outright
  that a bare RLC has no 8080 form, where it fell through to the same
  answer.
- The emulated printer no longer keeps every character it ever printed
  in a history nothing read, which grew for as long as the machine
  ran. Two machine methods without a caller are removed.
- The Z80, 8080 and 6800 cores lose locals nothing read, a register
  field the 8080 only ever reset, a flag setter and an opcode helper
  nothing called, and two branches with empty bodies.
- Step Over on an 8080 or 8085 machine steps over the three
  undocumented call opcodes (DD, ED, FD), which both processors run
  as CALL. It took one step and stopped inside the routine. The
  instruction size table Step Over no longer uses is removed.
- The GAL chip view names a fuse column through one lookup, where the
  tooltip and the path tracer each had a copy, and loses an arrow
  marker nothing pointed at.
- The SID chip no longer has a way to change model on a running chip:
  nothing used it, since an edit to the chip rebuilds the renderer.
- The KiCad viewer's board tests build their net resolver the way the
  board parser does, in place of a second resolver that only the
  tests ran and that had drifted from it. Four helpers nothing used
  are removed.
- The service worker no longer downloads five tip images that no tip
  shows, and a test keeps its list to the images the tips use. Three
  browser-test helpers nothing called are removed, and the logic
  device guide no longer describes a migration script that was never
  in the repository.
- The GAL assembler loses what nothing read: five lexer methods no
  rule called, a token type no token has, six fuse-map constants,
  twelve layout fields the chip view computed and never drew from,
  two more unread fields and a second copy of the viewer's props.
- Five exports of the screensaver that only tests used are removed.
  The tests that used them as probes now read what the screensaver
  itself reads, and the no-web-font rule is checked on the stylesheet,
  which is where the font stack lives.
- Twelve helpers nothing in Chiptune Studio called are removed from
  its libraries. What their tests said about harmony, that a note can
  be in the key and still wrong over the chord, is now asserted on
  the function the piano roll uses.
- Dead code leaves the logic simulator: eight transform helpers, two
  runtime methods, an auto-start option that was only ever off, two
  hook members, seven types and helpers, four toolbar icons, two
  props nothing passed and an export format state nothing set. The
  runtime hook passes the lint's compiler rules, which a suppression
  in the removed code had switched off for the whole hook.
- The logic simulator's schematic comparator, which only its own test
  used, is removed with that test and the one fixture it alone read.
  The headless runtime it was built on says in its header that it is
  test support.
- Three icons nothing used are removed, and both icon galleries are
  corrected. The core gallery shows all thirteen icon modules, where
  it left five out, and its usage sample imports the pencil from the
  module that has it. The IDE gallery says where the turbo and
  follow-the-counter icons are really used.
- Seven helpers only their tests used are removed from the filter,
  grid and catalogue libraries; the grid tests build their empty and
  filled grids with the builder they already had.
- Hooks and components that only their own tests used are removed
  from the shared code: a compact manufacturer and system picker, a
  bottom sheet state hook, an interval hook, a media query hook for
  large screens, an items-that-fit hook, an optional tool config
  hook, a filesystem node hook, a shortcut grouping helper and two
  document action tables.
- No file imports a name it does not use: the 88 unused imports the
  lint reported are removed, with three type re-exports nothing took.
  The lint's warnings fall from 244 to 156.
- The stylesheets lose what no page uses: thirteen utility classes
  and nineteen tokens in the global stylesheet, and four display
  effects in the IDE's, whose header promised effects the emulator
  never used.
- The tool layout's content area takes a left and a right sidebar. Its
  older single-sidebar props, and a switch to opt out of the bottom
  sheets on small screens, were passed by tests alone and are removed.
- Unused plumbing leaves the IDE: a registry for cassette codecs that
  no plugin filled and nothing read, a terminal display component no
  machine is built with, six store actions and one store field that
  nothing called or read, and a floppy controller override that
  returned the same sector size either way. The auto-RUN branch and
  the three port commands the audit also listed are unfinished
  features, not dead code; they stay and are recorded in the
  follow-ups.
- The GAL compiler's entry module exports the compile function and
  nothing else: an uncalled validate function, a re-export of every
  compiler type and one unused parameter are removed.
- Lint suppressions are held to account. One that suppresses nothing
  now fails the lint, a parent-relative import is an error where it
  was a warning, and ten suppressions that covered a whole file each
  cover the one line that needs it. Three suppressions went with the
  code they excused, and one whose stated reason was false says what
  is true.
- Two test fixtures nothing read are deleted: an image, and a font in
  the EOT format, which the importer does not accept. The font
  loading test gains the one format it did not cover, a plain
  OpenType file.
- Dead helpers leave the shared storage and library code: a getter
  for the cached database connection, a second list of store names
  that mirrored the real one, two generic entity types, an entity key
  builder, a snapshot storage factory, three snapshot helpers, two
  metadata helpers and six library page-state types. One test that
  used the getter to close the connection behind the opener's back
  now takes the same connection from the opener.
- The audio helpers' FFT module says what it is: support for the chip
  fidelity tests, not part of the studio's scope. The scope reading
  the agent gets takes its peak and RMS from the shared level
  functions, and an unused hard-clamp helper is removed.
- A shared module of generic filter-state helpers that only its own
  test imported is removed. The tools count their active filters with
  the helpers of the filter-state module beside it, which stays. A
  module of generic search matchers in the same state goes with it.
- The error a tool's storage throws when the shared database will not
  open is declared once, beside the opener, where the character
  editor and Chiptune Studio each had their own copy. The binary
  editor throws it too: its storage reported a blocked upgrade as a
  plain error, with nothing to tell it from a failure. The state a
  corrupted database is reported in is likewise declared once; a
  second interface, two deprecated aliases and three re-exports of it
  are gone.
- The binary editor's storage sheds the APIs nothing called: five
  deprecated synchronous settings functions and the object that
  bundled them, a storage class and three factories that duplicated
  the document functions the editor does use, and four interfaces
  with no implementation. Three autosave storage interfaces in the
  shared code and the character editor go the same way, with a test
  double written for one of them: autosave has one mechanism, and it
  uses none of them.
- The binary editor has one data inspector. A second, unused one in
  the conversion module is removed, and the live one reads its
  integers and floats with that module's tested readers where it had
  private copies of all eight. Removed with it: two integer writers,
  two download helpers, a hex input parser and a duplicate
  byte-to-ASCII, none of them called.
- The binary compare view loses what it never rendered: a highlight
  wrapper and a badge component, the compact forms of its legend and
  statistics, five diff helpers only tests called, and an older diff
  model in the shared types that no code used.
- The binary editor's three search modules keep the search and parse
  functions the editor calls; fourteen wrappers around them (find
  all, find next, find previous, count, a string extractor and two
  pattern checks) are removed, with seven display formatters and four
  re-exports of shared formatters. Only tests reached any of them.
- Smaller dead helpers leave the binary editor: four clipboard
  functions, two filter helpers, four types and functions of the
  shared types, two byte checksums, three adapter functions (one of
  them the reason for a lint exception, which goes too), six
  per-format extension and MIME getters and an Intel HEX record
  builder for a record type the exporter never writes. The export
  module uses the two extension getters that remain where it had
  private copies of them.
- Constants that sat unused while their values were written out
  elsewhere are now the ones in use: the binary editor's autosave
  interval and recent-files limit, the logic simulator's tick
  interval, Hz refresh, duplicate offset and canvas attribute, and the
  IDE's blank-disk track counts. Constants with no use at all are
  deleted: two copies of the database name and version, two storage
  keys nothing ever wrote, and three logic drawing sizes.
- Twenty-five components and hooks of the binary editor and the GAL
  assembler exported themselves twice, by name and as the default.
  Everything imports them by name; the default exports are removed.
- The character library's filter bar takes "is any filter set" and the
  number on its filter toggle from the filter module's functions,
  where it had kept a copy of each. Two helpers of that module that
  nothing used are removed. The bar had no test; it has one now for
  what it shows per filter category.
- The character editor's in-memory storage, a test double of 500
  lines, moves out of the product library and beside the tool's other
  test helpers. Dead with nothing but tests behind it, and removed:
  four helpers for bundled and external sets, a second parser and
  serializer for the export wizard's address, the address display
  options, a preset list and a flag on the seeding result that
  nothing read. The check that an address with an unknown format or
  source is not trusted now tests the parser the wizard uses.
- Six helpers of the character editor's utility module that only its
  own tests called are removed: size parsing, a config check, a file
  name suggestion, and its copies of debounce, throttle and clamp.
  The font, BDF and PSF importers lose the one-shot parse and the
  content checks that their readers and the parse controller replaced,
  and a second list of character ranges; the tests that leaned on that
  list now check the ranges the import page offers. Ten exports of
  the presets module go too: three aliases of the full preset lists
  and seven lookup and formatting helpers.
- Character editor components nothing rendered are removed: a
  display-only character grid, whose file had come to serve only as a
  second import path for two other grids, two preview variants and a
  compact filter bar. Five props that were declared and never read go
  with them.
- The character set storage interface loses six methods nothing
  called: its own search, three filters and two "which values exist"
  queries. The library and the agent tools search and filter the
  loaded list instead, as they always have. The library hook's two
  wrappers over them go as well.
- The character editor's localStorage storage class is removed, with
  the factory that was its only user. No page called the factory, and
  no released build stored a set through that class; the sets an
  earlier release did keep in localStorage are read by the adoption
  code, which does not use it. The matching factory for snapshots,
  which nothing called either, is removed with its localStorage class.
- Re-exports that nothing imported are removed from the character and
  binary editors' storage, tips and library-filter modules and from
  the tips hook, and the four imports that did go through one take the
  name from where it is declared. The IDE's five CPU index files and
  its cassette-format index keep the definition or registration they
  are for and no longer hand on the parts beside them.
- The character editor's first multi-ROM export engine is removed. The
  ROM export wizard has built its images through the layout modes
  since they were written, and only tests still called the older
  functions. The one guard they carried that the live path lacked, a
  truncated image downloading at its truncated size, now tests the
  export builder. Fifteen helpers of that engine that only tests
  called go with it, a second ROM colour palette among them that
  differed from the one the wizard shows. The module no longer
  re-exports three others; the ROM export components import each name
  from the module that declares it.

### Phase 10 - Shared foundations

- `errorMessage(error, fallback?)` in `core/lib/errors` is the text of
  whatever a `catch` was handed: an Error's message, otherwise the
  fallback, otherwise the value as a string. The expression it
  replaces was written out at 130 catch sites, and three files had
  a private helper for it. Every site keeps its own fallback text,
  so no message changes.
- One CRC-32 and one SHA-256 hex, in `core/lib/checksum`. CRC-32
  was written out three times (the Binary ROM Editor's checksums,
  its snapshots, and the PNG export's chunks), one of them building
  its 256-entry table again on every call; SHA-256 hex three times.
  Every checksum comes out as it did.
- Copying has one implementation, `copyText` in `core/lib/clipboard`,
  and a button's "Copied" one hook, `useCopyFeedback`. The copy tries
  the clipboard, then the older select-and-copy way, and answers
  whether the text got there and why not. The IDE's copy and paste
  and the GAL Assembler's JEDEC Copy use it; in the IDE a copy now
  also works where the page is served without a clipboard (plain
  HTTP on a local network), and a refusal is said in the site's
  words.
- Binary ROM Editor: a copy that the browser refused no longer looks
  like one that worked. The copy buttons beside a checksum or an
  inspected value ticked on the click; the Share dialog said "URL
  copied" after a fallback whose answer it never read. Copy, Cut
  and Paste by their shortcuts said nothing at all when the
  clipboard was refused, and a refused paste looked like an empty
  clipboard. Each now says what happened, and Cut removes only what
  it has copied.
- The same for the rest of the site's copy buttons. The Character ROM
  Editor's Share dialog said "Copied!" after a fallback it never
  checked; Chiptune Studio's Share button did nothing at all when
  the clipboard was refused or missing. Both now read "Copy Failed"
  with the reason. "Paste from clipboard" in Paste Hex Data says
  when the browser refuses and how to paste with the keyboard
  instead. The ROM export's Copy and the KiCad Viewer's inspector
  Copy use the same helper, so they also work where there is no
  clipboard API. A test keeps every clipboard call inside the
  helper.
- What a person is told when the file system refuses comes from one
  place, `describeVfsError`. A locked file says what to do about it
  ("Unlock it in Files to change it."). A file that is gone says so
  instead of quoting an id nobody has seen. A full or unavailable
  store, and an upgrade held up by another tab, are said in the
  site's words where the browser's own text for the database error
  was shown. Files, the tools' open and save errors and the answers
  agents get use it; an agent still gets the path, and the id it
  asked for.
- The libraries' Rename dialog and the Character ROM Editor's Save As
  and Duplicate were bare overlays: no dialog role, no name for the
  dialog or its field, nothing to keep the focus inside, and Escape
  closed them only while the caret was in the field. Each now sits in
  the shared `Modal` with its markup unchanged, so it looks the same
  and behaves as a dialog.
- File sizes are worded one way. `formatFileSize` writes "512 bytes"
  where it wrote "512 Bytes", and takes a base, so a model's download
  size (counted in thousands, as its host quotes it) and a file's
  size (counted in 1024s) come from one formatter. The assistant's
  model picker and its "not enough storage" message, the IDE's Tape
  and Disk Converters, its memory map and cassette deck, and
  Chiptune Studio's export sizes each had a formatter of their own:
  "12 B", "16KB", "12 kB". They read "12 bytes", "16 KB", "12 KB"
  now.
- `downloadBytes`, `downloadText` and `bytesToBlob` build the file a
  download hands to the browser. Sixteen places built their own, and
  three of them made it from a typed array's `.buffer`, which is the
  whole buffer whatever part of it the array looks at: the mistake
  that once wrote a selection of a ROM out as the whole ROM. The
  cassette recording, the Tape Converter's output and the character
  ROM download were the three; each is safe today only because its
  array happens to be a fresh one. A test now refuses any Blob built
  that way.
- One base64 module, `src/core/lib/encoding/base64.ts`, in place of
  nine loops around `btoa` and `atob`. Its encoder goes in chunks,
  which four of the copies did not: they pass every byte as an
  argument and fail on a large enough file. Each place keeps its own
  name and its own answer to text that is not base64 (a throw, null,
  an empty array, a tool error) as a one-line use of the module.
- One of a thing is said in the singular. An agent tool's input was
  refused with "must be at least 1 characters" (113 of the site's
  string fields ask for at least one), a list with "at least 1
  items", and a library filtered down from one entry read "Showing 0
  of 1 songs". A shared `formatCount` words them, and the relative
  times and the bulk delete question use it too. The assistant's
  "stopped after ten tool calls" notice and two tool descriptions take
  their numbers from the limits themselves instead of restating them.
- A shared `TextInput`, and `textInputClasses` for a text area or a
  field that sizes itself another way. The same class string was
  written out at twenty-one fields and in two private constants; all
  of them use it now and carry exactly the classes they had.
- The "new version is available" notice stays until it is answered
  and has a Reload button; it used to vanish after four seconds with
  nothing to press. Toasts can carry one action and can be kept until
  dismissed. A toast waits while the pointer or the focus is on it,
  where it could go while it was being read, and a longer message is
  given longer (seventy milliseconds a character, four seconds at
  least). A success or a note is announced politely to a screen
  reader; only an error or a warning interrupts, where every toast
  did. The dismiss button is finger-sized on a touch screen.
- Showing a toast no longer throws where the site is served over
  plain HTTP from another machine, which a browser does not treat as
  a secure context and so gives no `crypto.randomUUID`. A new
  `newId()` uses that function where it exists and builds the same
  kind of id from `crypto.getRandomValues` where it does not. Every
  other place that made an id did so the same way and failed the same
  way there: new documents, snapshots and copies in the editors, IDE
  projects and watches, and the file system's own ids. They all use
  `newId()` now.
- A confirmation that destroys something opens with the focus on
  Cancel. The confirm button had it whatever was asked, so an Enter
  meant for the page behind a dialog that had just appeared deleted a
  set, discarded unsaved work or reset the database. Warnings and
  plain questions still open on their confirm button, and a dialog
  can say where its focus starts.
- Seven tab strips share one hook, `useTabList`, for the tab pattern:
  the roles, which tab is chosen, one stop for the Tab key and the
  arrow keys along the strip. The Logic Simulator's side and bottom
  panels, the IDE's Output/Listing switch and the Tape Converter's
  content tabs were plain buttons, a tab stop each, with only colour
  to say which was open; the IDE's small-screen panel strip had the
  roles but fourteen tab stops and no arrow keys. `TabbedPanel` named
  its panel by an id no element had, and two on one page shared their
  ids. The GAL Assembler's hand-written copy of the key handling is
  gone. Up and down are left to the browser on a strip that runs
  across, so the page still scrolls.
- The confirmation dialog is built on the shared `Modal` instead of
  repeating its shell, and looks as it did. Two confirmations on one
  page no longer share one pair of ids, which had the second named
  and described by the first one's text. It can show a busy label
  while its action runs. The Character ROM Editor's "Delete Character
  Set?" and "Reset to Last Saved?" were bare overlays with no role,
  no focus trap and no Escape; they are confirmation dialogs now.
  `Modal` can be an `alertdialog` with a description, and its panel
  takes the focus of a click on its text, which used to go to the
  page behind and take Escape with it. A confirmation keeps the
  Escape that closes it, so a dialog it was asked from does not close
  on the same key press.
- The header's "Report a bug" button opens the bug report form with
  the tool, the page, the browser and the build filled in; it used to
  open the bare issue list. The page is given without its query and
  fragment, because a share link carries a whole document there and
  an issue is public. The build is a new identifier in the bundle:
  the short commit CI is building, or the one checked out for a local
  deploy. The form lists every tool of the site (it listed two) and
  has fields for the page and the build. The repository's address is
  in `SITE_CONFIG` once instead of written out twice.
- The number fields of a shape's properties in the Logic Simulator
  take a number as it is typed. Each of the forty clamped and applied
  a fallback on every keystroke and the field was rewritten under the
  cursor: 12 for a font size became 82, a width of 25 became 105, an
  end angle of 0 became 360 and the minus sign of a coordinate became
  0. They are `NumberField`s now, with their old minimums, and with
  the maximums the fields stated but did not enforce (font size 72,
  stroke width 20, border width 10, padding 50, angles 360). A
  rotation still wraps round the circle, below zero included.
  `NumberField` takes one limit or none for this, and no longer asks
  a phone for its number pad on a field that can be negative, where
  the pad's missing minus key made Transpose's negative values
  impossible to type.
- A shared logger, `createLogger(scope)` in `src/core/lib/log.ts`:
  errors and warnings always print and open with `[scope]`; debug
  lines print only when the address says `?debug=<scope>` or
  `?debug=all`. Its header says which level is for what. Nothing
  logs through it yet except Chiptune Studio's audio overlay, which
  reads its `?debug=audio` switch from it and so also appears for
  `?debug=all`.
- Chiptune Studio's BPM, Passes and Transpose boxes take a number as
  it is typed and set it once, when the box is left or Enter is
  pressed. They used to clamp and set on every keystroke, so 90 BPM
  could not be typed (the 9 became the minimum first), a minus sign
  became 0, an emptied Passes box became 1, and each keystroke was a
  step in the history. Escape puts the old number back, the arrow
  keys step by one, and Ctrl+S from inside a box saves the number it
  shows. The BPM box now offers 40 to 300, the range the song has
  always been held to; it used to offer 20 to 400. The boxes are a
  new shared `NumberField`.

### Phase 11 - Product-code consolidation

- Character ROM export: the combined PNG of several sets is drawn by
  the routine that draws a sheet of one set, in cells of the largest
  set, where it was a second copy of that routine. The multi-page
  reference PDF puts each sheet's canvas straight onto its page; it
  used to encode the sheet as a PNG, read that back and load it into
  an image only to learn the canvas's size. One routine fits a sheet
  to a page for both PDF exports. The files come out as before.
- The Binary ROM Editor's library now says, as the other two libraries
  do, when this browser has no IndexedDB and documents are being kept
  in localStorage; it only wrote a warning to the console. The three
  library pages share that notice, their Delete and Rename dialogs,
  Duplicate and "select all" (`StorageFallbackNotice`,
  `LibraryStandardModals`, and more of `useLibraryItemActions`),
  where each page wrote them out for itself. Every dialog and toast
  reads as before.
- One snapshot store for the three editors
  (`createIndexedDBSnapshotStorage` and `createMemorySnapshotStorage`
  in `core/lib/storage/snapshotStorage`), in place of three written
  by hand. The Character and Binary ROM Editors' stores behave and
  word their errors as before. Chiptune Studio's, which no page uses
  yet, was the odd one out and is brought in line: a song holds ten
  snapshots and the eleventh is refused, renaming a snapshot that
  is not there says so, a save where there is no database fails
  instead of doing nothing, and a database without the index is
  still read. One suite holds all three stores to the same contract.
- The Character ROM Editor's import pages (BDF, PSF, binary, font,
  image) each declared the same eight details of a set, the same
  saving state and the same save. They use `useImportWizardState`
  now, as the text import always did, built on a shared
  `useMetadataFormState`. A save with nothing to save says "No
  characters to save" where the pages' own copy blamed the name.
- The BDF and PSF import pages were two copies of one wizard. They
  are now two descriptions of a format (its strings, the fields of
  its Configure step, what it says of a font) given to one
  `BitmapFontImportPage`. Both pages produce the same markup as
  before at every step.
- Agent tools find an item by its id or its name through one
  function, `resolveByIdOrName` in `core/agent/lib/lookup`, where
  eight bindings each wrote the lookup out with the same messages;
  `orNull` and `watchForNewEntry` replace six try-or-null wrappers
  and three waits for a newly made snapshot or note. What an agent
  is told is unchanged.
- The four libraries' `list` and `set_library_view` agent tools share
  what they did alike (`core/agent/lib/library`): cutting a page out
  of what matched, mapping the pinned choice, telling whether a call
  touches the filters, and setting the page number in a commit of
  its own after new filters. Each keeps its filters, its description
  of an item and its setters; the results are unchanged.
- ROM export: Pack's Filler Byte dropdown listed $00 twice, as "Zero"
  and as "Z80 NOP", so two rows shared a key and both showed as
  selected. The seven layout panels now offer one list, with one
  entry for each byte: "$00 (Zero / Z80 NOP)", "$FF (Erased)" and
  "$EA (6502 NOP)". Three panels had lists of their own; the other
  four gain the $EA entry, and "$FF (All ones)" reads "$FF (Erased)"
  everywhere.
- Character import: a refused file, a font that cannot be read and a
  save that fails are announced to screen readers in all six
  wizards. They were red text and nothing more.
- Character import: the BDF, PSF, binary, font and image wizards take
  their header, back link, title, step indicator and footer from
  `ImportWizardLayout`, as the text wizard did, in place of five
  pasted copies. The pages render the same markup as before, except
  that on the BDF and PSF pages the line under the title and what
  follows sit 4px lower. `CLAUDE.md` lists the layout.
- The onboarding tour is a dialog: the focus goes into it when it
  opens, on Next, stays in it, and goes back to what opened it when
  it ends. Its keys did nothing until it was clicked, and Tab and
  the page's shortcuts went on working behind it.
- A dialog built around a field gives the focus back to what opened
  it. A field with `autoFocus` takes the focus as it mounts, and the
  shared focus trap then took the field for the element to go back
  to, so Rename, Save As, Go To and a dozen more left the focus
  nowhere when they closed.
- Binary editor: the bookmark panel's Add, Edit and Clear All are
  dialogs. The focus goes into them and stays, Escape cancels
  without reaching the editor behind, and the focus goes back to
  the button that opened them. Clearing all bookmarks now says how
  many were cleared.
- Chiptune Studio: the chord picker closes for a press anywhere else
  and for Escape, which no longer stops the song from inside it.
  The focus goes into the picker when it opens and back to the chord
  or the add button when it is done. `useOutsideClick` takes an
  `ignore` selector for the button that toggles a popover from
  elsewhere on the page.
- Character editor: Download QR says when it could not make the
  image, and lets go of the object URL it made; a failed load left
  the URL behind and the button did nothing. Loading an image,
  drawing an SVG onto a canvas and taking a canvas as a file are in
  `core/lib/canvas`, used by the QR download, the image importer,
  the PNG and reference-sheet exporters and the logic PNG and PDF
  exports.
- ROM export: the "i" beside an option is a button. The keyboard
  reaches it, a screen reader hears its text, and on a touch screen
  a tap shows the text; the eighteen hints were spans in tooltips,
  there for a mouse and nothing else. They are one `HelpHint` now,
  and `Tooltip` takes `showOnTap` for a trigger that does nothing
  else.
- The shared snapshots modal takes the snapshot type the tools'
  stores keep. It declared one of its own, with the creation time
  as a string or a date where every store has a number, which is
  why no tool could use it. Nothing uses it yet: porting a tool's
  dialog onto it changes how that dialog looks, and waits.
- Share links: the frame the character and binary editors' links
  have in common (a name and a description around the data,
  compressed and prefixed with a version) and the address a link is
  given are in `sharingUtils` once. Links made before open as they
  did and new ones are made with the same bytes, which golden tests
  for both tools now pin.
- The three library cards build their overflow menus through one
  `buildLibraryCardMenu`. Each says what its item may have done to
  it and its own two labels; the items, their order and their
  wording are as before, and each card's menu is now pinned by a
  test.
- Shared links: the three pages a share link opens read it through
  one `useShareFragment`. The character and binary pages read the
  link once, when they loaded; like the chiptune page they now
  follow it, so a second link pasted over the first shows the
  second.
- Recovering unsaved changes: the prompt says "Last edited" with the
  time in both editors. The Character ROM Editor said "Last saved",
  of work that was not.
- Where a document opens is written once per tool. The binary,
  character and chiptune views wrote their own routes out as
  literals beside the helpers and constants that already said them;
  they use `editHref` and the tool's path constant, and a test holds
  them to it. The binary editor's agent tools share one size check
  for a file they are given and one way of laying new details over
  a document's.
- Character editor: the CRT effects panel of the preview and the one
  of the PNG and reference-sheet exports were two copies, the same
  but for the preview's pixel aspect ratio. They are one
  `CRTEffectsPanel`, which an export shows without the ratio.
- Library filters: the seven dropdowns the character and binary
  libraries both have, Manufacturer to Pinned, are one
  `BaseMetadataFilterDropdowns`. Each library keeps its rule for
  which are left out while empty, and the binary library its File
  Size between Locale and Tags; both bars render as before.
- Character library: its "Failed to load library" and "No results
  found" states were copies of the shared ones, and the library and
  Export All pages now show the shared ones. Same markup, same text.
- Export file names: the rule that turns a set's name into part of a
  file's name was written twice, once with dashes and once with
  underscores. It is one `fileSlug`; the names come out as before.
  The schematics scripts lose a copy of `option()` and of the
  project-id rule.
- Agent tools: the Character and the Binary ROM Editor each wrote out
  how the undo history is listed and how a call moves through it.
  Both use one `describeHistory` and `moveHistory`; results, messages
  and schemas are unchanged.
- Character agent tools: laying new details over a set's, filling a
  new set's details with defaults, and a page of glyphs as text were
  each written twice. They are `mergeDetails`, `detailsWithDefaults`
  and `glyphPage`.
- Character ROM Editor: a copy made in the editor is offered the name
  "<name> (Copy)", as one made in the library is. Save As, Duplicate
  and the agent's `charrom_duplicate_set` wrote "(copy)" there, which
  is not what the tool's description says. Sets already saved keep
  their names.
- Agent tools: `charrom_import_psf` takes its anchor as `tl` to `br`,
  as every other character tool does. The long names it took alone,
  `top-left` to `bottom-right`, still work.
- Agent bindings read the page as it is when they read it. The four
  character importers that registered their tools inline have a
  `useImportAgentTools` hook each, as the Binary ROM Editor's importer
  has, and save through the page's latest functions after the file
  is read. Chiptune Studio's editor bindings read `latest.current`
  where they read the render they were made in.
- Assembly IDE: loading and ejecting a tape or a disk, and making a
  blank disk, were written out in the cassette deck, in the floppy
  drives and again in the agent's tools. All three act through
  `lib/media-actions.ts`.
- Tape and disk converters: the drop zone can be reached and opened
  from the keyboard (Tab, then Enter or Space); it was a div that
  answered only a click or a drop. Choosing the same disk image twice
  in a row now loads it both times. Both zones are the core
  `FileDropZone`, which takes an inline `style`; `useFileDrop` takes
  `onDropEvent` for a target that must look at a drop first.
- Dropping a file: the cassette deck, the floppy drives, the
  disassembler, the chiptune import page and the KiCad import page
  each kept their own drag state. They share `useFileDrop`; what
  each does with a drop is unchanged.
- Binary ROM Editor, Import: the upload box can be reached and opened
  from the keyboard, and takes a file dropped on it; it was a label
  over a hidden picker that only a click opened. After a file that
  did not parse, the same file can be chosen again. While a file is
  being read the box takes no other. `FileDropZone` has `disabled`.
- Assembly IDE: the Tools menu, the View menu and the machine list
  close on Escape and when the page is touched outside them. They
  closed only on a mouse press, through a hook of the IDE's own; they
  use the core `useDropdown` now, and that hook is gone.
- Three more popovers close as the rest do: the Logic Simulator's
  zoom levels on Escape and on a touch outside them, and its rail
  menus and the memory dump's menu on a touch outside them. Each had
  its own listener for a mouse press; they use `useOutsideClick`,
  which takes `capture` for a popover beside a canvas that stops the
  presses it is given.
- Assembly IDE, Edit Memory: Enter writes the value only from one of
  its fields. Pressed on Cancel it wrote to memory and then cancelled;
  pressed on a width it wrote at the width being left. The dialog is
  announced as one, opens with its first field ready to type in, and
  keeps Tab inside it.
- Assembly IDE dialogs (Load, Examples, Settings, the name prompt):
  Tab stays inside the dialog, and the focus goes back to what opened
  it. A saved source and an example can be reached with Tab and
  chosen with Enter or Space; both lists answered only a click. An
  example's first lines show while the keyboard is on it.
- Logic Simulator, Export Schematic and Add Device, and the IDE's
  Create Blank Disk: each is announced as a dialog with its heading
  for a name, keeps Tab inside it, gives the focus back when it
  closes, and closes on Escape, which the two Logic dialogs ignored.
  Their "×" buttons say Close, and the search field's says Clear
  search.
- Assembly IDE: how a value is read from and written to memory at a
  width and a byte order lived in the Edit Memory dialog's component
  file. It is in `lib/debugger-views.ts` beside the inspector's
  readers, with tests, and shares their signed conversion; the stack
  panel and the call stack make a word of two bytes through one
  `wordFrom`.
- Assembly IDE: the dock kept a crashed panel to itself through an
  error boundary class of its own. It uses the core `ErrorBoundary`,
  with the same small "Panel crashed" notice, Retry and toast.
- Monaco: the IDE's editor and the GAL assembler's each wrote out
  where Monaco is served from and the code that keeps its theme in
  step with the site's. Both use `MONACO_VS_PATH` and one
  `useRetroMonacoTheme`. The test that holds Monaco to being served
  from this origin covers the GAL editor too.
- Assembly IDE: the Altair and IMSAI front panels were two components
  that differed in paint and the shape of a switch, and the four
  trainers four wrappers that differed in keypad and colours. They are
  one `FrontPanel` with two looks and one table of trainers, each
  registered from its table. The hardware colours stay literal, as
  data; every panel and trainer draws as it did.
- Assembly IDE: the floppy panel, the cassette deck and the disk
  converter each wrote out which files they take, and the New Disk
  dialog which formats it makes. The lists are in `lib/` once each
  (`DISK_IMAGE_EXTENSIONS`, `DRIVE_IMAGE_EXTENSIONS`,
  `CASSETTE_DECK_EXTENSIONS`, `BLANK_DISK_FORMATS`), and a test holds
  every extension offered to something that reads it. No picker
  offers less than it did.
- Assembly IDE: four tape formats (Atari CAS, Spectrum TAP, Commodore
  TAP, TZX) still kept a 16- or 24-bit reader of their own beside the
  shared `bytes.ts`, and CSW a writer. They read and write through the
  shared module.
- "An object, not null and not an array" was written out in the IDE's
  persistence, the logic simulator's schematic parser, the chiptune
  validator and the KiCad project document, under three names. They
  use one `isRecord` from `src/core/lib/guards.ts`.
- Logic Simulator: a device test that says what the device's state
  should be passed when the state held a key the expectation did not
  name. The test runner compared the two with a deep equality of its
  own; it uses the core one, which sees the extra key.
- The name a new snapshot is offered ("Snapshot - Jan 15, 3:05 PM")
  was written out three times in two dialogs; it is
  `defaultSnapshotName()` in the snapshot utilities. The Files details
  pane, the binary editor's File Info and the recovery prompt format
  their dates through the core `formatTimestamp`, as they read before.
- `docs/follow-ups.md` no longer lists the two `SnapshotBase` types as
  an open blocker: the shared snapshots dialog takes the stores' type.
  Chiptune Studio's `getSharedDatabase`, which the shared snapshot
  store left without a caller, is removed.
- Logic Simulator: the schematic preview in the device catalogue
  carried code to drag and wheel it about behind a switch its one user
  had off. That code and the switch are gone, and the fit is worked
  out by the core `fitBoundsToRect`; it draws as it did.
- GAL Assembler: the four zoom buttons of the chip view were named
  only by their tooltips. Each has an `aria-label`, and the reset
  button uses the core icon it had a copy of.
- Icons: `ArrowIcons.tsx` drew the four chevrons of
  `NavigationIcons.tsx` over again, path for path. Its three users
  take the chevrons, and the module is deleted.
- Icons: one name, one picture. `SaveIcon` was a floppy disk in one
  module and a tray with an arrow in two others; `DownloadIcon`,
  `EditIcon`, `OverlayIcon`, `LightbulbIcon` and `PencilIcon` were
  each exported twice as well. The tray is `TrayDownloadIcon`, the
  onboarding module's five copies are gone, and the lightbulb, the
  metadata icon and the tray take a `strokeWidth` where a tour draws
  them finer than a toolbar. Every place that used one draws the same.
- Icons: pages and components drew core icons over again as inline
  SVG, path for path. In the shared code (core components, the
  layout, the hub pages and the home page) 34 of them use the icon,
  with the class they had; seven more icons take a `strokeWidth` for
  the places that drew them at another weight.
- Character ROM Editor: the edit, add, shared and export-all views
  use the core icons for 29 more inline copies.
- Character ROM Editor and GAL Assembler: the import wizards, ROM
  export and the GAL sidebar and chip view use the core icons for the
  last 36. A test now fails when a file outside the icons folder
  carries a core icon's path; one copy stays, with its reason.
- `Button`: with an `href` it is drawn as a link, and the link took
  only the href and the classes. An `aria-label`, a click handler, a
  title and a ref were dropped. The link takes them now.
- Logic Simulator: the property panel's own modules, which can show
  every pin option and a bidirectional pin, are made ready to stand
  in for the side panel's older copy: they name the selected device,
  count and list what is selected with it, set an option through the
  hook, and redraw when it changes. The side panel still draws its
  copy; the swap changes how the panel looks and waits for a browser.
- Logic Simulator: Ctrl+S in a property field, or with the
  simulation running, fell through to the browser, which offered to
  save the web page. It is the simulator's in every mode and in a
  field. Ctrl+O did nothing with Caps Lock on, and nothing in a field;
  it opens the file prompt in both.
- Grids moved by the arrow keys (the character grid) kept their own
  shorter list of what a field is. They use the site's, so the arrows
  in a list box or in editable text inside a grid stay that control's.
- Assembly IDE: Ctrl+S was caught and thrown away. It opens the
  toolbar's Save prompt, with Caps Lock on as well, and is listed on
  the shortcuts sheet; agents reach the same save through
  `ide_manage_source`.
- Assembly IDE: "Add/Edit Conditional Breakpoint" asked its question
  in the browser's own prompt box, the last one on the site. It asks
  in a dialog of the app's; an empty answer still clears the
  condition, and Cancel still changes nothing. A test now fails on
  any call to the browser's `prompt`, `confirm` or `alert`.
- Logic Simulator: the on/off switches of the property panel were
  plain buttons drawn to look like switches, and the catalogue's
  "Show advanced" a div that Tab could not reach. Each is a switch
  that says whether it is on (or mixed), named for its pin and option;
  "Show advanced" takes the focus and answers Space and Enter.
- Logic Simulator: the six decoration shapes each built their own
  flip-and-turn transform, and four of them their own resize handles.
  `decorationTransform` and `DecorationResizeHandles` are the one copy
  of each. Nothing is drawn differently.
- A new IDE project and a character set saved as a copy read the clock
  twice, so one nobody had touched could say it was updated after it
  was created. Each is stamped from one reading.
- Three functions that only called `newId` (`generateId` in the
  character editor and in Chiptune Studio, `generateSnapshotId` in
  core) are gone; their fourteen users call `newId`.
- Snapshots: the name a new snapshot is offered wrote its date the US
  way for every reader ("Snapshot - Jan 15, 3:05 PM"), above a list
  whose dates were in the reader's own form. It is written as the
  reader's locale writes it. Names already saved are not touched.
- Agent tools: the arguments every library takes the same way (pinned,
  direction, a page of a list, the view's page and layout, an item's
  details, the delete question) were written out in four spec files;
  they are in `core/agent/lib/libraryArguments.ts`, and the details a
  result carries come from `describeEntityDetails`. Every published
  schema is byte for byte what it was.
- Binary ROM Editor: the test for a printable byte was written out
  again in Copy as ASCII, the editor's agent tools, the hex dump lines
  and the library card. They use `bytesToAscii`, and the card's
  preview is built from `hexDumpLines`. The text shown is unchanged.
- Binary ROM Editor storage: the three listings each read every
  record and made a document's details out of it in their own lines;
  one routine reads and the three take what they need from it.
- Binary ROM Editor: a hex search threw away whatever was not a hex
  digit and searched for the rest, so "zz00ff" found every 00 FF and a
  typing slip found something else without a word; and "0xA, 0xB" was
  read as the one byte AB, in the search and in a paste. One parser
  reads both: each group is its own byte or bytes, and text with
  anything else in it is not hex. The search says the pattern is
  invalid; the paste pastes it as the text it is.
- Library filters: "is anything filtered" and "how many filters are
  on" listed every field by hand, twice in each of two tools, beside
  core helpers nothing called. The tools add their own fields to the
  core's seven, and the core counts from its one list of keys.
- Library filters: the character library kept each of its twelve
  filters in a state of its own and rebuilt the filter object on every
  render; the binary library kept the object and a hand-written setter
  per field. Both keep it in `useLibraryFilterState`.
- Storage keys: the three localStorage stores wrote their keys out by
  hand; they build them with `createStorageKey`, to the same strings.
  The editor-to-editor hand-off key sits with the other shared keys in
  `core/lib/storage/keys.ts`, unchanged. `ToolConfig.storage.autosave`,
  which nothing read, is gone.
- Download names: Chiptune Studio's rule for turning a name into a
  file name is the site's (`toSafeFileName` in
  `core/lib/downloadName.ts`). An IDE project's archive and a
  character set's QR image use it: a project with no name was saved as
  ".zip" and "8x8 (TRS-80)" as "8x8--trs-80--qr.png"; they are
  "project.zip" and "8x8-TRS-80-qr.png". **Their names change**: dashes
  for the archive's underscores, and the set's own capitals in the QR
  image's.
- Libraries: sorting a list went back to its first page only in the
  Binary ROM Editor; in the character, chiptune and KiCad libraries it
  left you on page three of a list in another order. **Sorting goes
  back to the first page in all four.** A new filter did so from an
  effect in each page, which drew the narrowed list once at the old
  page first; `useLibrarySortPagination` does both itself, in the
  render that sees the change.
- Agent coverage: `ActionsOf<T>`, the type that makes an unmapped hook
  action a type error, was declared in five coverage files and written
  out in three more. It is exported from `core/agent/lib/coverage.ts`.
- Thirty-five hooks kept "the page as it is now" for their callbacks
  in a ref they each wrote from a layout effect, four lines apiece;
  `useLatest` is those four lines. The agent host's two copies of "wait
  for the route to open, then for its tools" are one `arrive`.
- Agent tools that take a file: six bindings built the `File` their
  page's loader takes by hand after reading the argument; `asFile` in
  `core/agent/lib/files.ts` does it.
- Chiptune Studio: deleting several songs, from the page or by an
  agent, deleted them one at a time and read the whole library again
  after each. They go through the library's bulk delete, which reads it
  once; and when one delete fails partway, the list now shows what is
  left instead of what was there before.
- Chiptune Studio: the help's list of keys is made from the table
  that binds them, so a key cannot be bound and left out of the help
  again, as Esc was. Shortcut hints across the site show the Command
  key on an iPhone or iPad keyboard as they do on a Mac.
- Stored settings read back wrong: a stored `null` for an onboarding
  tour crashed the page that mounted it; a word where the tips'
  open-category list belongs threw when a category was closed; a sort
  field an earlier version stored and the library no longer has sorted
  by nothing. Each is checked for being what it should be, and passed
  over for the default when it is not. Each library's sort fields are
  one list, which the filter bar, the agent tools and the check share.
- Breakpoints: `useMediaQuery.ts` listed five hooks in its header that
  did not exist. It lists the ones it has, and a test holds it to that.
  The Logic Simulator's device catalogue read the window's width
  itself; it asks the site's hooks, with a new `useIsBelowSm`.
- `useVfsDocument` and `useOfferedAssistant` take the storage they
  read as an option, as the project's rule for hooks asks; the first's
  tests no longer write to the browser's own localStorage.
- The datasheet browser and the Substitute Finder each kept their own
  fetch-once cache over the same corpus files. `fetchJsonOnce` in
  `core/lib/fetchJson.ts` is the one cache; a failed fetch is still
  tried again by the next caller.
- A component's catalogue page had its address written out at six
  places, two of them the same helper under two names in two tools.
  `componentHref` and `catalogHrefForKey` in
  `resources/catalog/lib/routes.ts` are the one place, and a test
  keeps it so.
- The corpus and catalogue scripts share what each had a copy of: the
  evidence row types are the readers' own, part matching is
  `scripts/corpus/match.ts`, and the consistency check that
  `import:corpus:check` runs is the one the committed-evidence test
  runs, where the test's copy had fallen behind. The check is tested
  with planted faults for the first time.
- A document's id is written into a link as one value, whatever is
  in it. The Binary ROM Editor's, the Character ROM Editor's and
  Chiptune Studio's links to their edit and export pages, and the
  way back to an editor, took an id read from the address and put
  it into the next address as it stood, so one with an `&` in it
  named another parameter. Chiptune's hand-written links go through
  the two builders the agent's navigation uses. On the binary
  export page, an agent's request for the editor is refused where
  the document did not open.
- The Logic Simulator's Schematic device shows Tick Driven as a
  fact, not as a switch. The runtime reads it from the device's
  definition alone, so switching it off in the panel changed
  nothing.

### Phase 12 - Test-helper consolidation

- Agent contract suites share `resultOf`, `callOk` and
  `mountAgentSurface` from the contract runner. Nineteen suites had
  their own way to take a result out of a call, and gave `undefined`
  for one that had failed; a failed call now fails the test with the
  tool's code and message. One assertion had been passing on that
  `undefined` and says what the tool answers instead.
- `jest.setup.ts` gives every suite inert stand-ins for
  `ResizeObserver`, `scrollIntoView` and pointer capture, which jsdom
  lacks. Forty-seven suites declared their own, in three styles; a
  test keeps a new one from appearing.
- `src/core/lib/__tests__/moduleMocks.ts` holds the module mocks that
  suites wrote out by hand: `toastModule()`, `downloadModule()` and
  `navigationModule(pathname)`, with the recorders a suite imports.
  Forty-eight suites use them; the ones with a mock of their own shape
  keep it.
- Small test helpers that suites each rebuilt are shared: the
  character editor's ROM entry and noise builders, a spying
  `localStorage`, the IDE's ROM reader and a flat 64 KiB test bus for
  the 6502, 6800 and Z80 suites.
- Character editor page suites start to run the real library hook
  over an in-memory store (`lib/__tests__/libraryStorage.ts`) where
  they mocked the hook with an object of their own: the library page,
  Add, Export All, the three ROM export suites, the Shared page, the
  pages' agent contract and the wizards' failed-save suite. They assert
  on what was stored and what the page shows.
- The four storage suites share their raw IndexedDB helpers
  (`core/lib/storage/__tests__/idbTestUtils.ts`): opening a database
  beside the code under test, holding an old version open as another
  tab would, seeding one as an older build left it, reading a store,
  and a browser that refuses storage.
- `createMemoryFileSystem()` keeps its write journal in memory and
  takes a backend, a journal and a clock. Its journal was the
  browser's localStorage, which is why eighteen suites built their
  file system by hand; they use the helper.

### Phase 13 - File moves, renames and layering

- The character editor's `lib/import/binary.ts` only re-exported the
  ROM codec from `core/lib/rom/codec`; its 27 importers name the codec
  and the file is gone.
- `formatFileSize` could be imported by five paths. The four that only
  forwarded it are gone and its 18 importers through them name
  `core/lib/utils/formatting`.
- `core/lib/storage/database.ts` no longer re-exports the store names
  and the corruption state "for convenience"; the three modules that
  took them from there name `keyGenerator` and `corruption`.
- `AdaptivePresetSelector` no longer re-exports three dropdown
  primitives under `Preset*` names; the two selectors that used the
  aliases import the primitives by their own names.
- The character edit page, which was one 1,935-line component, is four
  files in `views/edit/`: `EditModals.tsx` draws its dialogs,
  `useEditShortcuts.ts` is its keyboard (moving between characters, and
  the shortcut table), and `useSetDocument.ts` is the open set's life
  (reading, saving, leaving, Reset, recovery, snapshots, Save As,
  Duplicate, Delete). The page keeps the state and hands it over.
- The image importer states its eight reading orders once:
  `gridIndexFor` and `gridCellAt` in `lib/import/imageImport.ts`, used
  by the parser and by the page's overlays, which had a copy each. A
  new suite runs the wizard's configure step in Jest, given pixels in
  place of a file to decode.
- What each click of the image importer's four pickers settles is a
  pure function, `advancePicker` in `lib/import/imagePicker.ts`, with
  the instruction for the next click beside it; the page reaches it
  through `useImagePicker`.
- The scale the image importer previews its result at (`previewFit`)
  and the sheet as it is shown once turned (`rotatedPreview`) are in
  `lib/import/imagePreview.ts`, out of the page.
- The image import page's configure step is drawn by components in
  `views/import/image/components/`: `SourceImagePreview` is the sheet
  under its overlays, `ImageLayoutSettings` the settings for how the
  sheet is laid out, and `ImageCellSettings` those for where its cells
  are and how their pixels are read. The page is 511 lines, from 1,460.
- The character editor's `lib/exports/` is `lib/export/`, the singular
  that sits beside `lib/import/` in the binary editor and Chiptune
  Studio. The 19 modules and their tests moved; nothing else changed.
- The 18 imports outside the IDE that reached into a folder below
  (`./steps/…`, `./views/…`, `./data/…`) use the `@/` alias, and a new
  lint rule, `retrostack/no-nested-relative-imports`, warns on the
  pattern.
- The character editor's `useEditorModals` was one line around core's
  `useModalManager`; the edit view calls the manager, as the binary
  editor does, and the wrapper is gone.
- Two component files are named after what they export:
  the character editor's `EditorFooter.tsx` is
  `KeyboardShortcutsDisplay.tsx` and the binary editor's
  `InlinePanels.tsx` is `EmptyState.tsx`.
- The character editor's edit page has its agent specs and coverage in
  `lib/agent/editor/`, as the binary editor's has: `editSpecs.ts` is
  `editor/specs.ts` with the edit route's own `AGENT_SURFACES`, and
  the editor's seven coverage maps are `editor/coverage.ts`. The import
  hub and the six importers have `lib/agent/import/` the same way
  (`importSpecs.ts` is `import/specs.ts`). CLAUDE.md's rules 6 and 7
  describe the shape.
- The ROM export wizard's layout modes are described once.
  `LAYOUT_MODE_INFO` carries the one line, the explanation and the use
  case the mode selector shows, in place of a `description` nothing
  read and a second catalogue inside the component.
- The mode selector's diagrams, two thirds of its 796 lines, are in
  `views/rom-export/components/modeDiagrams.tsx`; the component is
  216 lines.
- The character library's storage singleton is
  `lib/storage/characterStorage.ts`, apart from the 600 lines of the
  pre-VFS store it used to share a module with. The binary editor's
  lazy import of it, the one import across tools, loads that module
  alone, from `lib/integration/characterRomAdapter.ts`, beside the
  adapter it builds.
- The binary editor's `lib/storage/storage.ts` mixed six jobs and is
  being taken apart. The two raw downloads leave first, for
  `lib/export/download.ts`, as `downloadDocument` and
  `downloadSelection`: the storage module's `exportDocument` shared its
  name with the format exporter's. The display settings and the recent
  files are `lib/storage/settings.ts`; opening the shared database,
  the localStorage fallback, the corruption state and the legacy
  migration are `lib/storage/database.ts`, and the legacy database's
  name is with the other keys. What was left was the document store,
  and the file is now `lib/storage/documents.ts`.
- Modals that one view opens live in that view. The binary editor's
  Go to Offset, Save As, Search, Share and Snapshots modals moved from
  the tool's `components/modals/` to `views/edit/modals/` with their
  tests; the metadata modal, which the library opens too, stays. Lint
  keeps `views/<view>/modals/` private to the view as it does
  `components/`, and CLAUDE.md's principle 5 says which hooks belong
  to a view and which to the tool. Chiptune Studio's share modal is in
  its editor's `modals/` and its audio debug overlay in the editor's
  `components/`; the character editor's `ImportDropZone` is with the
  binary importer, the one page that uses it.
- `hooks/` folders hold hooks. The binary editor's bookmark colours and
  sort type are in `lib/types.ts`, out of `hooks/useBookmarks.ts`, so
  its agent specs no longer import a hook file for data. The logic
  simulator's `apply-device-config-change.ts`, a plain function, is in
  `lib/`.
- The `UIIcons` barrel, which re-exported 55 icons from six category
  modules, is gone: its 39 importers name the module each icon comes
  from, and the icon showcase lists those icons under their own
  modules.
- The Tools, Systems and Resources hubs took their cards from the nav
  by three copies of the same filter, and the home page asked whether
  a section was on by three more. `enabledNavChildren` and
  `isNavSectionEnabled` in `core/lib/navGroups.ts` say it once. The
  drawings five section routes carried inline are the four icons of
  `core/components/icons/SectionIcons.tsx`.
- `PlaceholderPage`, `WizardLayout` and its `StepIndicator` are in
  `src/layout/`: they render the site's header and footer and are
  layouts by any description. Core and layout no longer import each
  other at will: lint lets `core/` import `@/layout` only from
  `core/editor/layout` and `core/library/layout`.
- Core's one-file `components/modals/` folder is merged into
  `components/dialogs/`, and the screensaver's overlay is among the
  screensaver's `components/`: `views/` is for route mirrors, and the
  screensaver has no route.
- The imported tools' tests move beside what they test, as every other
  tool's are. The GAL assembler's 25 suites, with their fixtures and
  helpers, leave the tool's root `__tests__/` for a `__tests__/` next
  to each subject, and the logic simulator's 105 do the same with
  their snapshots and fixture. The device allowlist,
  `known-failing-devices.ts`, which a script and CI read, is no longer
  kept in a test folder: it is in `logic/lib/testing/`.
  The IDE's suites share thirteen harnesses and fakes and a setup
  module; those are in `ide/testing/` and out of the coverage count.
  Its 173 other suites sit beside the emulator, CPU, converter,
  store, component and page modules they test. No imported tool has a
  root `__tests__/` folder any more.
- The GAL compiler's entry point is `lib/compiler/compile.ts`, named
  for the one function it exports. It was the tree's last `index.ts`
  that was not a registry.
- The GAL assembler's component folders are lower-case like every
  other tool's: `editor/`, `output/`, `sidebar/`, `visualizer/`.
- The KiCad file model's three type modules are camelCase like every
  other utility file: `kicadTypes.ts`, `boardTypes.ts`,
  `schematicTypes.ts`.
- The IDE's storage names are spelled in one module,
  `ide/lib/storage/keys.ts`, with every value as it was: nine keys had
  been written out as literals across six files. Its five guarded
  `localStorage` writes go through one `writeJson`.
- The IDE declares `DisassembledInstruction` and `CpuType` once; three
  disassemblers had copies of the first and one a hand-written list of
  the second. The logic simulator's `DecorationDrawPreviews.tsx`, one
  letter from the file that dispatches to it, is
  `DecorationTypePreviews.tsx`.
- The IDE's build-and-load pipeline (assemble or compile, tell the
  user, reset, load, refresh the debugger) is `ide/lib/build-and-load.ts`
  rather than 115 lines inside the page, and has unit tests of its own
  against a recording worker.
- The scripts import `src` through the `@/` alias, as `src` and the
  schematics importer already did, and lint refuses a parent-relative
  path into `src` from `scripts/` or `e2e/`.
- The pinned KiCad projects are read in one place,
  `schematics/lib/pinnedProjects.ts`: the manifest had been parsed
  three times with three inline types, and one suite spelled a board's
  commit out, so re-pinning that board would have turned its check
  into a skip. The hosted-data folder is one constant, and the golden
  netlist's types are declared once.
- The catalogue's scripts are together in `scripts/catalog/` under
  camelCase names, as the schematics importer's are in its folder:
  `generateCatalog.ts`, `confirmComponent.ts`, `catalogEmit.ts`,
  `checkDatasheetLinks.ts` and `prunedDatasheetUrls.json`. The npm
  script names are unchanged. The six generated data files name the
  new paths in their headers and are otherwise byte for byte the same.
- The corpus importer's entry point and its overlay are in
  `scripts/corpus/` with the rest of the importer (`importCorpus.ts`,
  `corpusOverlay.json`), and `conflictReport.ts`, `openDb.ts` and
  `romChips.ts` are camelCase. A new suite holds the generated ROM-chip
  list to its emitter: what is committed must be what the emitter
  writes for the chips the file holds.
- The home page has a view module like every other section,
  `src/home/views/Page.tsx`, and its route is two lines. The systems
  and tools it features moved from the app-wide constants to
  `src/home/lib/featured.ts`, and the TRS-80 card takes its address
  from the systems list.
- The KiCad Viewer's addresses are built in one place
  (`SCHEMATICS_PATH`, `SCHEMATICS_IMPORT_PATH`, `hostedProjectHref`,
  and `importedProjectHref` over Files' own rule), where thirteen
  sites had spelled them out. The viewer's project route and the
  TRS-80 page's route no longer hold the lookup, the title fallback
  and the size line: `findHostedProject`, `hostedProjectSummaries`,
  `projectDisplayTitle` and `entryHasBoard` do.
- The lint guards that keep React and the DOM out of worker bundles
  cover what the workers actually load: the IDE's `lib/hex.ts` and
  `lib/parse-num.ts`, Chiptune's `lib/types.ts`, the KiCad Viewer's
  `lib/render` (bar its canvas renderer), and, by a new guard, the
  core modules those workers import. The KiCad import worker no longer
  pulls the page's file reader and its zip library in for one helper,
  which is `lib/kicad/bundle/projectCandidates.ts` now.
- The logic simulator's four pin-drawing components (`InputPinLine`,
  `OutputPinLine`, `BidirectionalPinLine`, `TerminatedPinMarker`) are
  in `lib/devices/shared/`: only device files use them, so `lib/` no
  longer reaches into `components/` for them.
- The logic simulator's device contract (`DeviceDefinition` and the
  eight types it is built from) is `lib/devices/device-definition.ts`;
  the registry's `index.ts` only lists the devices. `lib/types.ts`
  imported the registry, which imports it back, and importers were
  split across two spellings of the registry's path: both are gone.
  The devices' own `ValidationResult` is `JsonConfigVerification`, so
  the runtime's no longer needs an alias.
- Three of the largest modules are split along seams they already had.
  The logic runtime's wiring checks are `lib/runtime-validation.ts`, a
  function over a view of the graph that `LogicRuntime.validate()`
  hands it. The emulator worker's execution-log ring and its
  save-state slots are `worker/execution-log.ts` and
  `worker/saved-states.ts`, each with unit tests it could not have
  while it was a handful of variables in the worker.
  The logic simulator's decoration properties panel keeps each
  decoration type's section in a file of its own under
  `property-panel/decoration/`.
- The logic simulator spells an id in one place, `formatId` in
  `lib/id-generators.ts`, where seven sites had written the prefix
  and the number out; and the two helpers that split a wire at a
  junction and merge two back are in `lib/junction-utils.ts` with the
  rest of the junction logic.
- The key for a character-ROM region handed between the two ROM
  editors is `ROM_HANDOFF_SESSION_KEY_CHARACTER_REGION`, named like the
  other two hand-off keys; its value is unchanged. Suites that sat
  away from their subjects moved or merged: the Monaco copy script's
  to `scripts/__tests__/`, the two `structuredClone` polyfill suites
  into one, and the binary editor's conversion and formatting suites
  beside `lib/utils/`.
- The KiCad viewer's suites read the mini fixture project through one
  helper, `src/tools/schematics/testing/miniProject.ts`, which names
  the folder once and gives its files, its zip entries and its golden
  netlist; ten suites had rebuilt the path and those readers inline.
  `stableJson.ts`, which only the bundle writer uses, sits in
  `lib/kicad/bundle/` with it, so the worker guard covers it without a
  glob of its own.
- The character editor's browser spec is two, one per page:
  `e2e/character-editor-library.spec.ts` and
  `e2e/character-editor-edit.spec.ts`, as the KiCad viewer's are. The
  tests are the same 506 across the device projects.
- The character editor's test fixtures sit in
  `test-fixtures/character-editor/`, as the KiCad viewer's sit in
  theirs. `THIRD_PARTY_NOTICES.md` credits the OpenDyslexic fonts among
  them, and the SIL Open Font License text is beside the fonts.
- The substitution search, which only the Substitute Finder runs, is in
  `src/tools/substitute-finder/lib/substitution/`, out of the
  catalogue's folder. The Finder's legend and its agent contract suite
  sit under `views/`, as the Files tool's do.
- Fixed: a hub page that groups its cards dropped any card whose group
  it did not list. It groups through `groupNavChildren` like the menus,
  which keeps such a card after the groups under no heading.

### Phase 14 - Messages, logging and error surfacing

- A library, a song or an export that cannot be loaded says so in the
  console as well as on the page, with what was thrown: the binary and
  character libraries, the chiptune library, the song editor and the
  chiptune export page. They showed a sentence and logged nothing.
  These are the first lines written through the shared logger.
- A save, rename, delete or pin that fails in the binary or character
  library throws the error the store threw. It threw a new error with
  the same words, which lost the stack and the file store's error code.
  `asError` in `core/lib/errors.ts` is the helper.
- The errors shown for a font that could not be read and a share link
  that could not be decoded keep what was caught as their `cause`.
- A database without a tool's store, or a browser without a database,
  is reported once in a session. The binary editor wrote three console
  lines on every call, its snapshots an error for every document card
  even in a private window, and the character editor an error and a
  warning for every snapshot read. The shared logger gains `errorOnce`
  and `warnOnce` for this.
- Fixed: when the shared database lacked the binary editor's store, the
  error shown told the user to clear the browser's IndexedDB, which is
  where every tool's documents are. It says to reload and to report it.
  The character editor's advice to refresh "to trigger database
  migration", which no refresh would do, is gone.
- Fixed: the binary editor's Intel HEX and S-Record importers named the
  wrong line for a bad record in a file with blank lines, each blank
  line above it making the number one too small. They count lines as an
  editor does.
- Fixed: an import error about the file as a whole ("Empty file", "No
  data records found") said "at line 0"; it names no line. A checksum
  is written as the two digits the file has ("expected 05, got 0A",
  not "5" and "a"). A C array's bad value said "C Array parse error:"
  twice, and an assembly warning carried "Assembly parse error:" after
  its line number.
- Fixed: on the binary import page the card "C/C++ Array" was followed
  by "Expected format: C/C++ Header", and the preview showed a format's
  id ("intel-hex") for its name. The cards, the hint and the preview
  read one table.
- Fixed: the agent's `charrom_import_binary` read a ROM dump of any
  size, where the page's drop zone refuses one over 1 MB. It refuses
  it in the same words.
- Fixed: the binary editor's Open File read a file of any size. Every
  other way in refuses one over 16 MB and says so; the picker does too
  now, before it asks about unsaved changes.
- Fixed: when the save the binary editor makes on leaving failed, only
  the console was told, though the leave dialog had said the changes
  are kept. A toast on the page that follows names the document and
  the reason.
- Fixed: File Info showed four rows of "-" when the checksums could
  not be calculated, as it does before it has calculated them. It says
  that they could not be, and why.
- The binary editor's failure toasts say what failed and why. A save,
  delete, duplicate, export or read that failed said "Failed to save
  document", "Export failed" and the like whatever the store had
  answered; they read "Could not save the document: <reason>", with a
  full or closed store named as what it is. Saving a document's
  details says "Document updated" in the editor as it does in the
  library, where the editor said "Metadata saved".
  `lib/messages.ts` holds the words the pages and the agent's tools
  share.
- The binary editor's console lines go through the shared logger, all
  under `[binary-editor]`, where some had that prefix, some
  `[Binary Editor Snapshots]` and most none. A failure that was dealt
  with is a warning (character ROMs left out of the library, a file
  too large to hand over, a legacy migration put off); two lines
  written on every visit about where snapshots are kept are debug
  lines, off unless `?debug=binary-editor` asks.
- Fixed: a search that threw was shown as a search with no matches and
  nothing was logged; the console now says which kind of search failed
  and why.
- Fixed: in Save As, when the check for an existing name failed, the
  warning about the last name checked stayed under the new one. It is
  taken back, and the failed check is logged.
- Fixed: counts that read wrong at one. The binary editor said "Found
  1 matches", "1 bytes" and "remove all 1 bookmarks"; the logic
  simulator's warnings panel "(1 errors, 1 warnings)"; a repaired song
  "Dropped 1 clip(s)". They go through `formatCount`, as do six local
  copies of it in chiptune, the KiCad viewer, the datasheet browser,
  the disk converter and the corpus importer.
- Fixed: the "+" after a search's match count, which says there are
  more matches than are listed, was drawn whenever there were exactly
  10,000, more or not. The search now looks for one match past its
  limit and reports whether it found it.
- Shortcut hints name the keys of the keyboard in front of them. On a
  Mac the binary editor's toolbar said "Cmd+S" while its bookmarks
  panel, status bar and tips said "Ctrl"; they take their keys from
  the same bindings now. The Assembly IDE typed "Ctrl+B" into six
  components; its toolbar, status bar, problems panel, debug buttons
  and shortcuts sheet read one table through `shortcutLabel`, and say
  "Cmd" on a Mac, where the page has always taken Command. The
  terminal's Ctrl+I stays Ctrl: it is the Control key that sends it.
  `useIsMac` gives the answer to pages rendered at build time without
  a hydration mismatch.
- Fixed: the IDE's assemble button and toolbar said "Assemble" while
  the editor held BASIC, which the same key compiles. They say
  "Compile" there, as the status bar did.
- Fixed: the binary editor's overwrite chip promised Ctrl+Shift+V for
  Paste & Insert, a key the page does not bind. It names a key when
  one is bound.
- The binary editor's Search dialog says what is wrong with a pattern
  ("Hex needs pairs of digits, such as FF 00 AB.") where it said
  "Invalid pattern format" of every one, and `binrom_search_bytes`
  gives an agent the same reason.
- Fixed: Go To Offset over an empty document showed its last offset as
  "0x000000-1". The row is left out, and an offset typed there is
  answered with "The document is empty." Typing and Go worded an
  offset past the end differently; both say where the document ends.
- Fixed: a song just over the register log's limit was refused as "20
  minutes long, past the 20-minute limit". The lengths are given to
  the second, the song's rounded up: "20:10 long, past the 20:00
  limit".
- The logic simulator's export says why it failed in terms its reader
  can act on: "The sheet is empty, so there is nothing to export.",
  "Your browser could not draw the image; try SVG instead." It said
  "Could not create PNG blob" and "Could not find schematic SVG".
  `logic_export_image` answers an agent with the same sentences.
- Fixed: the truth table's row tooltips said "Settled in N ticks" of
  every row, the ones marked OSC and T/O for not settling included.
  Each says what its status means: "Settled after", "Still oscillating
  after", "Did not settle within".
- Fixed: with more inputs than a truth table takes, the panel promised
  "all 512 input combinations" and Evaluate then failed. It says the
  limit and does not offer to evaluate. The limit in the message comes
  from the constant that enforces it, and "1 inputs, 1 outputs" reads
  "1 input, 1 output".
- Fixed: the logic simulator's property fields explain themselves. A
  reference that is not one only turned its field red; the rule is
  shown under it ("A reference is 1-3 letters then a number, such as
  U1 or IC2."). A number brought into its range, rounded or put back
  was changed without a word; the field says what it did and what it
  takes. Each field's label is its label to a screen reader.
- Fixed: `logic_set_config` stored any text as a device's reference.
  It holds a reference to the panel's rule and stores it in capitals,
  as the panel does. The rule and the pattern had a copy in each of
  two components and are in `lib/config-values.ts`.
- Changed (agent-visible): a logic signal that is invalid reads "X"
  everywhere. The panels each wrote it themselves, as X; the shared
  formatter wrote "?", which is what `logic_read_signals` returned
  while its description promised "floating". The four panel-local
  formatters are gone, the description reads "1, 0, Z (floating), X
  (invalid), or a bus's value", and the analyzer's legend says
  "Invalid" where it said "Conflict", as the warning for it does. An
  agent that looked for "?" must look for "X".
- Changed: a logic device category has one name. The picker said
  "Sources", "Generators", "Flip-Flops" and "Passive" where the
  showcase said "Power Sources", "Signal Generators", "Flip-Flops &
  Latches" and "Passive Components", and the Properties panel made a
  third name from the category's key ("Flip Flops", "Mux"). All three
  read `lib/devices/categories.ts`, which has the showcase's names, so
  its search and `devices_list_showcases` find what they found. Each
  view keeps its own order.
- Fixed: placing a device type the registry does not have placed
  nothing, as it should, and left the placement on: a preview that no
  click could put down or end. The placement ends.
- Fixed: `HeadlessLogicRuntime.setInputs` warned about a label that
  names no sheet input and went on, so a test with a misspelt label
  could pass. It throws, naming the label and the sheet's labels, and
  sets nothing.
- `getRawInput` no longer warns when asked about a bus pin: it ran in
  every render of a device and named no device. It answers Invalid,
  as before.
- The logic simulator's refusals and warnings use the page's terms. A
  pin is "D1.Q" (with the device's reference where it has one), where
  a refused wire said "D1-Q"; a width mismatch has one sentence when a
  wire is drawn and when a circuit is checked. A device that threw is
  reported as "AND stopped working; its outputs read X until you
  reset." where the Warnings panel showed the JavaScript exception,
  which stays in the console. A schematic of a version this build does
  not read is told the version it gives and the versions that are
  read. Messages say "id" throughout and quote names alike.
- Fixed: an agent was told "A ellipse needs width." and was refused a
  missing device in two different sentences; `noDevice(id)` words it
  once.
- The logic simulator's panels share their words. A selection of
  several kinds reads "Mixed (2 types)" and "Mixed (2 categories)" in
  both Properties panels, where one said "Mixed (2)" and both counted
  categories as "types". The device picker's switch is "Advanced" at
  every width, and its hints name it: a search that finds no basic
  device says so and points to the switch, where it said "No devices
  match your search" of a search that had not looked at the advanced
  ones. Open's tooltip gives its key. The pin option names and the
  tri-state switch have one copy each.
- Every page load wrote a line to the console about persistent
  storage: a log when the browser granted it and a warning when it did
  not, which is the browser's ordinary decision. A grant is no longer
  written, and a refusal only for `?debug=storage`.
- Fixed: the hourly check for a new version rejected uncaught whenever
  the browser was offline. It is caught, and written for
  `?debug=service-worker`.
- A page that fails offers ways out. The header and navigation are
  drawn by each page, so the fallback for a failed page was all there
  was on screen, with "Try Again" and no way anywhere else. The new
  shared `ErrorFallback` adds a reload, plain links to Home and Tools,
  and the bug report form with the page, the browser and the build
  filled in; it shows the error's own message. `ErrorBoundary`, the
  route error page and the root error page all offer the same.
- Fixed: a page left open across a deploy, asking for code the deploy
  had removed, was told "Something went wrong" and offered a retry
  that could only fail again. It says an update arrived and offers the
  reload (`isStaleBuildError`, which knows the bundler's wording and
  Chromium's, Firefox's and Safari's).
- Every route's failure says what failed. Eleven routes (the Assembly
  IDE, the Logic Simulator, the GAL Assembler, the converters and
  others) said only "Something went wrong"; they say "Logic Simulator
  Error: The Logic Simulator encountered an error. Please try again."
  `ErrorBoundary` takes a `subject` and builds the title and sentence
  from it, which fourteen routes that each wrote the same sentence by
  hand now use; their sentences are unchanged and some titles are
  fuller ("Character Library Error" for "Library Error").
- Buttons, dialog titles and menu items are in Title Case (owner
  decision D2), and `CLAUDE.md` says so under UX Patterns. The newer
  code had drifted to sentence case. In the file dialogs and the Files
  page: "Save File", "Open File", "Save As", "New Folder", "Show
  More", "Delete File", "Delete Folder", "Try Again".
  In the assistant: "Download and Start", "Delete Download", "Back to
  the Conversation", "Change Model".
  In every tool's library: "Clear All Filters", "Clear Filters", "Try
  Again".
  In the onboarding tour: "Skip Tour".
- Fixed: an Assembly IDE share link that arrived cut short opened the
  page on the program from before, as if no link had been followed.
  The page says the link is damaged or incomplete and leaves it in
  the address bar, and `ide_open_share_link` says the same where it
  said "That is not a share link".
- Fixed: the assembler's operand errors say what is wrong. An
  expression that failed was "Invalid expression" whatever had failed
  in it; it names the cause ("Undefined symbol: FOO (in FOO+1)"). A
  number that is not one (`1F` for `1FH`) is an "Invalid number",
  where it was an undefined symbol. A division by zero, a bracket
  never closed and text left over after an expression are warnings,
  where they passed without a word. A branch too far says how far the
  target is and how far a branch reaches. And an instruction the CPU
  does not have ("Unknown instruction: BLINK") is told apart from one
  given operands it does not take ("Invalid operands for PUSH: A").
- Fixed: the assembler's IF, INCLUDE and MACRO errors land on the line
  that was written. An ENDIF with no IF was marked by its place in
  the text after macros and INCLUDEs were expanded; an IF never
  closed was on line 0 and did not say which ("IF on line 12 has no
  ENDIF" now, on that line); an error inside an included file took
  that file's line number and is reported at the INCLUDE, naming the
  file. An ELSE with no IF, or an IF's second, is a warning where
  nothing was said. A directive written a way the assembler does not
  take says what it needs, where it said it "was not resolved by the
  preprocessor". The Problems panel gives no "Ln 0" to a message
  about the build as a whole.
- The Assembly IDE's toasts read as sentences. A failed save said
  "Browser storage is full. your saved layouts was not saved."; it
  opens with a capital and says "were" of more than one thing. A
  machine switch that could not save first said so in two toasts, the
  reason only the first time; it is one, each time. Build toasts
  count in words that fit ("1 byte", "2 errors"). A program that
  assembles to nothing says so, as does the download key when there
  is no binary; both said nothing. The Problems badge counts errors
  and is not drawn as a red 0 for warnings alone. The toast for a
  shared program no longer shows the machine's id.
- The emulator's failures are said once, in words for whoever is at
  the page. A savestate that failed read "Savestate: Save failed:
  Error: …" and reads "The state was not saved: …"; a machine or a
  tape that could not be read no longer carries the exception's class
  before its reason. A crashed emulator says it stopped and to reset
  or reload, where it gave the exception's text, and a command the
  worker could not read no longer reports "messageerror". The stacks
  go to the console.
- The converters say what failed where it can be read. In the
  Assembly Converter a pair of CPUs with no conversion between them
  was "1 warning", with the reason in a tooltip and the CPUs by their
  ids; it is an error on the page, by their names ("MOS 6502 code
  cannot be converted to Zilog Z80: …"), and every warning is listed
  where only the first was shown. Its agent tools answer with `error`
  beside `warnings`. In the Tape Converter an encoding that could not
  be made shows its reason under the table, where the cell said only
  "ERR", and a file that is no tape is told which formats are read.
  The Disk Converter's size refusal gives both sizes their unit.
- Fixed: with auto-assemble on, every pause in typing a line that was
  not finished left an error toast that stayed. A build nobody asked
  for raises no toast now; the Problems panel has what it found. A
  build that was asked for shows its word in place of the last
  build's, where they piled up. Load State lists the states saved for
  the machine, where it asked for a name the page already knew.
- Fixed: with browser storage full, changing a display setting in the
  Assembly IDE threw out of the click that changed it. The setting
  holds for the visit and a toast says it was not saved. A project
  archive that cannot be read (removed after it was picked) says so,
  where the failed read went unheard.
- What the emulator carries on past, it says once. A debugger hook
  that threw on a memory read or write, a trace entry that could not
  be made and a disassembly that failed were each caught so the
  machine keeps running, and caught without a word. Each is logged
  with its stack and told to the page once for the machine that is
  loaded. Speech that cannot be played and registers that cannot be
  shown are logged once too.
- The Assembly IDE, the GAL Assembler and the Logic Simulator write
  to the console through the shared logger, so each line says where
  it came from (`[ide]`, `[emulator]`, `[gal]`, `[logic]`) where the
  prefixes and levels had differed file by file. A failed save and a
  file that cannot be read log what was caught beside their toast: a
  storage failure now keeps its `cause`. A stored value that is
  dropped as unreadable is an error, since it was the user's.
- The Assembly IDE calls things by one name. The Tools menu said
  "Syntax Converter" for the Assembly Converter; the mode switch said
  "Basic"; saved work was a "source" ("Save Source", "No saved
  sources yet") where it is a program, assembly or BASIC. Agent
  errors in the IDE and the GAL Assembler quote every name the user
  chose through one helper, where they were quoted four ways and
  three of them could be read as part of the sentence. The GAL
  Assembler's two "does not compile" refusals are one.
- Fixed: `e2e/gal-ide-papercuts.spec.ts` read a fixture from the
  folder the GAL tests left in Phase 13, so the spec did not load.
- Changed (approved): a file that is no disk is no longer put in a
  floppy drive. JV1 has no header and takes anything, so any file
  mounted, as a disk of no tracks under the file's name. A file whose
  image holds no tracks is refused with the reason, before the drive
  is given its name; the drive keeps what it held. The agent's
  `ide_use_disk` is refused the same way, where it answered as if the
  file had gone in. The cassette deck's Load says which tape files it
  takes, where it said ".CAS", and an empty deck reads "No tape".
- Fixed: a shared character set or binary whose link would not decode
  was reported in the decoder's own words, with the class of what it
  had caught ("Failed to decode shared character set: Error: Invalid
  share format: name not terminated"). The page says "This link is
  damaged or incomplete. Ask the sender for a new link." A set that
  was read and is more than a share may hold still says which limit
  it is over. The decoders throw a typed `ShareDecodeError` with a
  kind, and keep what they caught as its cause.
- The Character ROM Editor's tips and tour say what the editor does.
  They taught Left and Right for the next character (it is Up and
  Down, and does not wrap), `[` and `]` for rotate (R and Shift+R)
  and Shift+Arrow for the shift (W, A, S and D); that Go To finds a
  typed character (it takes an index, decimal or hex); that the whole
  session can be undone (the last 100 steps); that Similar compares
  sizes (it compares pixels); and that the Overlay button brings an
  overlay back (it removes it). The JSON export no longer says it can
  be imported back. A test holds every key a tip names to the
  editor's binding table.
- The Character ROM Editor has one place for what it says more than
  once (`lib/messages.ts`). "Please provide a name for the character
  set" stood in three places and "Failed to save character set" in
  four, and the edit page said "Could not" of a snapshot and "Failed
  to" of everything else. A failure reads "Could not <action>", with
  the reason where there is one; a save names what it saved ('Saved
  "Alpha"', for "Saved successfully"); a set with no name is told "A
  character set needs a name." The `couldNot` helper the Binary ROM
  Editor had is in core now, and both editors use it.
- The Character ROM Editor's storage no longer shows ids to the user.
  A set or a note that had gone was reported by its internal id ('No
  character set with id "5f0c…".'); it is "That character set is no
  longer in the library." An example file the server does not give
  is reported by its status, where the message ended after a colon
  over HTTP/2. The notes say "Could not" like the rest of the editor,
  and log what was thrown under the editor's name.
- Fixed: the two ROM editors disagreed on Clear History, and "Save"
  meant two things. Clear History is asked as a warning in both (the
  Binary ROM Editor asked it as a danger), and a confirmed action that
  was carried out is a success toast in both: the Character ROM
  Editor showed Reset, Clear History and a snapshot restore as info.
  The Logic Simulator's Save, which writes a file to the downloads
  folder, is "Download Circuit" and "Download Snapshot with State",
  and its questions about unsaved changes say "Download it first to
  keep them." Save stays the word for keeping a document in the
  browser. The agent tool keeps its name, `logic_save_file`.
- The Character ROM Editor logs through its logger, and says when a
  stored set does not read. Five places (the library's cards, the
  import and export previews, the ROM selection) drew a damaged set
  with no characters and said nothing; the similarity search logged
  every damaged set again on every search. `safeDeserializeCharacters`
  warns of a set once a session. The font worker says once that it
  has failed and is switched off. No bare `console` call is left in
  the editor.
- The Character ROM Editor writes its counts through `formatCount`.
  The plural was hand-written in 25 places and missing in others, so
  it read "1 bytes detected", "(1 pixels differ)", "Preview (1
  characters)" and "Last 2 byte(s) will be dropped". Prose says
  "characters"; the compact badges keep "chars" ("1 char"). A test
  fails on a plural written by hand again.
- The Character ROM Editor uses one term per thing. A read-only
  built-in set was worded four ways, three of them naming a "Save As"
  the toolbar calls Save Set As; one sentence serves the toast, the
  badge and the disabled Save. The toolbar's "Edit Info" opened "Edit
  Metadata" and toasted "Info updated"; it is Metadata throughout.
  Reset and Clear History are each one question, asked in the same
  words by the page's dialog and the agent's, which had drifted apart
  ("Clear History?" and "Clear the history?"). A list of sets with
  nothing in it says whether nothing matches or nothing is there.
- A ROM layout mode's name and how many ROMs it takes are written
  once. The count check and the availability check each carried
  their own copy of the table the wizard draws from, and the
  interleaved check a third copy of its limit; all three read
  `LAYOUT_MODE_INFO`. The warning that says "Output may have gaps"
  where the output is zero-filled is left: it waits for the owner's
  word on whether zero-fill is intended (`docs/follow-ups.md`).
- The Character ROM Editor says when it ignores input. A width of 20
  on the New and binary import pages was not taken and nothing said
  so; a hint built from the limit the page enforces now reads "Width
  takes 1–16 pixels." An image with more cells than an import takes
  says how many are left out. Text with fewer bytes than one
  character takes says so, and how many one takes. Copy From, Import
  Characters and Reorder toast what they did when confirmed, as Paste
  Hex did. No limit changed.
- The Character ROM Editor's shortcut sheet closes on "?", as its
  footer says: the page's shortcuts are off while a dialog is open,
  so the key did nothing there. The import tip and the tour name the
  two bitmap font formats they left out, BDF and PSF, and WOFF2.
- Chiptune Studio says why playback stopped. When the renderer failed
  the engine logged it and went back to stopped, and the page showed
  a Play button and nothing else. The engine keeps the reason
  (`lastError` on its snapshot, cleared by the next load or play) and
  tells the page once: a toast, and a line beside the transport with
  Try Again that stays until it is played again. A browser that gives
  no audio is said the same way ("This browser could not start
  audio."), where it came out of Play as a rejection; an audition
  that makes no sound stays a line in the console. The worker sends
  its stack with a render error. `chiptune_transport` answers with
  the reason where it waited out its time, and
  `chiptune_get_playback` carries it.
- Chiptune Studio has a place for what it says more than once
  (`lib/messages.ts`). A save that failed toasted "Failed to save
  song" while the agent was given the reason; both say "Could not
  save the song: <reason>" now, on the edit, import and shared pages.
  A built-in song is read-only in one wording, not two. A share link
  that holds something other than a song is called a link ("That link
  is not valid JSON."), where it was called a file. The repair panel
  says the song needed repairing, whether it came as a file or a link.
- Chiptune Studio logs through its logger: the ten console calls it
  still made by hand carry the studio's name now, and say what could
  not be done. A failed clear during recovery is already logged by
  the shared reset every tool uses.
- The Binary ROM Editor and Chiptune Studio name things one way. The
  way back to a library had six wordings between them, two on one
  page; it is "Back to Songs" in the studio and "Back to Library" in
  the binary editor, each defined once, with "Back to Editor" for a
  link to an editor (one song's export said "Back to the studio").
  The editor the menu calls the Character ROM Editor is called that
  on the binary library's cards, in its panel, its tip and its agent
  texts. The compare view's summary calls its files Original and
  Modified, as its columns do, where it said Left and Right.
- Fixed: three places in Chiptune Studio where feedback went stale or
  silent. A share link the browser would not copy showed "Copy
  Failed" with the reason in a tooltip; the dialog now selects the
  link and says why, and a song too large for a link has a Save as
  File button beside the advice to save one. "Why can't I hear this?"
  kept its answer after another track was selected and after the
  panel was closed; the answer goes with its subject, and the panel
  says which track it is about. Enter in the import page's link field
  opens the link.
- Chiptune Studio's views agree with each other. The export page's
  duration is labelled "File length": it runs to the end of the
  release tail and was shown beside nothing that told it from the
  song's own length on its card (0:11 against 0:08 for Blip Test). A
  built-in song's card says Open, as its menu does, where it said
  Edit. The New page's tempo goes to 300 BPM, the song's own limit,
  where its slider stopped at 220. Edit notes moves the keyboard to
  the roll's notes.
- Fixed: the on-device assistant chose among five tools from
  fragments. It is shown each tool's first sentence, and the sentence
  was cut at a "." written as a token: "Read characters as rows of #
  and ." for a tool that reads characters as rows of # and . for lit
  and dark pixels. A full stop with a space before it no longer ends
  a sentence. Two Chiptune descriptions that then ran past the
  100-character limit are reworded with the token in quotes.
- A WebMCP tool the browser refuses to register is warned of in the
  console, by name. The refusal was handed to a listener that the one
  caller did not pass and whose default did nothing, so the tool was
  simply missing for the browser's agent.
- An exception nobody meant is logged where it is turned into an
  agent's answer. A TypeError in a tool's binding reached the agent
  as its message and reached nobody as a stack; the registry logs it
  with the tool's name, the assistant logs a turn that fails, and the
  model worker logs a failure the protocol has no name for. A refusal
  a tool makes on purpose is an answer and is not logged. What agents
  are told is unchanged. `?debug=agent` traces each call as it ends:
  its name, effect, caller, result and time.
- Fixed: a worker's reply that cannot be read left whatever waited on
  it waiting for good. The assistant's model client fails what is
  waiting and starts a new worker for the next command; the KiCad
  importer's client rejects and ends its worker, where the import
  page hung. The model client also logs where its worker died, since
  it stops the browser's own report of that.
- Fixed: a fault inside the GAL parser while it read an equation was
  caught with the parser's own refusals, and the parse went on to the
  next line. The design came back short of that equation with no
  error: a clean compile of something else. The parser now throws a
  class of its own when it refuses, recovers from that alone, and
  reports and logs anything else as an internal error (code 50), also
  beside errors the source earned.
- GAL diagnostics name what they are about, where it is. An unknown
  pin is named ("Unknown pin name "FOO"; declare it in the pin
  rows"), as are a pin name given twice and the pin that has it, a
  pin that cannot be an output, and an output defined twice with the
  line of the first. Too many product terms are counted against what
  the pin allows, with the mode on chips that have one ("Y has 9
  product terms; pin 19 allows 8 in mode 1"). An error about an
  equation is marked over its output, where the equation starts; it
  was put at column 1 wherever the equation began.
- Fixed: the GAL Assembler printed the compiler's own names for
  things. The pin table reads "Mode 3 (Registered)" where it read
  "Mode: MODE3"; the chip diagram's tooltip and the Internals hover
  panel read "Type: Registered output" where they read "Type:
  REGOUT", and the tooltip calls the polarity "Polarity", as the
  panel does, where it said "Active". The legend names the /OE pin as
  the pin table does. Hovering a word after a dot that is no suffix
  shows nothing, where every such word, prose included, was answered
  "Unknown suffix". The examples' descriptions lose a typo and call a
  suffix a suffix. Agents are given the same values as before.
- The library pages and Files say what was done in the same words,
  and say why something could not be. A deleted, renamed or
  duplicated item is named (`Deleted "PET"`, `Renamed to "Neon
  Night"`), where the libraries said "Character set deleted" and
  Files "Deleted song.json"; the agent tools and the binary editor's
  own Duplicate and Delete say the same. A failure names the item
  and gives the reason, a locked file or a full store as Files words
  them (`Could not delete "PET": … is locked. Unlock it in Files…`),
  where "Failed to delete character set" left the reason in the
  console. A pin that fails is called a pin or an unpin, and of
  which item, where it was "Failed to toggle pinned status".
- Fixed: a deletion is asked about in one set of words, whoever asks.
  The library dialog was titled "Delete Character set" over "Are you
  sure…", each editor had its own copy, Files said "Delete File",
  and the agent's question told the user that a file "and anything
  inside it" would go and said of one item that undo "cannot bring
  them back". The title now names the item (`Delete "PET"?`, or
  "Delete 3 Character Sets?" with the names below), the message says
  what happens to it, and the page's dialogs and the agent's question
  are built from the same template. Files asks of a file or of a
  folder, whichever it is. The page's own dialogs show a name as it
  is; an agent's question still escapes it.
- The library, snapshot and autosave logs say what they are about.
  "Failed to delete:" was the same line for one item and for a
  selection; the log now names the library's item by its id, the ids
  of a selection and, where they are deleted one by one, which one
  stopped it and how many went first. A snapshot failure names the
  snapshot and what it belongs to, an autosave failure its storage
  key, and the corruption dialog's failed reset is logged as that.
- Fixed: a snapshot or a note that could not be saved made its dialog
  say "Failed to load…", with the list gone and the form locked. One
  error stood for a list that could not be read and for an action on
  it that failed. They are two now: a failed load is said in place of
  the list, with Try Again, and an action that failed is said above
  the list, which stays, with its reason ("Could not save the
  snapshot: Maximum of 10 snapshots…"). The binary editor's snapshot
  toasts and its agent tools give that reason, where they said only
  "Could not create the snapshot", and its dialog no longer shows
  snapshots that could not be read as "No snapshots yet". Taking a
  snapshot with nothing saved says "Save the document before taking a
  snapshot." where it said "No entity ID".
- Fixed: a region handed from the Binary ROM Editor to the Character
  ROM Editor that could not be read was never removed, so it was
  read again, and failed again, on every later visit to the import
  page. It is consumed before it is read, once, and the drop is
  logged. Unsaved work that is passed over is now said in the
  console: an autosaved copy that cannot be read, a write journal
  that is not a list of writes, journal entries that are dropped
  (with how many), and pending writes evicted from a journal over
  its budget (with how many, and how many are left).
- A preference is written through one helper, `trySetItem`, which
  never throws and says whether the write landed. Seven places each
  caught a refused write for themselves and said nothing (the theme,
  the library's sort and page size, onboarding, the tips, owner mode
  and the assistant's choices); a refusal is now in the storage log,
  once per key, under `?debug=storage`.
- Fixed: the share dialogs say one thing about a link's length, once.
  The binary dialog said that a file was too large three times (its
  error, a hint and its footer), a long link was warned of in four
  wordings across the dialogs, and each agent tool had its own. There
  is one sentence per status, used by the three dialogs and the three
  share tools. The character dialog advised to "reduce the number of
  characters" for every failure, also for characters too wide to
  share; a failure now carries its reason, and the hint goes with it.
- The KiCad Viewer's load and parse errors say which file, where, and
  what to do. A file whose brackets or strings do not add up is
  reported by its path and line ("sub.kicad_sch, line 5: Unbalanced
  '('"), for sheets, the board and the drawing sheet; it was the
  message alone, in a project of many sheets. A bundle in a format
  the viewer does not read told every reader to "Re-import the
  project", the hosted projects among them: a hosted project now
  says "Reload the page", an imported one "Import the project
  again", and the build "Run npm run schematics:import:all". The
  hosted list's failure is given once in the page's notice, where it
  was wrapped in itself, and a project that will not open has the
  link back to the projects.
- The KiCad library's agent tools say what its cards say. Renaming
  and deleting through an agent raised "Project renamed" and "Project
  deleted" where the cards now name the project, and a failure raised
  nothing on the page; both use the library's own messages, failures
  with their reason. The hosted-list notice is one sentence shared by
  the page and the agent's listing, the import hints name the
  .kicad.json the import page also takes, and the command-line
  importer prints the lines the browser's import report shows, where
  it printed its statistics by their keys ("3 schematicFiles").
- A root layout that fails to render is logged. The fallback for a
  page logged what failed; the one for the layout above every page
  logged nothing. Both mount one small component that logs the error
  once, with Next's digest where the error carries one.
- The site's name comes into each tab's title from one place. Every
  route wrote " - RetroStack" at the end of its own title, 55 times
  and in more than one pattern; the root layout's title template adds
  it now. A page inside a tool is titled after the page and then the
  tool ("Edit Character Set - Character ROM Editor - RetroStack"),
  where some named the tool and most did not. The developer pages
  keep their own title.
- The Coming Soon pages say what is there, and stay out of the index.
  Five placeholder pages (game consoles, SDKs, trainer boards, other
  systems, documentation) were indexable; they keep their routes and
  carry "noindex". The computers page and its navigation entry named
  the Sorcerer and the Apple I beside the one computer that has a
  page, and now name the TRS-80 Model I; the systems page no longer
  promises build guides; and the trainer-boards page names the boards
  the navigation names, where it named a BitStack series found
  nowhere else on the site.
- Every tool route shows its own failure. Thirteen routes of the two
  ROM editors (create, compare, the import pages, export all, the
  shared links) had no error boundary, so a failure in one replaced
  the whole page with the site's error page, where the route beside
  it named what had failed and offered a retry. Each now has the
  shared boundary with its own name ("PSF Import Error", "Shared
  Binary Error").
- A data file that does not load is named in the failure. The
  datasheet corpus and the footprint table failed with the status
  and its text, and over HTTP/2, where a response has no status
  text, that was "404 " and no word of which file. It is now "Could
  not load /data/corpus/index.json (HTTP 404)".
- One word where two were in use. A catalog entry nobody has checked
  by hand read "Unverified" on its card and "Unconfirmed" on its own
  page; it is "Unconfirmed" on both, and so is the filter. The Files
  details pane says "Built-in", as the library cards do. An overflow
  menu's button is "More actions" everywhere, where the menu's own
  default was "More options". The copy and the agent tools write
  "catalog", "organize" and "organization", in the US spelling the
  site uses. The terms are written down beside the site's constants.
- The maintenance scripts fail in one line. The fourteen TypeScript
  entry points ended four different ways, several with a raw stack
  trace; each now says which script and what went wrong
  ("[schematics:import] --repository needs --commit"), exits 1, or 2
  for a command called wrongly as before, and prints the stack only
  when DEBUG is set. A missing kicad-cli is said as that, with where
  it was looked for; a list of problems that was cut at twenty says
  so. `assistant:eval` refuses a `--runs` that is not a number of 1 or
  more (it ran every model zero times) and a `--tasks` id that does
  not exist (it was dropped without a word), and a check that crashes
  is recorded as "check threw", where it counted against the model.
- The corpus importer and the catalog generator say what they are
  missing. Without the corpus's publisher table every databook was
  stamped "Unknown" in silence; the importer warns, naming the file,
  and its report counts the books with no publisher beside the ones
  with no year. A seed group the generator maps to a category but
  the seed does not have became an empty category, written out; it
  is an error that lists the groups there are. The download report
  and the list of dead links, read with no check, failed with a raw
  ENOENT; each is named, with what it is. The committed corpus index
  is now tested to hold no "Unknown" publisher.
- A fault behind a file that would not open, save or change is
  logged. The file-system hooks and the Files page turned any cause
  that was not the file system's own refusal into a fixed sentence
  ("The file store could not be opened.") and kept it from the
  console. It is now logged where it is converted, with the file
  concerned. Refusals the user can act on (no such file, a name in
  use, a locked file) are still not logged.
- A name that cannot be used is told which rule it breaks. The name
  and Save As dialogs said of every bad name that it "cannot contain
  slashes or control characters", ".." and a name of 300 characters
  included; each rule has its own sentence now ("A name can be 255
  characters at most; this one is 300."), and the file system refuses
  with the same one. In Files, the reasons a button is disabled, an
  agent is refused with and the page's toast shows are one set: the
  Open button's title was cut short at "this kind", and Download and
  Lock on a folder were disabled with no reason given.
- "Unrecognized", in the site's spelling. A file of no known type was
  "Unrecognised" in Files, the file list, the type select and the
  agent's listing, each typed out; it is one label. Chiptune's two
  messages and the disk and tape converters' agent refusals follow.
- A `console.log` in product code fails lint. Nothing stopped one
  from shipping (one ran on every page load until it was noticed);
  `no-console` is now an error for `src`, outside tests and the
  logger itself, with warnings and errors still allowed. Scripts and
  specs, whose output the console is, are not reached by it.
- A size limit's message is built from the limit. "File too large.
  Maximum size is …" is `fileTooLargeMessage` in core; the binary
  editor's hand-off and parser limits have their sentences beside the
  constants. The four parsers compared against a literal 16 MB and
  said "16MB"; the character importers said "5MB", "10MB" and "1MB",
  and now say "5 MB", "10 MB" and "1 MB" as sizes are written
  everywhere else.
- Four comments in the Files layer say what the code does. Three
  file types claim `.rom` and `.bin`, and none shares `.json`; the
  note on where read-only and locked are enforced is on the
  function that enforces them; and the write journal is described
  as a net that can lose an entry, to its budget or to a full
  localStorage, not as a promise of a replay.
- The assembler says when it reads an instruction as a label. Where
  a label needs no colon (the 6502's standard, DASM and Merlin
  syntaxes, the 6800's, and EDTASM and TDL on the Z80), a name that
  starts in column 1 is a label, an instruction included: `RTS` at
  the left edge assembled no byte and the routine ran on, without a
  word. There is a warning now; what is assembled is what it was.
- Comments in the IDE's CPU cores and machine parts say what the
  code does: an 8080 interrupt is always taken as RST 7 and nothing
  is read from the bus, the 6800 core counts time by the instruction
  over the 198 opcodes of its table, a TRS-80 cassette bit is one
  cycle at 500 Hz or two at 1000 Hz, the C64's RAM-only banking
  needs LORAM and HIRAM low, the 8155 has three ports, and no shipped
  machine uses the 6821.
- A Logic Simulator sub-sheet that gives its Schematic device no
  circuit says why. A sheet whose text read and whose circuit could
  not be built (two devices under one id) looked like one that runs,
  with every output Invalid; one that could not be read drew "ERR"
  and no reason. The device now draws ERR in both cases with the
  reason as its title, the Sub-Sheet row of the Properties panel
  shows it, and `logic_configure_device` returns it as `problem`.
  The build is tried once for a sheet and no longer on every tick,
  and a reason is forgotten once the sheet is put right, where it
  stayed in the device's state and in every snapshot.
- The Logic Simulator's Tick Log holds the compute that starts a
  change. It held what a change disturbed and not the change: a
  clock's edge, a click on a switch or a toggle, and a value given
  to a sheet's input were missing, and only the devices after them
  were listed. Every compute writes its line now, in the panel and
  in `logic_get_trace`; a line that a click or the tick started has
  `<CLICK>` or `<TICK>` among its inputs, and a clock is listed at
  its edges and not on every tick between them.
- The Logic Simulator's device catalogue for agents says which
  devices can be clicked by what each device does, not by its
  category. A DIP Switch was listed as not clickable, and VCC and
  GND as clickable.
- The Logic Simulator's demultiplexer names its setting for what it
  does: "Drive Unselected Outputs LOW", where it said "Active High
  Outputs". It chooses LOW or High-Z for the outputs that are not
  selected, and the selected output carries D either way. The
  decoder's description lists 4-to-16, which its settings allow.
- Five 74xx devices say once how they are drawn and where that
  differs from the chip, by the vendors' sheets in the datasheet
  corpus: the 74LS534, 74LS43, 74LS83 and 74LS381 had drafts of two
  pinouts and notes to self in their headers, and the 74LS241 said
  one of its groups inverts. An RS latch test for S and R both high
  now asserts that both outputs are Invalid, where it asserted
  nothing.
- The Logic Simulator's step sizes are headed "Step Size
  (propagation levels)", where they said "(ticks)". A step runs one
  level of propagation, and the tick moves on only when a level
  leaves nothing queued, so a step on a chain of gates left the tick
  where it was.

### Phase 15 - Feature completion: platform, Files, ROM editors and resources

- Binary snapshots are kept in localStorage in a browser with no
  database. The documents already were; their snapshots listed as
  none, and saving one was refused with "Please refresh the page",
  which a refresh cannot fix. They now go where the documents go.
  The localStorage snapshot store, which had no caller, also deleted
  the oldest snapshot to make room for the eleventh; it refuses the
  one over the limit, as the database store does. Resetting the
  binary editor's storage removes these snapshots with the documents,
  a snapshot its index has lost among them.
- The Binary ROM Editor answers Delete, Ctrl+Shift+V and Ctrl+Shift+H.
  The three were in its shortcut catalogue with no handler, so the
  keys did nothing and the shortcut sheet left them out. Delete
  removes the selected bytes, Paste Insert puts the clipboard's bytes
  in without overwriting, and Hex Mode returns to hex from another
  base; each is one undoable step where it edits. Agents get the
  same: `binrom_write_bytes` takes `op` (overwrite, insert or delete)
  and `binrom_paste_bytes` takes `mode: "insert"`. The status bar's
  overwrite chip names the Paste Insert key again, now that there is
  one.
- The Binary ROM Editor's Checksums dialog can be opened. The tips
  promise the checksums of a selected region and the catalogue lists
  Ctrl+K for them, but the dialog was rendered nowhere. Ctrl+K, a
  Checksums entry in the toolbar and a link in the File Info panel
  open it, on the selection where there is one (dragged either way)
  and on the file otherwise. It says why when the checksums cannot be
  calculated, where it showed four dashes. `binrom_get_checksums`
  takes `start` and `end` for a region.
- The binary library shows its Modified filter. An agent could set
  it, and the list narrowed and the filter badge counted it, with no
  control on the page to see it by or to clear it. The dropdown the
  filter bar already had is now given the filter.
- The Binary ROM Editor's toolbar offers what only keys reached.
  Find, Go to Offset, Toggle Bookmark, Copy, Paste and Paste & Insert
  each had a shortcut and no button, so there was no way to them by
  touch. Each is a toolbar entry that runs what its key runs, with
  the key in its tooltip; on a narrow screen they are in the toolbar's
  overflow menu.
- The binary compare view can be reached, and says what it is. Only
  an agent's navigation led to it: the library had no link, the
  editor's Ctrl+D was catalogued and bound to nothing. The library
  header has a Compare button, the editor a Compare toolbar entry and
  Ctrl+D. The view itself opened on two drop zones with its title for
  screen readers only; it now names its tool in the site header and
  shows its title, a line on what it is for, and a link back to the
  library. The tour mentions comparing again, and the checksums of a
  selected region. Library pages can show one action of the tool's
  own in their header.
- The binary library says what keeping documents in localStorage
  costs. In a browser with no database the notice above the list now
  adds that localStorage holds about 5 MB in all, so a large file may
  not be saved: the editor opens files of up to 16 MB. The agent's
  listing says where documents are kept. The console no longer calls
  the fallback "for this session", in either ROM editor: what is kept
  there stays.
- The Binary ROM Editor's grid can be laid out. It drew by bytes per
  row, grouping, the offset and ASCII columns, the offsets' base and
  the letters' case, and kept them between visits, with a control for
  none of them. A View button beside the number-base selector sets
  all six. Ctrl+U, listed for the ASCII column and bound to nothing,
  hides and shows it. `binrom_set_view` takes `bytesPerRow`,
  `grouping`, `ascii`, `offsets`, `offsetBase` and `uppercase`, and
  returns them. The tip that said the grid shows 16 bytes to a row
  says where to change that.
- A range of bytes can be selected by touch in the Binary ROM Editor.
  A selection was extended with Shift and a click or by dragging a
  mouse; a finger has no Shift and its drag scrolls, so one byte was
  all a phone or a tablet could select. The header has a Range
  button: while it is on, a tap extends the selection to the byte
  tapped, in the hex or the text column. The page's note that its
  side panels were for the desktop only was wrong and is corrected:
  on a small screen they open as sheets from the bar at the bottom,
  and a test now says so.
- A ROM keeps the address its file gave it. An Intel HEX or S-record
  file says where its bytes go; the Binary ROM Editor kept that only
  in the description's text, and Open File kept none of it, so a file
  imported from C000 was exported at 0000. The document now keeps the
  base address, an S-record's entry point and its header, from the
  Import page, from Open File in the library and the editor, and from
  the agent's open-file tool; the hand-off between the library and
  the editor carries them. The Intel HEX, S-record and assembly
  exports start at the document's address, and an S-record export
  writes the header back.
- A file opened in the Binary ROM Editor can be saved to the library
  as it is. It came in unchanged, so Save was disabled, and unless a
  byte was changed it never reached the library. Save is enabled for
  a file the library does not hold, and the status bar says "Not in
  library" until it is written. New goes to the New page, where it
  went back to the library. The toolbar has Export As, which opens
  the page that exports Intel HEX, S-record, a C array or assembly,
  after saving unsaved changes; it is disabled until the document is
  in the library. For agents: `binrom_open_export`, and `inLibrary`
  in `binrom_get_document`.
- The Binary ROM Editor shows which bytes a save would write. The
  grid has always drawn a modified byte in amber and was never told
  which they are. The editor now knows the bytes that differ from
  the saved copy, by offset, without building a list of them; they
  are amber until a save lands or undo walks back onto the saved
  bytes. `binrom_get_document` reports the count as `modifiedBytes`.
- The binary library's Export All leads to a page. The owner's Export
  button linked to `/tools/binary-rom-editor/export-all`, which did
  not exist. The page lists the tool's documents under the library's
  filter bar; documents are ticked one by one, or all that the
  filters show, and saved as stored in one dated JSON file. The file
  names its format, `retrostack-binary-documents`, so that a reader
  can tell it from the character editor's export. For agents:
  `binrom_export_documents`, `binrom_list_documents` on that page,
  and `export-all` in `binrom_go_to`.
- The Binary ROM Editor uses its built-in ROM templates. The five
  layouts (NES iNES, three Commodore 64 ROMs, Apple II) were a data
  file nothing read, and a document's regions could be drawn and
  counted but never set. A file its header identifies, an iNES ROM,
  opens with its regions marked. A file that only its size and name
  suggest is offered the templates that fit, in File Info, and none is
  applied unasked: two of them are 8 KB `.bin` files. File Info lists
  the regions, selects one when it is clicked, and has Remove Regions.
  Regions are saved with the document. For agents:
  `binrom_list_regions` and `binrom_set_regions`. A template's offsets
  and sizes are numbers; the text form nothing used is gone.
- The Binary ROM Editor's Compare takes the open document with it. It
  led to two empty drop zones, whatever was open. For a document the
  library holds, Compare (and Ctrl+D) saves unsaved changes and opens
  the compare view with the document as the original and a link back
  to its editor; the compare view reads `?id=` for that. The toolbar
  also has Copy as ASCII and Export Selection, which the editor could
  do and had no control for; the selection is saved under the
  document's name and the range it came from. For agents:
  `binrom_go_to` with `compare` takes the document along from the
  editor, `binrom_copy_bytes` takes `as: "ascii"`, and
  `binrom_download_document` takes `selection`.
- The binary library opens files up to the 16 MB it states. Open File
  and a drop handed every file to the editor through the session's
  storage, which holds about 5 MB of everything, so a 4 MB ROM passed
  the stated limit and was refused with advice to try one under 3 MB.
  A file over 3 MB, or one the session has no room left for, is saved
  to the library, as an import is, and opened from there. If the
  library does not take it either, the page says why. The agent's
  `binrom_open_file` does the same and returns the new document's
  `id`.
- The binary library shows the documents opened lately. The editor
  wrote down each file it opened and nothing read the list; it also
  wrote down files that never reached the library, and none that were
  opened from it. The editor now writes a document down when the
  library holds it: on opening one from the library, and when a file
  is saved there. The library has a Recently opened strip above the
  grid, most recent first, by the names the documents have now and
  without those deleted since, with Clear. For agents:
  `binrom_list_documents` takes `recent`, and
  `binrom_set_library_view` takes `clearRecent`.
- The Binary ROM Editor remembers searches. A search was made and
  forgotten: the settings interface named a search history that the
  storage did not have. A search that is run is kept, the twenty
  latest, the same pattern searched the same way listed once; the
  Search dialog offers the last eight under its box, and choosing
  one fills the box as the search was made, with Clear to forget
  them. The settings storage now has every method its interface
  names, and the compiler holds the two together.
- The Binary ROM Editor imports hex dumps. `xxd` output, a monitor's
  "FF00: A9 00" listing and a bare list of bytes matched no importer,
  and Auto-Detect brought each in as its own text. The new Hex Dump
  format reads rows of whole hex bytes, with or without an address;
  the text `xxd` prints beside the bytes is told from data by being
  what those bytes spell, since it can be all hex digits itself.
  Every row is read once, however long it is. Rows go to the
  addresses they name, the first address becomes the document's, and
  a row that is not hex bytes is reported with its line. It is a card
  on the Import page, the last format Auto-Detect tries, and a
  `format` of `binrom_import_file`.
- Shift constrains the Character ROM Editor's shape tools. The
  tooltips have always said "Shift for 45°", "Shift for square" and
  "Shift for circle", and the drawing code could do all three, but
  nothing told it the key was down. The key is now followed while
  the editor is open: pressed before a drag or in the middle of one,
  the preview and the shape drawn are held to the constraint, and
  releasing it, or leaving the window with it down, lets go.
- The image importer suggests character sizes. Its upload step said
  it "will auto-detect common character sizes", the tips said it
  "auto-detects character boundaries", and nothing called the
  detector: a sheet from elsewhere kept 8x8. The sizes a sheet's
  dimensions could be cut into are now offered as chips beside the
  Character Size presets, each saying the grid it gives; one is
  applied only when it is chosen, and a PNG that carries its own
  settings is offered none. The texts say "suggests", and the import
  hub's card names the four image types the importer takes. For
  agents, `charrom_import_image` lists the same `suggestedSizes`.
  `createGridOverlayImage`, which only its test called, is removed.
- ROM Export offers its layouts for one ROM. Mirrored and Split take
  exactly one ROM, and the ROM Layout card showed only for two or
  more, so the two were listed only where the list marked them
  "Requires exactly 1 ROM". The card now shows for any binary export;
  the mode list says which layouts a number of ROMs allows, and one
  ROM starts packed as before.
  - Split's "Download as separate files (ZIP)" switch was read by
    nothing. It now saves a zip of one file per section
    (`<name>-high.bin` and `<name>-low.bin`, or `-byte3` to `-byte0`),
    and the last step names the `.zip` before it is saved.
  - Mirrored fills what is left after the last whole mirror with the
    Filler Byte, as that control says. It held the start of the ROM
    again and the control changed no byte. The preview, the panel and
    the warning now say "filler" where they said "partial mirror".
  - For agents, `romexport_set_options` takes `mirrored` and `split`
    with their fields, and no longer refuses a layout for one ROM.
- ROM Export's last step previews the file. Where the preview should
  be was a placeholder: first "Preview will be available in a future
  update", then a line pointing at the side panel, which shows the
  first set's characters and not the file. The step now builds the
  file Download saves and shows it, so the two cannot differ.
  - A binary shows its first 256 bytes as a hex dump, its size, and
    an address map: where each ROM, and each run of filler, padding
    or empty slot, lies in the file.
  - A zip (a split ROM's sections) lists its files by the names they
    are saved under, with their sizes.
  - A layout that cannot be built says why, as Download would.
  - For agents, `romexport_get_export` returns the same `addressMap`.
  - The map stays a few rows: a ROM mirrored more than sixteen times
    shows the mirrors after the first as one row, and a set with no
    characters shows as the filler its file is. Counting that set's
    mirrors had no end.
  - Source code and JSON show their first 40 lines, with how many
    there are; JSON written on one line shows its start.
  - A PNG, and a reference sheet saved as one, show the picture. A
    PDF shows its first page as it is drawn, with the page count: a
    page cannot show the PDF itself, and its pages are drawn by the
    routine that draws the PNG. The picture's address is released
    when another preview takes its place and when the step is left.
  - The zips several ROMs are saved as list their files.
- Two ROM Export layout options do what they say. A page-aligned
  image's minimum size and a layout's base address were carried by
  links and could be set by an agent, and nothing read either: the
  image came out at the size its pages gave it, and no address was
  shown anywhere.
  - A page-aligned image is padded at its end with the filler byte
    up to its minimum size; the size the wizard gives and the address
    map follow. The Page-Aligned panel has a Minimum Size list.
  - The last step's address map counts from the base address, which
    the Slot, Page-Aligned, Banked and Mirrored panels now take in
    hex. It moves no byte of the file.
  - A link's minimum size and base address are held to what an image
    and an address can be, now that they are used.
- The Character ROM Editor's two JSON exports say what they are.
  Export All and the export wizard's JSON format each carry
  `"format": "retrostack-charsets"` as their first field; their
  `version` fields stay as they were (1 and "1.0"), so files already
  written and files written now are read alike.
- The Character ROM Editor imports its own JSON exports. A backup
  made with Export All, or the export wizard's JSON, had no way back
  in. The import hub has a JSON Export card: the page lists the sets
  a file holds, all chosen to begin with, and saves each as a new set
  under a free name, replacing nothing. A set the file lists and
  cannot give (no pixels, a size no set can have) is named with the
  reason and the rest are still offered; one that fails to save is
  named and left on the page while the others are saved. A restored
  set keeps its details, notes, pin and creation date, and is the
  user's own whatever it was. For agents: `charrom_import_json`
  (`preview` to list, `sets` to choose by place), and
  `charrom_go_to` takes `import-json`.
- The Character ROM Editor's pixel selection has its actions on the
  canvas. The strip above the canvas offered Dismiss and nothing
  else: Copy, Cut, Paste and Delete were keys only, so a selection
  made by touch could be moved and no more, and filling and inverting
  a selection were written and offered nowhere. The strip now has
  Copy, Cut, Paste (once something is copied), Clear, Fill and
  Invert. Each is one step to undo and leaves the pixels selected.
- The PSF importer can place glyphs by the font's Unicode table. The
  table was read and the page said "Unicode table: Yes", and the
  import went by the glyphs' order in the font all the same, so a
  console font not laid out in ASCII order landed its letters at the
  wrong codes. A font with a table now has a Place by Unicode switch:
  the range becomes one of codes, each glyph goes to the code the
  table gives it, and a code it has no glyph for stays blank and is
  counted. By the font's order remains the default. For agents,
  `charrom_import_psf` takes `mapping`.
- Two ROM Export panels offer options their exporters already had.
  The reference sheet draws octal and binary codes and the names of
  control characters, and both source writers honour a number of
  bytes per line; an agent could set all four and the panels had no
  control for any. The sheet's Labels card gains Octal codes, Binary
  codes and ASCII non-printable switches, and the source code panel a
  Bytes per Line list (4, 8, 16, 32) that sets the chosen language's.
- A browser with no IndexedDB has a file store for the visit. Every
  open of the store threw there, so Files and everything saved
  through it showed an error and nothing else. The store now falls
  back to memory in that browser alone: it works until the tab closes
  or reloads, it says of itself that it does not last
  (`FileSystem.persistent`), and Files says so above its listing. It
  leaves nothing in localStorage, neither a write journal nor the
  marker that folders were seeded, so nothing of such a visit leaks
  into a later one. A store that is there and fails to open still
  fails: the user's files are in it.
- The character library works in a browser with no IndexedDB, and
  says what that costs. It showed an error there and no sets, the
  bundled ones included, and its storage notice could never show:
  the storage said "indexeddb" whatever it was on. It now lists the
  bundled sets on the store for the visit, with the notice above the
  grid that they are held in memory and gone with the tab. Sets the
  earlier release kept in localStorage in such a browser are brought
  across on every visit, and no record is left that they were: the
  copies do not last, and a record would hide them from every later
  visit. For agents, `charrom_list_sets` reports `storage`.
- ROM Export says what it saved. Download left the last step as it
  was, with a toast and nothing more; the wizard's completion
  callback held a comment. The step now shows the saved file's name
  and size, with Export Another Format and the link back to where the
  wizard was opened from, until the ROMs or the options are others.
  An agent's download shows the same. The wizard's empty URL callback
  and its five calls are gone (the URL has long been kept by an effect
  of its own), and the image importer names the sheet that was
  chosen, which it kept in a state it never read.
- The character editor's further set sources are documented as files
  of this site's own. The pipeline that fetches and seeds them has
  always been there, with an empty list whose one example was a URL
  on another site, which the content policy (`connect-src 'self'`)
  refuses before it is sent. `externalSources.ts` now says a source
  is a JSON file under `public/`, given as a path from the site's
  root, and a test seeds one beside the bundled sets and holds every
  listed URL to such a path.
- The character editor can write PSF2 and BDF fonts. Both formats
  could be imported and neither written, so a console or X11 font
  brought in and touched up could not go back out in its own format.
  `lib/export/psfExport.ts` writes a PSF2 file (rows of whole bytes,
  leftmost pixel in the high bit, an optional Unicode table) and
  `lib/export/bdfExport.ts` a BDF 2.1 font with a full-cell box for
  every character. Each is held to its format and read back by the
  tool's own importer.
- ROM Export saves PSF and BDF fonts. Its second step has a Font
  Formats group with the two. A PSF font takes a Unicode table when
  asked; a BDF font is named after its character set unless it is
  given a name. Several ROMs are saved as a zip of one font each,
  since a font file holds one font, and neither format is offered for
  a raw binary. Both travel in the wizard's link. For agents,
  `romexport_set_options` takes `format: "psf"` or `"bdf"` with `psf`
  and `bdf` options, and `romexport_export_roms` returns a BDF font
  as text.
- Groundwork for opening and saving character sets through the file
  dialogs. A character set can be saved into a folder of the user's
  choosing (`save(set, { folder })`): a new set only, never over one
  already there, and one already stored stays where it is. The save
  dialog can be told its tool never replaces (`allowReplace={false}`),
  and then refuses a taken name instead of offering Replace. The
  document hook can adopt a file its tool has read itself
  (`useVfsDocument().adopt(id)`) without reading it again, and says
  when that file has since gone (`missing`).
- The Character ROM Editor opens and saves through the file dialogs.
  Save Set As asked for a name and put every set in one folder; it
  now opens the file dialog beside the open set, saves the copy into
  the folder that is chosen and remembers it. A copy is a new set and
  never replaces one, so a taken name is refused. The toolbar has
  Open Set, which lists the sets in Files and asks about unsaved
  changes before it leaves. Save on a set whose file was locked or
  deleted in Files while it was open says why and opens Save As: a
  locked file was refused with the store's words, and a deleted set
  came back under an id the page did not have, so every later save
  was refused. For agents, `charrom_save_set_as` takes `folder`,
  `charrom_open_set` opens another set from the editor, and
  `charrom_save_set` names the way out for a locked or deleted file.
- Files can change a file's type. The type decides which tool opens a
  file, and the details pane said what it was with no way to say it
  was another, so a ROM saved by one editor could not be handed to
  the other. Change Type offers the types that hold the same kind of
  data (bytes, text or JSON), and no type at all; a built-in or
  locked file keeps its own. For agents: `files_set_type`.
- Files can take files in. It could give a file out and not accept
  one, and the helpers that propose a type for an arriving file had
  no caller. Upload lists each file dropped or picked with the type
  its name and folder propose; where several types use the extension
  the type has to be checked before the upload goes, and a character
  ROM is asked its cell size, which the editor reads the set by. A
  file is stored as its type holds it (a song is JSON, not the text of
  it) and never replaces one that is there; one that cannot be stored
  stays listed with the reason while the others go in. For agents:
  `files_upload_file`. The type proposal's sort, which sorted nothing,
  is gone: the folder's own type, then the registry's order, decide.
- The file store copies a folder with everything in it. It copied the
  folder record alone, so the copy was an empty folder; nothing called
  it, and Duplicate in Files would have. A folder is not copied into
  itself, and a copy that fails part-way is taken back instead of
  being left as half of one. A renamed or copied record's name key is
  built in the one place that keeps it in step with the name.
- Files can move and duplicate. A file saved into the wrong folder
  stayed there, and the only copy of a file was a download and an
  upload. Move opens the folder tree and says, before the click, why a
  folder cannot take the item: it is there already, it is the folder
  itself, or an item of that name is there. Duplicate puts
  "<name> (Copy)" beside the original, a folder with everything in it;
  the copy of a built-in or locked file is the user's own. For agents:
  `files_move_item` and `files_duplicate_item`.
- The file store can give a new file an id it is handed. A document
  that had an id before it was a file keeps it, so a link, a snapshot
  or an unsaved session that names the id still finds the file. An id
  a node already holds is refused. This is what lets the binary
  editor's documents become files without anything that points at
  them having to be rewritten.
- The binary editor's documents are files. They were kept in a store
  of the editor's own, where Files could not show them, and Files'
  link to a Binary ROM or a machine ROM went to an editor that
  ignored it. A document is now a file of its own bytes in
  /Binary ROMs, under the id it always had, so links, snapshots,
  unsaved sessions and the recent list still find it. Files opens
  both kinds of ROM in the editor, and a machine ROM is saved back as
  the machine ROM it is. What an earlier release saved is brought
  across the first time the library is read, once; the old store is
  kept. A browser with no IndexedDB keeps its documents in
  localStorage as before. The corruption reset deletes snapshots and
  recovery copies and no longer deletes documents, as with character
  sets.
- ROM Export takes a raw binary beside character sets. Its entries
  were typed for one, its formats said which of them need character
  sets, and its back link knew the Binary ROM Editor, but an id in a
  link was looked up among the character sets only. A file in Files
  that is not a character ROM is now a ROM of the export: it is
  written as the bytes it holds, in any layout, whatever byte layout
  the character rows are given. Only the binary format is made from
  bytes alone; the others say so on the format step, and a link that
  names one of them is held at its options with the reason. JSON and
  source code are among them now: they are written from a set's
  characters. For agents, a chosen ROM of this kind is marked
  `rawBinary`.
- The Binary ROM Editor leads to ROM Export. The toolbar's ROM Export
  opens the wizard with the open document as its ROM, saved first, and
  the wizard's way back leads to the editor. A character set seen as a
  ROM goes as the character set it is. Where the document is not a
  file in Files (a browser with no IndexedDB keeps documents in
  localStorage) the editor says so and stays. For agents:
  `binrom_open_rom_export`.
- "Back to Binary Editor" leads back to where a region came from. The
  import of a region handed over by the Binary ROM Editor linked to
  the editor's bare address, which was an empty document by then. The
  link now names the document and the region's bytes, and the editor
  selects them once the document is open. A link may name bytes to
  show for any document: `?highlight=<first>-<last>` was read only for
  a handed-over file, and nothing wrote it. A file the library does
  not hold is kept for the way back, and for no other visit; where it
  could not be kept, the link leads to the library. The import's
  subtitle names the region's last byte, where it named the one after.
- The home page features the Assembly IDE and the Logic Simulator.
  They were held back while they wore the chrome of the apps they came
  from; they have the site's since, and the page still showed three
  tools of five.
- Files gives out everything at once. It downloaded one file at a
  time and no folder, while the dialog that offers to reset a damaged
  store says to download what is needed first. Download Everything
  saves every file in Files as one .zip that keeps the folders, each
  file written as its own download writes it; a folder's Download
  saves that folder the same way. The reset dialog offers the same
  download where the reset is the file store's, which deletes the
  files; a tool's own reset leaves them, and makes no such offer. For
  agents: `files_download_all`.
- The screensaver can be muted, and told not to start by itself. Its
  window has two more buttons: Mute silences the drive for this run
  and every one after it, and Do Not Start Automatically stops an idle
  page starting it. The engine took a mute it was never given, and the
  only ways to keep the screensaver away were DevTools and the
  reduced-motion preference. A visitor who turned it off finds "The
  screensaver is off." with Turn Screensaver On in the footer, since
  only the owner can open the window by hand. The choices take effect
  at once, in every open tab. It stays on by default.
- The catalogue, Datasheets and the Substitution Finder find each
  other by the part an entry describes. 147 entries say which part of
  the datasheet corpus they describe, and nothing read it: Datasheets
  and the Finder guessed the entry's address from the part's key, which
  missed fourteen parts whose entry is named otherwise (the corpus's
  M2716 is the entry 2716) and every entry but one where a part has
  several. The generator now writes that index beside the slugs.
  Datasheets names each entry where there are several, a catalogue
  page with a part in the corpus has Open in Datasheets and Open in
  Substitution Finder, and an agent's list of fits carries the
  catalogue page it was missing.
- Files and the KiCad Viewer recover from a damaged file store. The
  file store reports damage from any file operation, and only the two
  ROM editors and Chiptune Studio showed the dialog that recovers from
  it. Files, and the KiCad Viewer's library, file view and import, read
  the same store and went on over it, each failing in its own words.
  They show the dialog now, with the file store's reset, what it
  deletes, and the download of everything in Files to take first.
- The Substitution Finder says how far each pinout can be believed.
  The footprint table carries, for every pinout, how the corpus's
  sheets stand on it, and the page showed none of that: 148 of its
  rows are pinouts the sheets contradict each other on, and each was
  listed with its cuts like any other. The part in the socket and
  every substitute now carry the tier, what it means, and "Every
  vendor's reading", which opens the part in Datasheets. For agents:
  `tier`, `tierNote` and `datasheets` on the socket and on each
  substitute.
- The selection bar has its Done button, and the character editor's
  does something with the selection. The bar took a handler for
  leaving selection mode and drew no button for it. Under the
  character list it offered All and None and nothing else, while the
  tips promised transforms, copy, delete and Escape. It now has Done,
  and Invert, Duplicate and Delete for the selected characters, and
  Escape leaves selection mode. The two tips say what the bar offers.
- The theme button offers Match System beside Light and Dark. The site
  could follow the system's colour scheme, and went on following it as
  it changed, but nothing a visitor could reach chose it. A small menu
  beside the button has the three, with the one in use checked; a
  plain click still switches between light and dark, and the tooltip
  names the mode in use. The button's icon follows the system now, and
  the header's button and the mobile menu's hear each other's choice.
- Saving over a file that was clicked saves over that file. The save
  dialog fills in the name of a clicked file, which is how one is
  chosen to be written over, and then added the type's default
  extension to it: "kernal.rom" clicked and saved as a Binary ROM
  became "kernal.rom.bin", a new file beside the one that was meant.
  The clicked name is kept where the type takes its extension, and the
  dialog takes the clicked file's type with its name where the tool
  writes that type. The shared Open, Save and Save As bar offers in
  Save As only the types its tool writes, where it offered every type
  in the registry.

### Phase 16 - Feature completion: chiptune, IDE, logic, GAL and KiCad

- A floppy disk can be taken out of the IDE as a file. What a program
  wrote to a disk, and every disk made with New Disk, was in the
  machine and nowhere else: it went when the disk was ejected or the
  page reloaded. JV1, JV3 and DMK images could each be written out as
  the file they are, and nothing asked. Each drive has a Download
  button, which saves the disk as it is now under the name the drive
  shows. For agents: `ide_use_disk` with `op: "save"`.
- BASIC breakpoints stop a BASIC program, and Step runs a BASIC line.
  The BASIC Debug panel's gutter toggled breakpoints that were told to
  nobody: the program ran through them. The machine now stops a run
  when the interpreter comes to a line that has one, and the panel
  shows the line. Step was to run one BASIC line while that panel is
  in front, and nothing ever said which panel was: the toolbar's
  button stepped an instruction, and F11 never looked. Both run one
  line now. An agent's `basic_line` breakpoints reach the machine too.
- The BASIC Variables panel shows a program's variables. Nothing ever
  asked the machine for them, so the panel was empty at every pause;
  and the reader behind it took a Level II table for a layout no
  Level II interpreter builds. It is rewritten against a table the
  ROM built, and reads Commodore BASIC V2 as well. The variables are
  read at each pause of a BASIC program, and `ide_get_debugger` lists
  them. Level I keeps its variables another way: the panel says they
  cannot be shown yet, where it said there were none.
- INCLUDE reads a project's files, and a project opens on its machine.
  The build never said where an included file is to be found, so
  every INCLUDE was an error, in a project or out of one. It reads
  from the project the open file belongs to now. And a project names
  the machine it was made for, which nothing read: a KIM-1 project
  opened while the IDE was on a TRS-80 stayed there, and was assembled
  as Z80. Opening one of its files switches to its machine. For
  agents, `ide_manage_project` waits for that machine and names it.
  What INCLUDE may bring in is bounded for the whole program, at a
  thousand files, 200,000 lines and four million characters: files
  that each include the next a few times multiplied at every level,
  and only the depth was limited.
  The lines are counted as they are read, kept or not, and a file's
  characters before it is split; unreadable INCLUDEs are listed up to
  a hundred. Macros have the same bounds on what their calls write
  out, where a long body called often had none.
  A macro's arguments are put in with one pass over each line, and a
  line is counted for what is read to make it: each parameter was a
  pass of its own, whatever was written. An argument that is another
  parameter's name is no longer replaced a second time, so a macro
  that swaps its two arguments does swap them.
- The IDE's ROM database opens again after a refusal. Where the
  browser refused storage as the database was opened, the refusal
  was kept as the connection: every ROM read and write for the rest
  of the visit failed with it, whatever the browser said afterwards.
- The IDE's stored programs, projects, settings and layouts are kept
  under the site's names, `retrostack-ide-*`. A browser that holds
  them under the standalone app's `retro-asm-ide:*` names has each
  one moved the first time the IDE is used: nothing is copied twice,
  and nothing this build has already written is replaced. A build
  from before this change does not read the new names. The ROMs a
  user supplied stay in the database they are in.
- IDE breakpoints show how often they were reached, and can log. The
  machine counted each breakpoint's hits and could log an expression
  in place of pausing, and neither could be seen or asked for: the
  count's badge never showed and nothing made a logpoint. The count
  comes with each pause now, and the pencil on a breakpoint has a
  "Log and carry on" switch with an expression. A watchpoint can cover
  several bytes and be switched off from its row. For agents:
  `ide_edit_breakpoints` with `set_action`, and a watchpoint's `size`.
- The IDE's Screen Printer prints. It could be plugged in and did
  nothing: a peripheral added to a running machine was never given
  the machine's bus, which the Screen Printer reads the screen
  through, and nothing asked it to print. Plugging it in docks the
  Printer Output panel, which has a Print Screen button. For agents:
  `ide_print_screen`.
- The IDE's joystick works, and is the joystick TRS-80 programs
  read. It could be plugged in and nothing told it where the stick
  was; and it compared analog positions with a threshold the program
  wrote, where the Alpha Products interface put an Atari-type stick's
  five switches on port 0, each bit low while held. It reads that way
  now. Plugging it in docks a Joystick panel with buttons to hold,
  and a gamepad holds the stick too. For agents: `ide_set_joystick`.
- The IDE's Stringy Floppy takes a wafer. The drive could be plugged
  in and never had one: it can load a wafer, make a blank one and
  give one back, and nothing asked it to. Plugging it in docks a
  Stringy Floppy panel with Load, New Wafer, Download and Eject. It
  is a simplified drive with two ports of its own, and says so; the
  Exatron unit's ROM does not run on it. For agents: `ide_use_wafer`.
- The IDE's cassette deck has a Stop that stops, and a Rewind. Stop
  took the tape out of the machine's deck while the panel went on
  showing it loaded; it now holds the tape where it is, and a TRS-80
  takes it on when it next starts the motor. A tape that had played
  to its end could only be played again by loading its file; Rewind
  plays it from its start. Where the tape stands and how long it is
  are shown as time: they were clock ticks, labelled as kilobytes.
  For agents: `ide_use_cassette` gains `rewind`, and answers in
  seconds as well.
- The IDE's Cassette Deck and Floppy Drive panels say when the
  machine has no cassette interface or no floppy drives. They opened
  for every machine, and on one without the interface a tape or a
  disk went in, was shown loaded, and reached nothing. For agents:
  `ide_use_cassette` and `ide_use_disk` answer `conflict` there, and
  `ide_get_state` says which a machine has.
- The light on each of the IDE's floppy drives shows the drive in
  use. It was on for any drive with a disk in it; it now comes on
  when the machine selects the drive and goes off once the machine
  has left it alone for a couple of seconds. For agents:
  `ide_use_disk` lists each drive's `active`.
- A DOS can format a disk in the IDE's floppy drives. Both disk
  controllers answered Write Track, the command a FORMAT lays each
  track out with, as an error, so a blank disk from New Disk could
  not be formatted and no disk could be laid out any other way than
  it came. The command now writes the track into the image: a JV3
  takes any layout, a DMK keeps the track as written, and a JV1 takes
  its own ten sectors. An image that cannot hold a layout reports a
  write fault and is left as it was.
- The IDE's disk controllers answer Read Track, which they answered
  as an error. It gives a whole track as it lies on the disk, with
  its gaps, marks and CRCs: a DMK image has the track itself, and a
  JV1 or JV3 image lays its sectors out as a formatted track holds
  them.
- The IDE's trace views record what they are headed for. Step Over,
  Step Out and the BASIC step ran their instructions without logging
  them; every step is logged now. The Bus Tracer listed writes alone:
  it lists what each instruction read as well. And an interrupt the
  machine takes is an entry of its own, INT or NMI, which the
  Interrupt Timeline looked for and never found. For agents:
  `ide_get_trace` with `bus` gains `reads`.
- The IDE's Orchestra-85 is heard. What a program wrote to it was
  handed to the page without its timing and dropped there, and the
  card was plugged in at the Orchestra-90's ports (75 and 79), where
  no Model I program writes. It is at B5 and B9 now, and its two
  outputs are played through the browser's audio, frame joined to
  frame. A browser holds sound back until the page has been clicked:
  the status bar says so, and for agents `ide_get_state` reports
  `audio: "needs-user-gesture"`.
- The IDE's Commodore 64 makes sound. Its SID kept what a program
  wrote to it and made nothing of it. It has three voices now, each
  with the chip's sawtooth, triangle, pulse and noise and its
  envelope, mixed at the master volume, and a program can read the
  third voice's oscillator and envelope. It is a simplified SID: no
  filter, no ring modulation or hard sync.
- The TZX reader plays the tapes it refused. A CSW recording
  packed with Z-RLE and a generalized data block were each refused
  by name, and a jump or a call sequence was stepped over, so the
  tape played in the order of the file. All four are read now. What
  the reader cannot play as the tape asks, it says: a choice of
  blocks, a request to stop the tape, a block it does not know. The
  Tape Converter shows that under the file, and for agents
  `tape_open_file` and `tape_get_tape` return it as `warnings`.
- The IDE's cassette deck names a tape once the machine has read
  it. It named whatever it was handed: a tape the machine could not
  read showed as loaded, and the one before it was still in the
  machine. A tape that cannot be read is now refused with the
  reason, and what a reader left out of a tape is said under it. For
  agents, `ide_use_cassette` with `load` waits for the machine,
  answers `invalid-input` for a tape it cannot read, and returns
  `warnings`.
- The IDE's machines can be typed on from a phone or a tablet. Their
  keys were the keys pressed on a keyboard, and a touch screen has
  none: a TRS-80's READY prompt could not be answered. On a touch
  screen the emulator's controls show a Keyboard button, which
  brings up the on-screen keyboard and types what it sends on the
  machine. Agents already type with `ide_type_keys`, which now
  presses each key through the same code.
- The Tape Converter reads the TRS-80's own `.cas` and writes what
  a tape decodes to. A TRS-80 `.cas` was "unrecognized", though the
  converter had its codec; it is known now by its leader and sync
  byte and decoded at once. The Hex Dump tab has a Download: a
  TRS-80 tape as a `.cas`, any other tape's bytes as a `.bin`, so
  a WAV recording becomes the `.cas` an emulator loads. For agents:
  `tape_convert_tape` takes `to: "raw"`.
- The Intel HEX and S-record writers and readers are shared code.
  They were the Binary ROM Editor's, and the IDE, which builds
  programs for the same machines, could not use them. They are in
  `src/core/lib/rom/` now, with the size limit a reader works to
  given by whoever reads. Nothing changes in the Binary ROM Editor.
- The IDE downloads a built program as a file a machine can load.
  It wrote the bytes alone, which say nothing of where they load,
  and by a key alone. A program can be had as a Commodore PRG, a
  TRS-80 CMD, Intel HEX or Motorola S19 as well, from a button in
  the Output panel; Ctrl+Shift+E gives the machine's own kind (a
  PRG on the C64, a CMD on the Level II TRS-80s, S19 on the SWTPC
  6800, the bytes on the rest). For agents: `ide_export_file` with
  `kind: "binary"` takes `format`, and gives the machine's own
  kind without it. A CMD is saved as `.cmd.bin`: Windows runs a
  file named `.cmd` as a script.
- The Disassembler reads a program file as what it is. Its picker
  offered `.hex`, `.prg` and `.com`, and every file was listed as
  bytes at 0000: a HEX file as the ASCII of its text, a PRG's load
  address as its first instruction. Intel HEX, S-records, PRG, COM
  and TRS-80 CMD files are opened out of their wrapping and listed
  from the address they give, which stays editable; the status bar
  says which it was. For agents: `disasm_open_file` returns
  `container` and `entry`, and refuses a damaged file.
- The Disassembler can name the places a program jumps to. With
  Labels on, the addresses within the listing that its jumps, calls
  and branches go to get a label, in the listing and in the export,
  for all six CPUs; the exported source builds to the same bytes,
  and still builds with its ORG moved. For agents:
  `disasm_set_options` takes `labels`. The IDE's README no longer
  says the export translates Z80 code into Intel's mnemonics, which
  it never did.
- The IDE says when a ROM is not the size of its slot each time the
  machine loads it, not only when it is uploaded: a wrong variant
  kept from an earlier visit, or put in `public/roms`, gave a
  machine that did not boot and no reason. The upload dialog's
  picker takes a file of any name, where it offered `.bin` and
  `.rom` alone.
- The Disassembler draws a long listing a screenful at a time. Every
  instruction was a row in the page: a 32 KB ROM was more than
  thirty thousand rows, built before anything was shown. The rows in
  sight are drawn, and the rest as they are scrolled to. The hook
  that does it was the Binary ROM Editor's and is shared now
  (`src/core/hooks/useVirtualScroll.ts`).
- The IDE's terminal has a Clear button, as the printer's paper and
  the BASIC output have: what a program wrote stayed on its screen
  until the machine was switched. For agents: `ide_clear_output`
  takes `device: "terminal"`.
- The MPF-1's speaker sounds. A Speaker component was registered,
  declared by no machine and driven by nothing. It follows bit 7
  of the 8255's port C, as the board's does, and what a program
  makes by toggling that bit is heard at its pitch: the monitor's
  own tone loop gives its 1 kHz.
- The IDE's share links are compressed, versioned and measured, as
  the other tools' are: `#share=2:` and the program deflated, in
  URL-safe base64, well under half the length a link had. Share
  says when a link is long, and does not copy one too large to
  arrive whole. Every link made before still opens; a link made
  now does not open in a build from before this one. For agents:
  `ide_export_file` with `kind: "share_link"` returns `status`
  and `tooBig`.
- A Chiptune Studio share link says which version of the format it
  holds, as the other tools' do: `#1:` before the song. A link made
  before, which is the song alone, still opens. A link made now
  does not open in a build from before this one.
- The IDE's peripherals can be plugged in. The catalogue of them was
  filled in by the emulator's start-up, which runs in the worker,
  and the page's own copy stayed empty: the Config panel's
  Peripherals section listed nothing, so no printer, synthesiser,
  Orchestra-85, joystick or Stringy Floppy could be turned on, by
  hand or by an agent. The catalogue is in its registry from the
  start, on the page and in the worker.
- An agent that starts a machine with a speech synthesiser plugged
  in, on a page nobody has clicked, is told the speech is waiting:
  `ide_control` and `ide_build` add `audio: "needs-user-gesture"`
  and a note, and the user is asked for the click. The machine
  runs all the same. It ran, and was silent, with nothing said.
- The IDE's Screenshot and Record buttons are not offered on a
  machine with no screen to capture, and say why: eight of the
  machines show digits, lamps or terminal text, and both buttons
  answered with an error at each press. A recording in hand can
  still be stopped and is kept. For agents: `ide_export_file` with
  `kind: "screenshot"` says a machine has no screen, and that
  `ide_read_output` reads its display, where it said to open a
  panel that was open.
- The IDE's saved states outlast the visit. They were the worker's
  alone, in memory, and a reload emptied every slot. Each is kept
  in the browser as it is saved, and a machine's are handed back to
  it when it loads, so Load State lists them again. The oldest
  state is let go past twenty, as before, and that is now said.
- A saved state can be deleted: Tools has Delete State, which lists
  the machine's states and asks before it deletes one. A slot,
  once used, stayed until twenty newer ones pushed it out. For
  agents: `ide_delete_state`.
- An agent's save or delete of a state is asked about while the
  machine's kept states are still being read, and refused where a
  slot the page had not listed turns out to hold one: the page
  listed a machine's slots before its kept states were back, and a
  state from an earlier visit could be written over unasked.
- The IDE's tutorials follow the processor in use. There were two,
  both for the Z80, and Load into Editor put their code into any
  machine, where on a 6502, a 6800 or an 8080 it did not assemble.
  A tutorial says its processor and machine, its code loads only
  where the processor runs it, and the ones for the machine in use
  come first. Three are new, each ending on its machine's own
  example: the 8080 on the Altair, the 6502 on the KIM-1 and the
  6800 on the ET-3400. For agents: `ide_get_reference` says which
  tutorials fit, and `ide_load_example` refuses one that does not.
- A new IDE project starts where its machine loads a program,
  written as that machine's assembler writes it. It began
  `.ORG 0x4000` on every machine, which is a TRS-80's.
- The IDE's assembler takes `SECTION`, `GLOBAL` and `EXTERN`. The
  editor suggested them and every one was answered "is not
  supported". A section has its own place in the program: an
  `ORG` inside it is its origin, and naming it again goes on where
  it left off. `GLOBAL` and `EXTERN` are accepted and change
  nothing, there being one assembly and no linker.
- The IDE opens a source file from disk: the toolbar's Open File
  puts a `.bas` in the BASIC program and anything else in the
  assembly one, under the file's name. Load read only programs
  saved in the browser, and the Tools menu only project ZIPs. For
  agents: `ide_write_source` takes `file`.
- An agent's `ide_write_source` with a file asks before it replaces
  a program the user wrote, whichever program that turns out to be.
  The question was put by the text of a Files path and the program
  replaced was the one the stored file's name says, so a path
  written with a trailing slash replaced the user's BASIC program
  unasked; and what the user typed while the file was being read
  was replaced too. A file named only by its path is asked about
  when either program is the user's, and the call looks again
  once the file is read.
- The Assembly Converter reads a file and writes one: Open puts a
  source file in the source pane, and Download saves the converted
  output as `converted-<syntax>.asm`. It was paste in and copy out.
  For agents: `asmconv_convert` takes `file`, and
  `asmconv_export_output` is new.
- Chiptune Studio's voices meter and piano keys follow the song as
  it plays. The track rail read "0 of 3 voices in use" for every
  track through a whole song, and no key ever lit: neither was
  told anything. Each track shows the voices its notes hold at
  the playing position, and the open clip's keys light with its
  notes. For agents: `chiptune_get_playback` gives `voices` and
  `keys`.
- Chiptune tracks can be renamed, moved and deleted, from a menu on
  each row of the track rail. A track could be added and never
  taken away, put elsewhere or named, though the New Song page
  says tracks can be added or removed at any time. Each is one
  undo step; Delete asks first and says what goes with the track.
  For agents: `chiptune_edit_track` takes `remove`, `move` and a
  `name`.
- Chiptune's Issues panel says when notes fight over an AY's one
  noise generator or its one envelope generator: a note that
  sounds over another with a different noise period plays with
  the other's, and a second note on the hardware envelope plays
  without it. The drivers noted both on every tick and nothing
  showed them, though the README said they reach the panel. They
  are found from the song, so they are listed before it is played,
  and `chiptune_get_issues` has them.
- Chiptune Studio has snapshots: the toolbar's Snapshots saves the
  song under a name and takes it back to one. A restore is one
  undo step. The store was complete and only its tests used it.
  Ten are kept for a song, a built-in song has none, and deleting
  a song now deletes its snapshots, which stayed in the browser
  with nothing to list them. It is the first tool on the shared
  snapshots dialog. For agents: `chiptune_list_snapshots`,
  `chiptune_create_snapshot`, `chiptune_restore_snapshot`,
  `chiptune_rename_snapshot` and `chiptune_delete_snapshot`.
- An agent's `chiptune_delete_snapshot` asks before it deletes,
  however the snapshot's name is written. The question was put by
  an exact match on the name and the delete went by a lookup that
  takes a name in any case and with spaces around it, so "draft"
  deleted "Draft" unasked. The question names the snapshot as it
  is called.
- Chiptune Studio plays swing, and the transport has a Swing box
  beside the tempo. Swing was in every song, validated and kept
  by every file, and a song played straight whatever it was set
  to. Every second row plays late by the swing's share of half a
  row, in playback, in every export and in the MIDI file, and the
  playhead follows. A song is as long as it was. For agents:
  `chiptune_set_song` takes `swing`.
- Chiptune Studio has Song Settings: the song's name, its key,
  its length in bars and the master limiter. Each had a place in
  the song and no control, so a new song stayed in C major, though
  the chords it is offered follow its key. The chord lane has a
  Clear for all its chords. For agents: `chiptune_set_song` takes
  `name`, `keyRoot`, `scale`, `lengthBars` and `limiter`, and
  `chiptune_edit_chords` takes `clear`.
- Two agent tools that came to return a name say so: a browser's
  agent is told that the result of `chiptune_set_song` (the song's
  name) and of `ide_write_source` (the name a file was opened
  under) carries text the site did not write.
- Chiptune patterns can be renamed, duplicated and deleted. The
  Clip tab renames the clip's pattern and gives the clip a copy of
  its own to change by itself. A pattern no clip plays, which
  Issues said to delete and nothing could, has a Delete on its row
  there. For agents: `chiptune_edit_pattern` takes a `name` and
  the ops `duplicate` and `remove`.
- A chiptune track has Chip Settings, in its menu: an AY's
  variant, stereo and clock, and a SID's model, filter curve,
  clock, filter cutoff, resonance and bands, and volume. They
  drive the sound and nothing set them, though the instrument
  panel says the filter belongs to the track. A slider's drag is
  one step for Undo. For agents: `chiptune_edit_track` takes
  `chipConfig`.
- A chiptune song's name may be 100 characters wherever one is
  given. The New Song page cut it at 80 where the agent's rename
  and duplicate took 100, and each place wrote its own number.
- The chiptune library edits a song's details. A card's Edit
  Metadata sets its name, description, author and tags; the
  search reads all of them and the filters use two, and nothing
  could set them. For agents: `chiptune_update_song`.
- A chiptune note's velocity can be set. The pattern's toolbar
  has a Velocity box for the selected notes, and the piano roll
  draws a softer note fainter. A note's velocity scaled its level
  on the chip all along, and a drawn note's was always full. For
  agents: `chiptune_edit_notes` takes `velocity` on add and
  update.
- A chiptune note's slide plays. A song's note could carry a slide
  to the next note, and nothing read it: it played as a held note.
  It now glides over its length into the note that follows on its
  voice, in playback and in every export that comes from the
  chip's registers.
- A slide can be made in Chiptune Studio. The pattern's toolbar
  has a Slide button for the selected notes, the piano roll draws
  a slide as a line across its note, and a screen reader is told
  of it. A slide came from a file or not at all. For agents:
  `chiptune_edit_notes` takes `slide` on add and update.
- Chiptune Studio's playback quality can be chosen. The status bar
  named the tier and could not change it. Its Quality box now
  offers Fast, Accurate and Maximum, each with what it means, and
  the browser remembers the choice. A change stops playback, and
  the next Play goes on from the same place. For agents:
  `chiptune_set_view` takes `quality`.
- Mod+Wheel zooms Chiptune Studio's timeline and piano roll, as
  its help says; the browser zoomed the whole page instead. A
  trackpad's pinch does the same. The help no longer lists a
  touchscreen pinch or a long-press menu, which the editor does
  not have.
- A chiptune song file's repairs are all reported. A missing
  section was listed when a file was imported; a bad value inside
  one was put right without a word, so a file whose tempo was
  "fast" opened as if nothing had been wrong. The import now says
  what each such value was and what it used, counts the notes and
  clips it brought back into range, and holds the song until the
  repairs are accepted.
- A chiptune VGM export writes a register dump for every track
  the VGM leaves out. Only a SID track had one: a third AY track,
  or an AY track on another clock or of the other kind, was in no
  register-level export at all. An AY dump names R0 to R13 and
  says in which frames the envelope was struck; its file ends in
  `-ay.csv`.
- A register dump's first line keeps the track's name on that
  line and in its first cell. The name is the song file's: a line
  break, comma, semicolon or tab in it started a row or a cell of
  its own, which a spreadsheet reads as a formula.
- Chiptune Studio's status bar shows where the playhead is. It
  showed "001:1:00" wherever the song was: the position of row
  zero, written once.
- Chiptune Studio's transport has one Stop. The button drawn as
  "back to the start" was a second Stop; it is now Back to Start,
  and a song that is playing plays on from the first row. The
  status bar shows the zoom as a multiple of the size the editor
  opens at ("×1", "×2") in place of pixels to a row.
- Chiptune Studio remembers the scope's mode and colour, and the
  piano roll's snap and note length, per browser. Both had a
  storage key that nothing read or wrote, so each went back to
  its default on every visit.
- Chiptune Studio's editor has Duplicate. A built-in song said
  "Duplicate the song to change it" and the way to do it was back
  in the library; the toolbar now has Duplicate to Edit there, and
  Duplicate on a song of the user's own, whose copy keeps the
  changes not yet saved. `chiptune_duplicate_song` is on the
  editor's page too.
- The four libraries' list tools say where the next page starts:
  `nextOffset`, null after the last. `chiptune_list_songs` and
  `kicad_list_projects` take `clearFilters`, which their bindings
  read and their schemas refused, so an agent could not list past
  the filters the page had set; and `filterValues`, for what each
  filter can be set to.
- Chiptune Studio's section markers can be edited. Templates and
  built-in songs came with Intro, Verse and Chorus over the ruler
  and nothing added, renamed or removed one. The rail's + Section
  adds a marker at the playhead's bar, and a marker opens in place
  to be renamed or deleted. `chiptune_get_song` lists them and
  `chiptune_edit_sections` adds, renames, moves and removes them.
- Chiptune Studio's Sound tab edits every setting of an
  instrument. The pitch bend macro and the vibrato's delay, which
  the driver applies at every tick and the presets set, had no
  control; the instrument's name and category were words in the
  header. Each now has one, and `chiptune_set_instrument` takes
  them.
- Chiptune Studio imports MIDI. A Standard MIDI File (format 0
  or 1) becomes a song from the import page or
  `chiptune_import_song`: its notes, tempo and time signature, a
  track for each part. What a chip song cannot hold, such as a
  fourth note at once on a chip or a tempo that changes, is
  listed before the song is made. MIDI could be exported and not
  read back.
- Chiptune Studio's preset picker marks the preset an instrument
  was made from; it looked for a preset with the instrument's id,
  which a copy never has. A macro's loop and release go on any
  step (Alt-click and Shift-click), where they could only be the
  first and the last, and − Step shortens a table by one.
- A shared chiptune song can be heard before it is saved. The
  shared page said "have a look before you keep it" and showed a
  picture; it now has Play and Stop, and
  `chiptune_play_shared_song` for agents.
- `logic_export_image` pages a long SVG. One over a page came
  back with a `nextOffset`, and the tool's schema refused the
  `offset` the rest was to be asked for with.
- A drag on one of several selected items in the Logic Simulator
  moves them all: devices and decorations, with a wire between two
  moving devices moved whole. It moved the item under the pointer
  alone, and the click that ended it then selected that one.
  Escape puts all of them back. `logic_move_items` moves several
  items the same way, and moves nothing when one is locked.
- A click on a member of a group in the Logic Simulator selects
  the whole group, and `logic_select` does the same. Groups were
  made, saved and taken apart, and nothing asked which group an
  item was in: a click selected the one item.
- The Logic Simulator's Breakpoint device pauses a run in Debug
  mode when its condition becomes true, and a notice names it. It
  was described as a breakpoint and only drove an output. Its
  trigger mode is a list of the two modes, and `logic_get_state`
  says which breakpoints a run stopped at.
- The Logic Simulator's sniffers survive Undo and Redo. Either
  dropped every one, as New and Open do; a sniffer now stays
  while the pin it is on is still there.
- The Logic Simulator saves a sheet's sniffers with it: each
  one's pin, name and colour. A sheet set up for debugging opened
  again with none. A sheet with no sniffers is saved byte for
  byte as before, and setting, renaming or removing a sniffer
  counts as unsaved work.
- The Logic Simulator keeps a recovery copy of a sheet with
  unsaved work in the browser, and the next visit offers it. The
  editor kept a sheet nowhere but on the page, so a crash or a
  closed tab lost it. `logic_recover` takes or discards the copy
  for an agent.
- `logic_edit_decoration` sets what the Properties panel sets: a
  decoration's size, rotation, arc, points, a text's formatting
  and an image frame's picture, in place. An agent could resize
  a rectangle only by drawing another, which lost its id, its
  place in the stack, its lock and its group.
- The Logic Simulator's Properties panel shows each setting's
  description under its row, and a setting that takes one of a
  few values is a list: an Edge Detector's mode, a Breakpoint's
  trigger mode, a Truth Table Input's label. They were text
  fields, and an Edge Detector whose mode was mistyped never
  fired.
- Opening a Logic Simulator file says when it was a snapshot or
  of an older format, in a notice on the sheet, and
  `logic_open_file` returns the file's `kind` and `migratedFrom`.
  Open knew both and told nobody. The notice is of a new "info"
  kind, a polite status in place of an alert, which a run stopped
  at a breakpoint now uses too.
- The Logic Simulator's Properties tab shows a selected junction:
  its id, where it is, and the wires that meet at it with what is
  at each one's other end. It answered "Unknown selection type".
  A selection of several things counts and lists its junctions and
  decorations beside its devices and wires.
- `devices_save_file` saves the Device Showcase's open demo as the
  file its Download writes, which `logic_open_file` opens in the
  Logic Simulator. An agent could read a demo and not save it.
- A Schematic device's sub-sheet is loaded from a file and
  downloaded as one in the Logic Simulator's Properties panel,
  with its inputs and outputs counted. It was a one-line text
  field that a whole saved file had to be pasted into. A file
  that carries no circuit is refused with the reason.
- The Logic Simulator's 74LS636 is the part its data sheet
  describes: the write, read, latch and correct cycles on S0 and
  S1, the check word and the syndrome by the data sheet's tables,
  one wrong bit corrected and two flagged, on the part's own
  pins. It was a stand-in whose flags never rose and which failed
  its own test cases. A sheet saved with the stand-in opens as
  the stand-in, wired as it was; its Properties can make it the
  part.
- The Logic Simulator's 74LS630 is the sixteen-bit part of the
  same data sheet, in its twenty-eight pins, with six check bits.
  It was a sixteen-input parity checker in twenty pins. Sheets
  saved with that open as it was, as the 74LS636's do.
- The Logic Simulator's Digital Analyzer downloads its samples as
  a VCD file, which GTKWave and PulseView open, and
  `logic_export_trace` returns the same file to an agent. The
  analyzer could only clear what it had captured.
- The KiCad Viewer's inspector lists the import's notes: what was
  not drawn, and where the schematic and the board disagree.
  Every project carries them, and nothing showed them after the
  import page. `kicad_get_project` returns them as `importNotes`.
- The KiCad Viewer's schematic and board zoom under a pinch, about
  the point between the two fingers. Two fingers only panned, and
  a phone could zoom with the buttons alone.
- The KiCad Viewer draws a schematic's embedded pictures, under
  the wiring, at the size KiCad gives them. They were read from
  the file and never drawn, and the import report did not say so.
  A picture that is no PNG, or declares more than 4096 by 4096
  pixels, is now in the report as not drawn.
- The KiCad import takes a schematic file by itself, with its
  board if it has one, and says its settings are KiCad's
  defaults. A KiCad 5 project is told what it is and to save it
  in KiCad 6 or later, where it was told "No KiCad project".
- The KiCad Viewer writes the pages a global label is on beside
  it, where the project shows intersheet references, with the
  project's own-page, short-form, prefix and suffix settings.
  The settings were read and the references never drawn.
- The KiCad Viewer draws a net's wires in the colour, widths
  and line style of its net class: the class a netclass flag
  names, or the first pattern the net's name matches. Classes
  were read with their colours, and no net was ever in one.
- The KiCad Viewer's inspector says when a part is marked Do
  not populate, Excluded from BOM or Not on the board, and no
  longer warns that the board has no footprint for a part the
  schematic keeps off the board.
- The KiCad Viewer downloads an imported project's file: Download
  Project File in the viewer's header and in the project's card
  menu. The import page asked for "a .kicad.json saved from the
  viewer", which the viewer could not give.
- The KiCad Viewer's search finds what only the board has: a part
  with no symbol, and a board net that is not one schematic net,
  such as one the board splits off. Links and agents could
  select them, and the search box could not find them.
- The KiCad import takes a project folder that is dropped on the
  page. It saw that a folder had been dropped and said to choose
  it with the button instead.
- The GAL Assembler saves the source as a .pld file, and asks
  before an example replaces a design that is nobody's example.
  A .pld could be opened and not saved, and an example wrote over
  the only copy of the source without a word.
- The GAL Assembler's internals view rings the fuses on the
  design's active paths and says which pin an input's label is
  for when the pointer is on it. Both were built and never wired.
- The GAL Assembler can write the JEDEC file with its security
  fuse set: a switch on the JEDEC tab, off until it is turned on,
  that warns the programmed part cannot be read back. The writer
  could set the fuse and no control reached it.
- The GAL Assembler says of a CUPL source what it is and that it
  reads GALasm. A WinCUPL .pld was refused with "type of GAL
  expected" and a list of characters, with no word of why.
- The GAL Assembler opens a JEDEC file to look at: "Open .jed"
  shows the design its fuses program in the output tabs, with pins
  named by their numbers, and leaves the source alone. The tool
  wrote .jed files and could not read one. Agents open one with
  `gal_open_jedec`.
- Chiptune Studio keeps its songs as files. A song is in Files
  under /Songs as the .rsong.json it exports as, Open there loads
  it in the editor, and a song file put into Files is in the
  library. Songs saved before are brought across once, under the
  ids they had, and the store they were in is kept. In a browser
  with no IndexedDB they stay in localStorage, as before. A reset
  no longer deletes songs: it clears their snapshots and the
  recovery copy.
- The GAL Assembler opens and saves its source in Files. The
  strip above the editor names the source's file and whether the
  source differs from it, with Open, Save and Save As there; Open
  on a GAL source in Files loads it. The working copy the page
  always kept stays, with the file it belongs to remembered beside
  it, and "Open .pld" and "Save .pld" still read and write this
  computer. Agents save with `gal_save_file`, which asks before
  it changes what a file holds, and `gal_open_file` takes a GAL
  source's path in Files as the open file.
- The Logic Simulator opens and saves its sheet in Files. A strip
  under the file toolbar names the sheet's file and marks work the
  file does not have, with Open, Save and Save As there; Open on a
  schematic in Files puts it on the sheet. New, and a file opened
  from this computer, leave the sheet with no file, so Save cannot
  write them over the one that was. A snapshot opens from Files
  but is never the sheet's file, because Save writes a circuit and
  would drop the state the snapshot holds. Open, Save and Save
  Snapshot in the toolbar still read and write this computer.
  Agents save with `logic_save_schematic`, which asks before it
  writes over a file, and `logic_open_file` takes a circuit's path
  in Files as the sheet's file.
- The Assembly IDE opens and saves its assembly program in Files.
  A strip under the toolbar names the program's file and marks an
  edit the file does not have, with Open, Save and Save As there;
  Open on an assembly source in Files puts it in the editor. With
  that, every kind of file Files knows opens in its tool. The
  file is the program's until another program is put in the
  editor: a machine switch, an example, a saved program, a share
  link, a project's file or a file from this device leaves it with
  no file, so Save cannot write them over the one that was. The
  browser's own copy of each machine's program, the programs saved
  by name and the downloads are as they were. Agents save with
  `ide_save_file`, which asks before it writes over a file, and
  `ide_write_source` takes an assembly source's path in Files as
  the program's file.
- A hosted KiCad project says what licence it is under. The list
  of pinned projects always recorded each one's licence, and the
  importer dropped it on the way to the bundle. It is now written
  into the bundle's source, and shown on the project's card, in
  the printed report's source line and by `kicad_get_project` and
  `kicad_list_projects`. A bundle is a file: only an SPDX
  expression is shown as a licence, and anything else in its
  place is shown as none. The nine hosted bundles were imported
  again, and differ by that one field.
- The GAL22V10's AR and SP terms are in the Internals view and in
  what agents read. The two rows, the first and the last of the
  matrix, are no macrocell's, and the view went through the
  macrocells: they had fuses at the closest zoom and nothing else.
  Each now has its line, its AND gate and its name where it leaves
  the array, a tooltip that says it is every register's, and its
  links at the middle zoom. `gal_get_output` counts 132 rows where
  it counted 130, and gives the two terms with their equations
  under the roles AR and SP.
- The Internals view wires the pins it left hanging. An input on
  the package's right side, a macrocell's pin used as one among
  them, runs to its columns in the array. Pin 1 clocks each
  register in registered mode and on a GAL22V10, and the /OE pin
  runs to the buffer of each registered output in registered
  mode, which now shows its EN input.
- The 6502 assembler takes `#<ADDR` and `#>ADDR`, the low and the
  high byte of a value, in all four of its syntaxes. They were
  refused as an invalid expression. The 6800's syntaxes are left
  as they were: Motorola's assemblers use the same two signs to
  force an addressing mode.
- The assembler's preprocessor no longer loses the rest of a file
  to a `MACRO` with no `ENDM`: it is an error at the line that
  opens it, where the program used to assemble to whatever came
  before. A macro may call another, up to 16 deep, and one that
  calls itself is refused by name. `MACRO`, `ENDM`, `IF`, `IFDEF`,
  `IFNDEF`, `ELSE` and `ENDIF` are read with a leading dot, as
  `.INCLUDE` already was.
  Every line a call reads from a macro's body counts toward the
  limits on what macros may write out, and the first hundred
  wrong calls are listed.
- The IDE's serial line carries bytes both ways. What a TRS-80
  with the expansion interface sends from its RS-232 reaches the
  Epson plugged into it as well as the Terminal panel: the line
  between the two was drawn and carried nothing. What is typed in
  the Terminal panel comes in at the machine's serial port, where
  every key used to be dropped. Agents type there with
  `ide_type_keys` and `to: "terminal"`.
- The IDE documents every instruction of the 6800, the 8080 and the
  8085 in hover, completion and the Instructions panel. The 6800
  had 47 of its 107 mnemonics, the 8080 lacked sixteen conditional
  calls and returns and four jumps, and the 8085 had nothing on
  RIM and SIM. ABA, SBA, CBA, INS and DES are colored as
  instructions in 6800 source.
- The SBC-85's terminal is on the machine's I/O ports: data at
  01H, status at 00H. Its own example, which sends each character
  with `OUT 01H`, printed nothing, and no instruction could read
  a key that was typed.
- The 8085's RST 5.5, RST 6.5, RST 7.5 and TRAP inputs can be
  driven by the chips on a board, where only a test could raise
  them. On the SDK-85 a key raises RST 5.5 and the 8155's timer
  raises TRAP as its count ends, which is how the board's monitor
  waits for a key and single-steps. RST 7.5 is remembered on its
  rising edge only, and the first RIM after a TRAP says whether
  interrupts were on before it.
- The Assembly Converter turns a Z80 `JR` into the 8080's `JMP`,
  and `JR NZ`, `Z`, `NC` and `C` into `JNZ`, `JZ`, `JNC` and `JC`,
  where each was "No 8080 equivalent" with an error. A `JR` whose
  target is counted from the instruction itself (`$+3`) is still
  left for the reader, since a `JMP` is a byte longer.
- The 8080 and 8085 assemblers take `SET`, which their completion
  offered and they refused: a name is given a value it may be
  given again further down. The Z80's spelling of it, `DEFL`, is
  taken in Z80 source, where `SET` stays the bit instruction, and
  the Assembly Converter writes each as the other CPU's.
- A watch of `S` on a 6502 shows the stack pointer, and a
  breakpoint whose condition asks about `S` stops: the watch
  showed `??`, and the breakpoint went by without a word. The
  6502's flags can be watched and asked about by letter, as 1 or
  0: `C == 1`.
- On a TRS-80 with the Expansion Interface, selecting the second
  cassette deck puts the cassette port on it: the port had the two
  decks and the interface had the select, and nothing told the one
  of the other. The select is still where the emulated interface
  has it, on port E0.
- The Tape Converter says what a tape's own checks say of it.
  The ZX Spectrum's, the Apple II's and BASICODE's checksums, the
  parity bit on each byte of a Commodore or COSMAC tape and the
  second copy on a Commodore or TI-99 tape were taken off and
  never looked at, so a damaged recording decoded as clean data.
  What fails is listed beside the decoded bytes and in what agents
  read (`decodeProblems`), and a Commodore byte or a TI-99 record
  damaged in its first copy is taken from its second.
- The Tape Converter lists a BASIC program from a tape a real
  machine wrote. A TRS-80's CSAVE puts D3 three times and a name
  before the program, an MSX's a header block of sixteen bytes,
  and a BBC Micro cuts the file into blocks behind headers of
  their own; the listers looked for a program at the tape's first
  byte and found none, or found another machine's.
- The Terminal panel answers a program that asks what terminal it
  has: ESC Z is answered ESC / K, down the line the keys go. The
  VT52 gave its answer to a callback nothing had set.
- The Z80 assembler writes the halves of IX and IY as registers
  (`IXH`, `IXL`, `IYH`, `IYL`), `IN (C)` and `OUT (C),0`: the
  emulated Z80 ran them and the disassembler printed them, and
  `LD A,IXH` was "Undefined symbol: IXH". A disassembly now
  assembles again to the bytes it came from, for every opcode. The
  four names are registers from here on, so a program that used
  one as a label gets the register where it writes that name as an
  operand, as it always has with `H` or `L`. The converter says an
  instruction on one has no 8080 equivalent.
- On the emulated Z80, `BIT n,(HL)` leaves the two undocumented
  flags as the processor does: bits 11 and 13 of its internal
  MEMPTR register, not bits 3 and 5 of the byte tested. MEMPTR is
  kept in a saved state, so a machine put back gives the same
  flags, and is left out of the execution log's changed registers.
- A program too long for the machine is not loaded. The Apple I's
  and the Commodore 64's files say how much room there is for a
  program at their load address, and nothing read it: a program
  that ran past the Apple I's RAM was "Assembled" and loaded as far
  as the RAM went. The build now refuses it and says how far it
  runs and how far the room goes, in a toast, in Problems and in
  what `ide_build` returns. Four other options the machine files
  set were read by nothing and are gone from them (`resetVector`,
  `jumpAddress`, `interruptMode`, `interruptFrequencyHz`), as is a
  "halt" reason for a pause that nothing ever sent.
- The Tape Converter shows what a Coleco Adam data pack holds. A
  `.ddp` is the pack's blocks, not a recording, and the signal the
  converter makes of one is its own, which no encoding reads back:
  a pack opened with a waveform and no Hex Dump. Its bytes are now
  shown with no encoding chosen, and the source-encoding choice
  says so ("None: the file is its data"). The reader's notes no
  longer call that signal the Adam's.
- A WAV recording of a tape is read at the depths recorders write:
  24- and 32-bit PCM and floating point, as well as 8 and 16 bits,
  and with the "extensible" header that anything above 16 bits is
  meant to have. Each of these opened as a tape of nothing. So did
  a recording made quietly (below about -26 dBFS) or one sitting
  off centre, which never crossed the reader's fixed levels: it is
  now read by levels taken from its own swing. A recording the
  fixed levels read is read exactly as it was, in the Tape
  Converter and on the emulator's cassette deck alike.
- A trainer's keypad takes the sixteen hex digits from the
  keyboard and no other key. Every key whose name begins with A to
  F was read as that digit: Enter and Escape typed E, Backspace B,
  Delete D, and Control, held for a shortcut, typed a C on the
  KIM-1, the MPF-1, the SDK-85 and the ET-3400. A line end in text
  an agent types there is passed over, where it typed an E.
- The IDE's Keyboard Map shows the loaded machine's keys. It said
  it showed which keys are mapped to the machine and drew the same
  forty for every one. It draws your keyboard with the keys the
  machine takes bright and the rest dimmed, asked of the handler
  the keys go through; a trainer gets its own keypad, and a front
  panel a line saying it takes no typing. A key lights by where it
  is, so Shift and 1 light the 1 and it goes out when let go; keys
  typed in the editor no longer light it, and none stays lit after
  the window loses the keyboard.
- In the Logic Simulator, every Truth Table Input placed was
  labelled A, and every Sheet Input IN and Sheet Output OUT. Two
  inputs labelled A are one column: both took the same value in
  every row, so the table repeated its rows and never tried the
  two unlike. A port placed, pasted or duplicated beside another
  now gets a label of its own (B after A; IN2 after IN). A truth
  table of inputs that share a letter is refused, with the letter;
  validation warns of sheet ports that share a label; and a sheet
  test no longer logs a change at every tick for two outputs of
  one label.
- The Logic Simulator's 74LS114 has a 2Q output. Its second
  flip-flop had the complement only, so its true output could not
  be wired. Every other pin is where it was, and saved circuits
  open as before.
- The Logic Simulator's ALUs drive their look-ahead outputs. The
  74LS181's G never went low and its P came from A AND B whatever
  the function; the 74LS381's and 74LS382's G was held low, and the
  381's P was high for propagate. Each is now the group generate
  and propagate of what the chosen function adds, low when
  asserted, so the carry out is G, or P with the carry in. F and
  the carry out are as they were. The 74LS182's own carry pins are
  not changed here: they still read and drive the other way up
  from the chip, so a look-ahead adder needs an inverter on each.
- In the Logic Simulator, a device moved so that a pin lands on the
  end of a wire drawn into empty space is connected to it. Such a
  wire ends on a junction of its own, and only an end on no
  junction counted as loose, so the pin sat on the wire's end and
  nothing was connected. The junction goes when the end is taken
  by a pin; one where wires meet is left alone, as before.
- A Logic Simulator snapshot keeps Invalid values and what is
  inside a sheet. An Invalid pin, bus line or state value was
  dropped on the way to the file and came back as a new device's;
  it is written as a word now. A sheet's own circuit was rebuilt at
  power-on, so a counter in a sheet saved at five reopened at
  nought beside outputs that still said five; a snapshot now keeps
  the state of every device in the sheet, at any depth, and only
  for the sheet it was taken from. Snapshots saved before open as
  they did.
- The Logic Simulator's 74LS71, 74LS72 and 74LS78 have the
  asynchronous inputs the chips have: a preset on the 71, a clear
  on the 72 and a preset for each flip-flop of the 78. With preset
  and clear both held low, both outputs are HIGH. Every other pin
  is where it was, an input left unwired is released, and saved
  circuits open as before.
- The Logic Simulator's 7-segment decoders drive their BI/RBO pin.
  The 74LS46, 47, 48, 247 and 248 read it as the blanking input
  and never pulled it LOW while blanking a zero, so the next
  digit's RBI was told nothing and a row of digits kept its leading
  zeros. The pin goes both ways now; a wire that drove it before
  still blanks the digit.
- In the Logic Simulator, an image's border takes its Line Style,
  and can be taken off. Dashed and Dotted did nothing to it, and
  Stroke Width stopped at 1, so the border every new image has
  could not be removed in the panel. An image's Stroke Width goes
  down to 0 now, which is no border; the other shapes keep at
  least 1.
- In the Logic Simulator, a text of several lines is drawn as
  several lines. The properties panel takes Enter in a text, and
  the canvas drew the line break as a space, with a background and
  border one line high; double-clicking the text opened a field of
  one line, where the next key lost every break. Each line is drawn
  below the one before, the box is as high as the lines, and the
  field holds them: Enter is done, Shift+Enter is a new line.
- The Logic Simulator's Value Toggle can be set to go through
  High-Z and Invalid. It has a label and a colour for each, but the
  list of its values took no edit, so every toggle was HIGH and
  LOW. Its values are letters now, in the order a click goes
  through them: H, L, Z and X, up to eight, in the panel and for an
  agent. A toggle from a circuit saved before goes by the list it
  has until its letters are set. A place past the end of the values
  goes round for the output as it did for the body.
- The KiCad Viewer draws a text box that is inside a symbol. It
  was read with the symbol and painted by nothing, so the symbol
  lost the box's frame, its fill and its text, and no import note
  said so. It is drawn with the symbol now, turned and dimmed as
  the symbol is, its text wrapped to the box and upright.
- The KiCad Viewer draws knockout text on a board as a box with
  the letters on it. The flag was read and never looked at, so the
  text was plain letters. The box is filled on the text's layer,
  turned with the text, and the letters are in the board's
  background colour; KiCad cuts them out of the box, which the
  import notes now say, with how many texts there are.
- The KiCad Viewer draws a pin as the alternate its symbol chose.
  The alternate's name was drawn and its type decided the
  connectivity, but the pin itself was drawn as the library's first
  definition: an inverted alternate had no bubble and one that is
  not connected had no cross.
- The KiCad Viewer writes out the text variables it left as they
  stand. A symbol's fields and its library's texts now know the
  symbol: its reference, value, footprint, datasheet and unit, and
  its fields by name. `${PROJECTNAME}` is the project's name, on a
  sheet, on the board and in a net's name, and `${CURRENT_DATE}` is
  the day the page is drawn on.

### Phase 17 - UI, accessibility and design tokens

- A row of a library's list view is reached with Tab and opened with
  Enter or Space, in all four tools that have one. It was a clickable
  box that the keyboard went past. Its Pin and Delete, drawn only
  while a pointer hovered over the row, are also drawn while the row
  holds the focus and always on a touch screen.
- A character set's row in the list has a menu with Rename, Edit
  Metadata, Export and Duplicate, which only its card in the grid
  offered.
- A snapshot is chosen from the keyboard. In the Character ROM
  Editor's Snapshots dialog and in the shared one Chiptune Studio
  uses, a snapshot's row was a clickable box that Tab went past: one
  could be renamed and deleted from the keyboard, and never chosen,
  so never restored. Its name and facts are a button now, which says
  whether it is the one chosen.
- The Character ROM Editor's pixel canvas can be drawn on from the
  keyboard. Reached with Tab it has a pixel cursor: the arrows move
  it, and Space presses the pixel as a click does, drawing on while
  it is held and the cursor moves. There was no key that placed a
  pixel. Up and Down stay Previous and Next Character for whoever
  draws with the pointer: a click in the canvas leaves the keys to
  the page, as before. The shortcut sheet lists the canvas's keys.
- A row's actions are drawn without a pointer over the row: for the
  keyboard's focus, and always on a touch screen. They were drawn on
  hover alone in the Binary ROM Editor (a bookmark's Edit and Delete,
  the Data Inspector's copy buttons) and in the Assembly IDE (a
  watch's Remove, a breakpoint's Edit and Remove, a watchpoint's
  Remove; a project's and a file's Delete on touch).
- Buttons that carry only a letter or a sign are named by what they
  do: the Chiptune mixer's M and S ("Mute Lead", "Unsolo Pad"), the
  Logic Simulator's zoom "-" and "+", and the IDE's "×" beside a
  watch.
- Every label in the Character ROM Editor names a field. 114 of them
  in 33 files were text beside a field and tied to none, so a
  click on one did nothing and a screen reader came to a number with
  no name: the import pages' sizes and ranges (three pairs of fields
  called X and Y on the image importer alone), the export panels'
  options, and the fields of Resize, Scale, Go to Character, Notes,
  Hex Paste, Share and Snapshots. Each is tied to its field now. A
  heading over a row of buttons, a pair of fields or the anchor's
  nine positions names them as a group, and a label that held only a
  help button, and so opened the help when its text was clicked, is a
  heading.
- "Invert colors" on the image importer and "Center glyphs in cells"
  on the font importer change when their text is clicked. The label
  was tied to its switch and toggled the option itself as well, so
  one click made two changes.
- Every label in the Binary ROM Editor names a field: the export
  page's file name and options, the bookmark form, and the fields of
  Save As, Go to Offset, Search, Share and the import page. 27 were
  tied to none. The export page's lists (Data Type, Assembly Syntax,
  Number Format, S-Record Format, Element Byte Order) had no name but
  the value chosen; each is in a group named by its heading now, so
  both are heard.
- Three labels in the shared components name what they stand over:
  "Manufacturer & System" names its two lists as a group, "Create
  New Snapshot" is its name field's label (and the description beside
  it has a name that does not go when it is typed in), and the file
  type's heading, over a list that is named already, is a heading.
- In the Assembly IDE the memory editor's six formats (Hex, Unsigned,
  Signed, Octal, Binary, ASCII) are each their field's label; a
  breakpoint's condition and the converter's two boxes have names
  that stay when there is text in them, where a placeholder was all
  they had; and the headings beside the disk format, track count, ROM
  and source encoding lists, which are named already, are headings.
- A shape's properties in the Logic Simulator are named. About fifty
  fields had their names written beside them and tied to nothing, and a
  curve's panel has four called X and four called Y. Each row is its
  field's label, and each section (Position & Size, Start Point,
  Control Point 1, Style, Transform) is a group named by its title. A
  text's box, an arc's and the rotation's sliders, and a color that
  can be taken away with its None button have names of their own.
- The Logic Simulator's export dialog ties Padding and Pixels per mm
  to their fields and names its three formats as a group. The device
  catalogue's Advanced switch answers a click on its name: the name
  stood in a label that held no field, so the pointer said it could
  be clicked and a click did nothing. The catalogue's search, the
  item list's filter, a signal's name box, each box of a list of
  names, a sheet test's tick and a text edited in place have names;
  a placeholder, or nothing, was all they had.
- One check holds the whole site to it: a `<label>` names a field, by
  `htmlFor` or by holding it, and one that is tied to a field has no
  click handler of its own. 156 labels did not when it was written.
- A number can be typed into the image importer's fields. Each one
  clamped and wrote its option on every keystroke: a character width
  of 40 was 32 before the field was left, an emptied field was 8 at
  once, so a width could not be cleared and typed again, and every
  key read the sheet again. A field holds what is typed now, writes
  it once when it is left or Enter is pressed, and says so while it
  is out of range. The first character's offset is held at zero or
  more, as the agent's tool holds it. The shared number field takes a
  hint, so each field's tooltip still says what it is for, before its
  range.
- The font, BDF, PSF, text and binary importers' numbers can be typed
  the same way: sixteen fields that clamped on every key, so that a
  width could not be cleared and typed again. The text importer's
  Width and Height said 16 was their most and took 40; they hold to
  it now. A binary's Skip Leading Bytes is marked while it is past
  the file's end.
- Enter in a number field confirms a dialog with the number that was
  typed. The field wrote its number and the key went on to the
  dialog, which answered with what it held before: it would have
  confirmed the old value, or taken the confirmation for unavailable
  because nothing had changed yet. The field has written by the time
  the key goes on, and the dialog confirms as it is then. No dialog
  that confirms on Enter held such a field until now. The field can
  also tell a page when what is typed is out of range, for a page
  that says so in words of its own.
- A new character set's Width, Height and Number of Characters, and
  the binary importer's Width and Height, keep what is typed. A
  number outside the range was not taken and the field went back to
  what it held at once, with the line that says what the field takes
  left under it; an emptied field went back too, so the 8 could not
  be taken out to type 12. The text stays now, marked, with that line
  under it, and the field takes the nearest it can when it is left.
  The count's field has a name: the heading over it was not its label.
- A number can be typed into Resize, Paste Hex and Scale. Resize's and
  Paste Hex's sizes clamped each key, so an emptied field was 1 at
  once. Scale's own factor refused what was not yet a factor: the 0
  of 0.5 was not taken and the field went back to what it held, so a
  factor below one could only be pasted. Enter in Resize's or Scale's
  field applies what was typed.
- The Binary ROM Editor's export holds Bytes Per Line to the 32 its
  four fields declare, as the agent's tool does; they took any
  number. The number can be cleared and typed again: an emptied
  field was 16 at once.
  A new binary's File Size field takes its name from the heading over
  it; it had none.
- Resize, Scale and a note's deletion say what they did once they are
  confirmed ("Resized to 12×8", "Scaled 3 characters", "Note
  deleted"), as Reorder, Copy From and Import do. They changed the
  set and closed without a word.
- A note is saved with Command+Enter on a Mac, where only Ctrl+Enter
  did it, and the dialog names the key as the keyboard has it.
- The export-all page's "Select All" chose the sets its filters show
  and no others, and "Add Filtered" said the same of itself in another
  word. They are "Select Shown" and "Add Shown".
- A pinned set's ring and pin are drawn. Their color was
  `retro-yellow`, which the site does not have, so they were drawn in
  nothing; they are amber, as the list view's pin was.
- The Character ROM Editor's header names a character by where it is
  in the set: "#65 · 0x41 of 128". What that place is in ASCII stands
  beside it as a reading of it ("ASCII 'A'", "ASCII NUL"), with a
  tooltip that says the set may put another character there. It read
  "NUL (Null)" for index 0 of every set, an Apple I ROM's included.
- A closed group of the transform toolbar keeps its buttons out of the
  tab order; they were reached, unseen. The sidebar's second
  "Characters" heading is "Grid", and its toggle says whether the grid
  is open. The erase toggle has one name, "Erase", and its state says
  whether it is on.
- A character's context menu opens from the keyboard, with Shift+F10
  or the menu key on its tile, and is a menu: the focus goes to its
  first item, the arrows, Home and End move through the items that
  can be done, Escape and Tab close it, and the focus goes back to
  the tile. It opened under a right click alone, as a box of buttons
  that nothing called a menu, with the focus left on the grid behind.
- The ROM export wizard's error page goes back to the tool the wizard
  was opened from, as the wizard's own Back link does; it went to the
  tools hub whatever had opened it. The shared view's Cancel is one
  link, where it was a button inside a link.
- Each step of a tour shows its own picture. The tour chose one by how
  far through it was, from a list that was the Character ROM
  Editor's, so the Binary ROM Editor's Selecting Data showed the
  picture for transforms, Pattern Search the one for overlays and
  Checksum Verification a download tray. A step names its picture
  now, and the binary tour has a magnifier, a shield, a clock and a
  character grid where they belong.
- The Character ROM Editor's library offers its tour from the header
  to someone who has not taken it yet, as the Binary ROM Editor's
  does; the button appeared only once the tour had been finished or
  dismissed.
- A dropdown can be worked from the keyboard. The arrows, Home and End
  move over the options that can be chosen, Enter chooses, and Escape
  closes the list and no more: in a dialog it closed the dialog too,
  and Enter in the search box confirmed it. Choosing an option took
  the option away with the focus on it, and the focus fell to the
  page; it goes back to the dropdown's button. The list holds its
  options and nothing else (the search box stood inside it), and a
  list of eight or fewer opens with the focus on the list and not in
  a search box. The multi-select dropdown follows the same rule for
  its search box and for Escape.
- The "More actions" menu is worked from the keyboard, as its header
  said it was. The focus goes to its first item when it opens, the
  arrows, Home and End move over the items that can be done, and
  Escape closes it and leaves a dialog around it open. The focus goes
  back to the button, and has gone back before an item acts. A row
  that brings its own control keeps that control's keys.
- A toolbar toggle says whether it is on: the Character ROM Editor's
  Overlay button is a pressed or unpressed button, and a checkbox
  item with a mark once the toolbar has put it in the menu. Only its
  color said so. Save, Notes and Snapshots are highlighted while
  there is something behind them, which is not a state, and say
  nothing.
- The GAL Assembler's Examples button opens a menu and says so: the
  focus goes to the first example, the arrows, Home and End move
  through them, Escape closes it, and the focus goes back to the
  button. It was a box of buttons with no state on its button and no
  key but Tab, closed by a sheet laid over the whole page; a press
  outside closes it now as it does every other menu.
- The Logic Simulator's rail menus (Alignment, Distribution, Layer
  Order, Transform, Download) are menus of items. The focus goes to
  the first entry that can be done, the arrows pass over one that
  cannot, and Escape and a choice give the focus back to the button.
- One rule moves the focus in every menu the site draws: these two,
  the More Actions menu and a character's context menu. A menu that
  stands in a row of the More Actions menu keeps its own keys, and
  the outer menu's arrows pass over its items.
- A wizard's steps are a list named "Progress". Each step is named
  ("Step 2: Configure, done"), which a checkmark alone was not, the
  step the wizard is on is marked, and where a phone has no room for
  the labels a line says "Step 2 of 4". The import wizards drew the
  same row from a second copy, which is gone; their steps are no
  longer a row of buttons that could never be pressed.
- A wizard's pull-up drawer keeps what is in it out of the keyboard's
  and a screen reader's reach while it is collapsed below the screen.
  When it opens the focus goes into it, and Escape collapses it from
  anything inside it with the focus back on its handle.
- A hub page under a root page (Computers, Documentation) titles
  itself in amber; every hub was pink, a root page's color. The
  Substitution Finder's title is cyan, as a tool's own page is.
- The Assembly IDE's projects and files are buttons. They were rows
  that answered a click and nothing else, so a project could not be
  opened nor a file loaded without a mouse; a project's button says
  whether it is open. A saved program's delete button stands beside
  its load button and not inside it, where a screen reader was never
  told of it.
- The IDE's machine picker is a list of options in their families.
  The arrows move through the machines from the search box, Enter
  chooses the one the keyboard is on (it chose only when a search had
  left exactly one), Escape closes the list, and the focus goes back
  to the picker's button.
- The Altair's and IMSAI's front-panel switches are thrown from the
  keyboard. Each said it was a switch and whether it was up, and was
  a box the keyboard could not come to; they are named as the panel
  letters them, A15 to A0.
- A trainer's keypad key answers Enter and Space, held for as long as
  the key is down as a pointer holds it. It was a button the keyboard
  came to and could not press.
- A register's value in the debugger is a button, so a register can
  be changed without a mouse.
- The IDE's dialogs, its Tools and View menus, the memory panel's
  context menu and the Create Blank Disk dialog are solid. A restyle
  had given them the panels' half see-through background, and what
  was under a menu showed through its entries.
- The IDE's memory map colors its ROM block: the block's class named
  two opacities, which is no class, and drew nothing. The map also
  says what it shows without its colors: it names each region and
  its range to a screen reader, and a legend under it says in words
  what each color stands for. A check holds the site to classes that
  exist: no color with two opacities, and none the theme lacks.
- The IDE's TRS-80, Apple I and Commodore 64 screens are named for a
  screen reader, which was given a nameless picture. With "Screen
  Reader Text" switched on in Settings, what is on the screen is read
  to it as well, about once a second: the same text an agent is given
  of a screen. It is off unless asked for. An agent sets it with
  `ide_set_settings`.
- A tape conversion button says "Converting..." while it works, and
  converts once. It marked the work as in hand and took the mark back
  with no pause between, so the page never showed it; then it
  converted a second time, a moment later, for the file to download.
  A conversion's size is written in its row of the encodings table,
  where it was a tooltip. A tape opened while a conversion waits is
  not converted in the first one's place.
- A disk conversion that fails says so under the conversion buttons,
  and stops saying so when the next one is tried. It was written over
  the page, where a file that cannot be read is reported, and stood
  there through every conversion that worked afterwards. The buttons
  say what they do ("Download JV3 (.jv3)"), and the list of formats
  says what a `.dsk` file is.
- The IDE's View menu opens the sheet of keyboard shortcuts. It opened
  on "?" and from nowhere else: a key nobody is told of, and one a
  touch screen does not have.
- A machine that is switched off reads "Stopped" in the IDE's status
  bar, where it read "Ready", and the emulator panel says under the
  black screen that the machine is off and what starts it.
- An address the site has no page at shows a page of the site: its
  header and footer, what happened, links to home, the three hubs
  and the files, and a report of the broken link with the address
  filled in. It showed the framework's own "404", with no navigation
  and no link.
- A page that fails keeps the site's header over its error, so the
  rest of the site is still a click away.
- The navigation marks the page that is open, in the header's menus,
  the phone menu and the footer: for a screen reader, and in color.
  Every link looked and read the same on the page it led to.
- On a phone the hub pages have links: each section of the menu opens
  with "All Tools", "All Systems" or "All Resources", where the
  section's button only opened the section. The footer's column
  headings lead to the hubs they name.
- Fourteen pages are no longer written out empty. A page that reads the
  address is exported as what it shows while it loads, and these
  showed nothing: a skip link over an empty document until the script
  ran. They show the site's header and say they are loading.
- The Component Catalog keeps its filters in its address. Back from a
  part's page brings the list as it was left, where it brought the
  whole catalogue again, and a filtered list has a link. Where
  nothing matches, Clear Filters shows everything.
- A content page prints as a page of content: without the site's
  header and footer, and in the light theme's colors whatever theme
  is chosen. A catalogue or datasheet page printed from the dark
  theme came out with the fixed header across it and near-white text
  on white. Printing chooses no theme and saves nothing.
- A phone has its menu button before the page's script runs. The
  header chose between the navigation and the button in script, so
  the page as built had the desktop navigation alone, which a
  phone's stylesheet hides. Both are in the page, and the stylesheet
  shows one.
- The switches on the Binary ROM Editor's export page and in its
  search dialog have names. Ten of them stood beside a word that was
  tied to nothing, so a screen reader heard "switch, on" and no more.
  The word is the switch's label, and a press on it turns the switch.
- The Binary ROM Editor says which of a set of choices is chosen,
  where it only colored it: the display mode in the header, the input
  format in Go to Offset, the kind of search, what a checksum is of,
  a bookmark's color, and the new-document wizard's source, preset
  size and fill. The display modes are named in full (a phone shows
  one letter of each), and each bookmark color has its name.
- The Character ROM Editor's edit view says which choice is chosen in
  its dialogs: Paste Hex's bit direction, padding and byte order,
  Scale's factor and algorithm, Text Preview's scale, the selected
  character of the ASCII map, the characters picked in Import
  Characters, the set picked among the similar ones, and the overlay's
  mode. Selection mode is one button with one name that says whether
  it is on. The nine anchor positions are named and say which one
  holds, in Resize, Scale and Import Characters alike.
- Paste Hex shows Big as the byte order of a set that names none. That
  is what such a set is read with, and neither button was shown as
  chosen.
- The ROM export wizard says which choice is chosen in every options
  panel (addressing direction, bank ordering, section order, odd-size
  handling, output language, how several ROMs go out, the reference
  sheet's format and layout) and which sets are ticked in Add ROMs.
  The reference sheet's background swatches are named.
- The Character ROM Editor's other pages say which choice is chosen:
  the new-set wizard's source and anchor, the sets ticked for Export
  All, the font import's range preset and the PSF import's anchor.
- The IDE says what is on: the toolbar's Assembly, BASIC, Emulator and
  Debug buttons, the phosphor color in Settings, the stack's bytes or
  words, the open instruction in the explorer, the memory panel's diff
  and inspector, and Track PC, which is one button with one name. The
  Tools and View buttons say whether their menu is open.
- Elsewhere: the chord picker says which root its chords are built on,
  a filter's "All" option says whether it is what is chosen, the bar
  under a tool on a phone says which sheet is open, and the footer's
  owner-mode toggle says whether it is on.
- The Logic Simulator says what is chosen: the mode (Edit, Run, Debug),
  the export format, the clock speed and step size, the zoom level
  and whether its list is open, the device category, how warnings are
  grouped and filtered and which one is picked, and a text's
  alignment, bold, italic, underline and strikethrough, which are
  named as well.
- On a phone the Binary ROM Editor's sheet with the file's details and
  the bookmarks is called "File Info & Bookmarks". It was "File Info",
  and the bookmarks were not looked for there.
- **Four shortcuts change in the Character ROM Editor**, so that a
  chord means one thing in every editor of the site. Ctrl+Shift+S is
  Save As (it opened Snapshots), Ctrl+Alt+S is Snapshots (it was Save
  As), Ctrl+Shift+E is Export (it was Share; the bare E still exports),
  and Ctrl+Alt+E is Share. The Binary ROM Editor, the IDE and the Logic
  Simulator already used Ctrl+Shift+S and Ctrl+Shift+E for their save
  to a file and their export. The shortcut sheet and the toolbar show
  the new keys.
- **Export in the Binary ROM Editor opens the page of formats**, as
  Export in its library does, and so does Ctrl+Shift+E. It downloaded
  the bytes at once, with the formats under a second button, Export
  As. The bytes as they are come from Download, which works for a file
  the library does not hold too.
- With reduced motion asked for, the Binary ROM Editor's search results
  and the IDE's disassembly bring their current row into view at once
  where they glided to it, and a tour's card appears without its fade.
  The stylesheet's rules for reduced motion could reach none of the
  three.
- The Binary ROM Editor's empty pages are put right. The library's said
  to use the buttons "above" where they are below it, and both drew a
  chip that was a U. The editor with nothing open takes a dropped file
  and leads to a new document and back to the library. A finished
  import offers Open in Editor, for the document it made.
- One list of the files a ROM is picked from. The library took 46 kinds
  of file, the editor's Open File 8 and the compare view 10, so a file
  the library opened was greyed out in the editor's own picker.
- The import preview writes addresses in capitals (0x00C0), as the rest
  of the tool does.
- A character ROM region the Binary ROM Editor detects is shown in the
  grid from a button, Show in Grid, that says which region the grid is
  showing. It took a click on the region's card, which the keyboard
  does not reach.
- Where a binary document came from reads the same everywhere:
  Uploaded, Created, Character ROM, Shared Link. A card said "Char ROM"
  and "Shared", and File Info showed the stored value, "character-editor".
- Chiptune Studio's pattern editor can be closed. Opening a clip gave
  the pattern half the editor, and nothing gave it back: there is a
  Close button at the start of the pattern's toolbar, and the agent's
  view tool closes it too. The clip stays in the song.
- Chiptune Studio's arrangement can be worked from the keyboard. A
  track's name is a button that selects the track and says which one is
  selected. A track's menu starts with Add Clip, which puts a new clip
  after the track's last. On a focused clip the arrows move it by the
  snap, as one step of the history, and Delete takes it away, leaving
  the focus on the clip beside it. The ruler is a slider over the bars:
  the arrows move the play position a bar, Home and End go to the first
  and last. The help lists the keys.
- Chiptune Studio's piano keys, drum grid and macro tables take the
  keyboard. The piano keys are one stop for Tab where they were sixty:
  the arrows move between them and Enter or Space plays the one in
  focus. The drum grid's cells are one stop where each was its own, and
  the arrows move across the steps and between the drums. A macro's
  table could only be painted: it is a slider that reads the step it is
  on, Left and Right pick the step, Up and Down change it, Right on the
  last step adds one and Delete takes the last one off. A held key is
  one step of the history.
- The GAL Assembler keeps the last build on screen while the source has
  errors. A typo used to turn every output tab into the list of errors,
  300 ms after the key, and the Internals view lost its zoom. The tabs
  go on showing the build the source last made, under a strip that says
  so and lists the errors. Another document's errors are shown alone,
  as before.
- Each error's line is a button that shows the line in the editor, with
  the cursor on the error.
- The agent's view tool says when the tabs show the last build, and
  zooms it. The tools that hand out the design still answer with the
  errors.
- The GAL Assembler's compile status is beside the word Output. It was
  the last thing in the tab strip, which scrolls: cut off at 1280 and
  past the edge on a phone. A change of outcome is announced, as a
  sentence, and a recompile that ends as it began is not. It counts
  "1 error" where it said "1 error(s)".
- Opening a .pld from this computer asks before it replaces a design of
  the user's own, as an example does. It replaced it with no question.
- On a touch screen the GAL Assembler's editor no longer takes the
  focus as the page opens, which raised the keyboard over the source
  before anything was touched.
- Controls are named by the words drawn beside them. The Substitution
  Finder's search box and its switch, and the catalogue's "Unconfirmed
  only" switch, each had a hidden name that said something else, so the
  words on screen did not find them. Chiptune Studio's tempo box is
  "BPM, tempo in beats per minute". A tool's tips are a dialog named by
  the title it shows. Each ROM slot's file input in the IDE is named
  for its ROM where it was "Choose file". The Logic Simulator's filter
  cross, and a test script's level cells and remove buttons, have names.
- The KiCad Viewer's search says when nothing matches, where the list
  closed without a word. A project whose files did not arrive offers
  Try Again beside the way back. Copying the inspector's tables is
  announced. Printing with nothing selected prints what to select, not
  a blank page.
- The Substitution Finder and the Datasheets page say they are loading
  as a status, which a screen reader reads.
- The character editor's Export All page has one first-level heading
  where it had two that said the same.
- On a phone the Character ROM Editor's header says which character is
  open, of how many, with buttons to the one before and the one after.
  It had the set's name alone, and the way to a neighbor was the grid
  in a sheet. An editor gives the small header a slot made for it; the
  Binary ROM Editor's phone header is as it was.
- In the Logic Simulator, Escape cancels a tool or clears the selection
  wherever the focus is. It was the canvas's own key, and did nothing
  after a click on a toolbar, a panel or the items list. A text box, a
  dialog and an open list keep their own Escape.
- The items list's rows take Enter and Space: a device, a decoration
  and a connection each select or highlight from the keyboard and say
  when they are the one chosen. The canvas is named.
- With nothing selected the properties panel says what to select,
  where it said "No selection".
- The assistant asks before it deletes a downloaded model, naming what
  it costs to get back, and before a new conversation takes the place
  of this one. Each was one click. It says so once it is done.
- While a reply is on its way the conversation is marked busy, so its
  tokens are not each read out, and the assistant's button says it is
  working. The conversation follows what arrives only while the reader
  is at its end: scrolled up to read, they are left there.
- The catalogue says once that no entry has been checked by hand yet,
  where every one of its 423 cards wore an "Unconfirmed" badge. The
  badges come back by themselves once an entry is confirmed, which is
  when they begin to tell cards apart. The switch and the count are as
  they were.
- The KiCad Viewer's views take the keyboard: the arrows pan by a tenth
  of the view, and + and - zoom as the buttons do. Home fitted the view
  and nothing else moved it. In a net's table each row's reference is a
  button that shows its pin, which was a click on the row. A sheet that
  holds the selected net says so in words with its name.
- Every link that opens a new tab says so to a screen reader. One link
  on the site did; twenty others opened a tab in silence, among them
  the footer's and the menu's GitHub and Patreon links, the bug report
  links and the IDE's converter links. They are one component now, and
  a test keeps a bare new-tab link from coming back.
- The TRS-80 Model I page lists its seven sections at the top, each a
  link to its section.
- Chiptune Studio's Snap options are named for what they are. At four
  rows to the beat a sixteenth was offered as "1/1", an eighth as "1/2"
  and two beats as "1/8". They read 1/16, 1/8, Beat, 1/2 and Bar, and
  the beat and the bar are the song's own: in 3/4 the beat was not
  called one, and sixteen rows were called a bar of twelve.
- An editor's history slider says which step of how many it is on and
  what the step was, where a screen reader heard a bare number.
- The "ROM Chip" label of the metadata forms names the chip's box. The
  three picker buttons drawn as three dots are named for what they
  pick, and say whether their lists are open.
- A tool's Open dialog starts in the tool's folder each time it is
  opened, with nothing chosen. It started at the root on a cold load,
  opened again wherever it had been left, and still held the file
  picked the time before.
- The Logic Simulator's queue marks the items a step added, by what
  they are. A clock's next item was never marked and an item that had
  only counted down was. The warnings panel's Errors and Warnings chips
  have their tint back, and are named for what they filter.
- The seven-segment display draws its middle segment as a bar. Its
  outline crossed itself, so every digit with a middle bar showed two
  wedges meeting in a point. Its body is tall enough to hold the
  decimal point's pin, which hung below it. No pin moves.
- The 74LS323 is drawn on a body that holds all its pins: CLK and Q4
  hung below it. A DIP pin table that puts a pin off its body is
  refused, and a test holds every 74xx device to it.
- A pin's stub shows the wire's value on a pin that inverts. On the
  Lamp, LED, Value Display, Sheet Output, Sheet Input, Value Toggle and
  a sub-sheet's inputs it showed the opposite of the wire it joins. A
  Bus Maker's and a Bus Splitter's bus pin draws the options it is
  given and the bus's color; it was always drawn plain and as High-Z.
- A sub-sheet's pins are where their dots are drawn, at the ends of
  their stubs. They were on the edges of its body: a wire ended inside
  the stub, and the place to hover for a pin was off its dot. A wire
  saved before ends where it did until its device is next moved.
- The ROM export's Layout Mode menu is the list its button says it
  opens: named, with its modes in their two groups. The arrows, Home
  and End move over the modes that can be chosen, Enter chooses,
  Escape closes, and the focus goes back to the button. What each mode
  does, said only to a mouse that hovered, is its description.

### Phase 18 - Support, onboarding and contributor tooling

- A page that failed, and the dialog for a damaged database, offer Copy
  Details: the build, the page without its query, the browser, how the
  storage stands and the failure, as text to paste into a report. In
  production a failed page shows no stack, and nothing said which
  build it was.
- The footer opens About This Browser: the build, how the site's
  storage stands, what the browser can do and what a missing thing
  costs. A browser without WebGPU is told why it is offered no
  assistant. An agent reads the same with `site_get_diagnostics`.
- The site asks the browser to keep its storage once a save has
  landed, and no longer on every page load, where Firefox answered
  with a permission prompt before anything was saved. The storage
  meter in Files says when the browser may clear the storage, offers
  Protect from Eviction, and says what the browser answered.

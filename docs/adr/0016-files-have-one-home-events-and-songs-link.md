# Files have one Home; Events and Songs link to them; Event and Song folders are derived

ECH-152 lets one file belong to several Events and Songs without being duplicated, while keeping the Drive as simple as a regular file system. A file has exactly one **Home**: Drive root, a Folder, an Event or a Song (`file.folder_id`, `file.home_event_id`, `file.home_song_id`, at most one non-null — enforced by the `file_single_home` CHECK). Events and Songs additionally work like tags: `event_file` and `song_file` link a file to any number of them. A file homed on an Event or Song is always linked to it too, so "the files of an Event" is just its `event_file` rows.

Everywhere else than its Home, a file shows as a **Shortcut**. Removing a Shortcut only deletes the link. Removing a file from its Home deletes it (row and S3 objects), and the confirmation lists the links that will be lost. Deleting an Event or Song moves the files homed there to Drive root (`ON DELETE SET NULL`), unless the user ticks "Also delete the files stored here".

The Drive's **Events** and **Songs** root folders, and the per-Event / per-Song folders inside them, are computed from `event_file` / `song_file` at read time, never stored as `folder` rows. Uploading into one sets the Home there; "Link to an event / a song" adds a Shortcut. There is no Copy/Paste.

This supersedes ADR-0009 (a single `event_id` FK with `set null`) and ADR-0012's orphan rule: nothing is deleted implicitly when a link goes away.

Migration: a file in a Folder stays there and its Event becomes a link. Any other file is homed on its Event, else on the Song it was first linked to, else at root.

## Considered Options

- **Every place is an equal Occurrence; a file is deleted when its last one goes** (the first ECH-152 design, with Copy/Paste). Rejected: users couldn't tell whether "Delete" would destroy the file or only remove it from here, and had no single place where a file "really" is.
- **Drop the Events/Songs folders and show links only on Event/Song pages.** Rejected: users uploading into the Drive look for a folder to put the file in, and Event/Song folders are where they expect it.
- **Real `folder` rows per Event/Song**, kept in sync on Event/Song rename and delete. Rejected: two sources of truth for "which files are on this Event" that can drift.
- **Delete the files homed on an Event/Song when it is deleted.** Rejected as the default: deleting an Event shouldn't silently destroy recordings; it stays available as an opt-in checkbox.

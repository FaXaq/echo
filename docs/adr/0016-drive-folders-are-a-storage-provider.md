# The Drive is a storage provider; Songs and Events own a real Folder

The Drive stores Files and Folders and knows nothing about any other domain element. A domain element that needs files owns a Folder and stores its id: `song.folder_id` and `calendar_event.folder_id` are `NOT NULL UNIQUE`, `ON DELETE RESTRICT`. Giving storage to another domain later means one more `folder_id` column there and no change in the Drive. `song` and `calendar` depend on `drive`; `drive` never imports, joins or references them.

A File can be in several Folders (`folder_file`). `file.folder_id` and `file.event_id` are gone. The files of a Song or an Event are the files directly in its Folder, so "which files are on this Event" has a single source of truth that the Drive and the Event page both read.

`song_file` keeps only demo/final tags. Two composite foreign keys, to `folder_file(folder_id, file_id)` and to `song(id, folder_id)`, both `ON DELETE CASCADE`, clear a tag when the file leaves the Song's Folder, without the Drive knowing tags exist. Only files directly in that Folder can be tagged.

This supersedes ADR-0009, and ADR-0012's rule that a file is deleted once nothing references it. A file is now only deleted by an action whose confirmation says so:

1. A File in no Folder shows at Drive root. That is a normal state, never a sign of an orphan.
2. Removing a File from a Folder never destroys it.
3. Deleting a File destroys it everywhere, after a confirmation that lists every Folder it is in.
4. Deleting a Folder deletes the files that are in no Folder outside the deleted subtree, after a confirmation that names the subfolders and files that go and the files that stay.
5. A managed Folder (`folder.managed`) can't be renamed, moved or deleted through the Drive. Users can add files and subfolders to it.
6. Deleting a Song or Event deletes its Folder under rule 4, after the same confirmation.
7. Folder names are stored. Changing a Song's title, or an Event's title or start date, renames its Folder in the same transaction.
8. A name already taken gets a suffix, `Untitled (2)`, so creating a Song never fails because of its Folder.

A Song or Event and its Folder are created, renamed and deleted in one transaction, opened in the owner's infrastructure command, which calls the helpers of `drive/infrastructure/managed-folder.ts` with `trx`. Those helpers lock the organization's row while they pick a name, because folder names are only kept unique by app code. Rows are deleted before S3 objects: a failed object deletion is logged and leaves an unused object, never a row that points to a missing file.

## Considered Options

- **Compute the Events and Songs folders at read time** from link tables (PR #79). Rejected: every Drive query, from listing to search, paths, sizes and zips, needed a special case per domain, and so would each new one. That version turned down real folder rows because a folder's content and an Event's links could drift; they can't here, since the Folder is the only link.
- **Give each file one Home and show it elsewhere as a shortcut** (PR #79's last version). Rejected: removing a file from its Home destroyed it while removing a shortcut didn't, so the same action had two outcomes depending on where the user stood.
- **Delete a file when its last Folder link goes** (the original ECH-152 text). Rejected: users couldn't tell whether "Delete" would destroy the file. "Remove from…" and "Delete" are now two separate menu items, and the app never picks one for the user.
- **Keep the Folder of a deleted Song or Event as an ordinary one**, unless the user ticks "Also delete the files". Rejected: the Drive would stop reflecting the project's structure, filling up with folders of Songs and Events that are gone.

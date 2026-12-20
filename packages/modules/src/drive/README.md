# Drive: file handling

Files live in S3 under `org/<organizationId>/<fileId>/<filename>` (`s3Key`). The database row holds the metadata, and the bytes never pass through the API: the browser uploads to and downloads from S3 with signed URLs.

Image formats fall into three groups:

| Group | Formats | How it's previewed |
|---|---|---|
| Web | PNG, JPEG, WebP, GIF, AVIF, BMP, SVG | The browser renders the original |
| HEIC | HEIC, HEIF | Safari renders the original; other browsers convert it to JPEG with `heic-to` when viewed |
| Camera RAW | DNG, CR2, CR3, NEF, ARW, RAF, ORF, RW2 | The camera's embedded JPEG is extracted at upload and stored at `<s3Key>.preview.jpg` |

Accepted mime types and the RAW helpers (`isRawImage`, `previewKeyFor`, `fileObjectKeys`, `mimeTypeForFile`) live in [`domain/index.ts`](./domain/index.ts).

## Folders

The Drive is a storage provider (ADR-0016): it knows about files and folders, and nothing about who uses them.

- `folder_file` puts a file in any number of folders. A file with no row there shows at Drive root. That is a normal state: never use it to find orphans.
- "Remove from folder" deletes one `folder_file` row. "Delete" destroys the file everywhere.
- Deleting a folder deletes the files that are in no folder outside its subtree. `previewFolderDeletion` lists the subfolders and files that go and the files that stay, for the confirmation.

### Give a domain element a folder

1. Give it a root folder: add its name to `onOrganizationCreated` in `apps/api/src/adapters/auth/auth.ts` and `apps/cli/src/adapters/auth.ts`, which create the roots with every new organization, and create the root for existing organizations in the migration.
2. Add `folder_id NOT NULL UNIQUE` to its table, with a foreign key to `folder` `ON DELETE RESTRICT`. `RESTRICT` also blocks deleting a parent folder; the Drive turns that error into a conflict.
3. In the element's own insert, update and delete commands, call `createManagedFolder`, `renameManagedFolder` and `deleteManagedFolder` from [`infrastructure/managed-folder.ts`](./infrastructure/managed-folder.ts) with the same `trx`.
4. After the transaction commits, pass the files returned by `deleteManagedFolder` to `deleteFileObjects`.
5. In the web app, render `SuspendedFolderAttachments` with the folder id and a "Remove from …" label.

Nothing in this module changes.

## Upload

```mermaid
flowchart TD
    A[User picks a file] --> B["mimeTypeForFile(file)<br/>browser type, or extension lookup for RAW"]
    B --> C{"isRawImage(mime)?"}
    C -- "no: web format or HEIC" --> E
    C -- yes --> D["extractRawPreview(file)<br/>findEmbeddedJpegs → pickRawPreview<br/>(largest ≤ 3 MB, else smallest)"]
    D --> E["tRPC drive.createUpload<br/>mimeType, sizeBytes, previewSizeBytes?"]

    subgraph API ["API: createUpload"]
        E --> F{"kindForMimeType(mime)"}
        F -- null --> X[ConflictError: Unsupported file type]
        F -- image --> G["Permission + file size + storage quota<br/>(original's size only)"]
        G --> H["Insert pending file row<br/>s3Key = org/&lt;org&gt;/&lt;id&gt;/&lt;filename&gt;"]
        H --> I["Signed upload URL for s3Key"]
        I --> J{"RAW and previewSizeBytes?"}
        J -- "yes, up to 3 MB" --> K["Signed upload URL for<br/>s3Key.preview.jpg (image/jpeg)"]
        J -- no --> L
        K --> L["Return fileId, uploadUrl, previewUploadUrl"]
    end

    L --> M["Browser uploads original to S3"]
    M --> N{"previewUploadUrl?"}
    N -- yes --> O["Browser uploads preview JPEG to S3<br/>(failure ignored)"]
    N -- no --> P
    O --> P["tRPC drive.confirmUpload<br/>check original exists → status = uploaded"]
```

- Files over `MULTIPART_PART_SIZE_BYTES` (64 MiB) use S3 multipart upload, because one signed PUT is capped at 5 GiB. `createUpload` returns an `uploadId` and one signed URL per part. The browser uploads the parts and reads each part's `ETag` (the bucket CORS must expose `ETag`), and `confirmUpload` completes the multipart upload before checking the object.
- Browsers often report an empty or vendor-specific type for RAW files, so `mimeTypeForFile` falls back to the file extension.
- RAW extraction runs in the browser (`apps/web/src/lib/file.ts`) because the file is already in memory there. The preview upload is best effort: if it fails, the RAW file still uploads and its tile shows the failed-load icon.
- Previews are capped at 3 MB and don't count toward quota or stored usage, which comes from the original's size in S3. Over the cap, the RAW file uploads without a preview.

### Thumbnails

Every image and video can also have a JPEG thumbnail at `<s3Key>.thumbnail.jpg`, with its shortest side at 480px. The grid only ever loads this file.

- `createThumbnail` (`apps/web/src/lib/file.ts`) generates it in the browser before `createUpload`: a resized image, a GIF's first frame, or a video frame at 1s. RAW files use the extracted preview, and HEIC goes through `heic-to`.
- If generation fails or takes over 15s, the upload continues without one. Thumbnails are capped at 1 MB and don't count toward quota or stored usage.
- `confirmUpload` checks S3 for the thumbnail and records the result in `file.has_thumbnail`. Any error from that check counts as no thumbnail.

For files without one, run `drive backfill-thumbnails` in the CLI. It uses sharp for images and ffmpeg for videos and HEIC, logs anything it skips, and is safe to re-run.

### Interrupted uploads

When an upload fails or is cancelled in the app, the browser calls `cancelUpload`, which aborts the multipart upload, deletes every key from `fileObjectKeys`, and deletes the pending row. If the tab closes or the browser crashes first, nothing runs, and two things are left behind:

| Leftover | Cleaned by | When |
|---|---|---|
| Pending row (counts against the storage quota), preview and thumbnail JPEGs | `drive cleanup-pending-uploads [--older-than-hours <n>]` in the CLI | Rows still pending after 24h by default, each time it runs |
| Parts of an unfinished multipart upload (hidden from listings, but billed) | S3 lifecycle rule `abort-incomplete-multipart-uploads`: `AbortIncompleteMultipartUpload` after 2 days, whole bucket | Automatically |

The CLI can't abort multipart uploads because the `uploadId` isn't stored, so the bucket must keep that lifecycle rule. It also caps any upload at 2 days from its start. Check it with `aws s3api get-bucket-lifecycle-configuration --bucket <bucket> --endpoint-url <endpoint>`. When editing the bucket's rules, keep this one: `put-bucket-lifecycle-configuration` replaces all rules.

## Display (gallery grid and carousel)

The grid renders `thumbnailUrl` as a lazy `<img>` for images and videos. With no thumbnail, or if it fails to load, the tile shows "No thumbnail" and still opens the carousel. Tile spans come from `file.width` and `file.height`, which the browser records at upload (from `createThumbnail` for images); without them a tile takes one cell. For older files, run `drive backfill-thumbnails` and then `drive backfill-dimensions`; the second records the thumbnail's size, which keeps the original's proportions. The diagram below is the carousel's path.

```mermaid
flowchart TD
    A["listFolderFiles / getFilesDownloadUrls"] --> B["downloadUrl = signed URL for s3Key"]
    A --> C["createPreviewUrl:<br/>RAW → signed URL for s3Key.preview.jpg<br/>otherwise null"]
    B & C --> D["PreviewImage src = previewUrl ?? downloadUrl"]

    D --> E{"img loads?"}
    E -- yes --> OK[Image shown]
    E -- "no (onError)" --> F{"filename ends in .heic/.heif<br/>and not converted yet?"}
    F -- no --> FAIL["Failed tile: warning icon<br/>(e.g. RAW with no extracted preview)"]
    F -- yes --> G["converting = true → Skeleton"]
    G --> H["fetch original + lazy import heic-to"]
    H --> I["heicTo → JPEG blob → object URL"]
    I --> J{"success?"}
    J -- yes --> OK2["Converted JPEG shown<br/>(blob URL freed on unmount)"]
    J -- no --> FAIL
```

- `PreviewImage` is in `apps/web/src/components/ui/preview-image.tsx`.
- Download buttons always use `downloadUrl`, so users get the original file, never the preview.
- HEIC conversion is triggered by the filename (`/\.hei[cf]$/i`), not the mime type.

## Delete

Deleting a user keeps everything they added to shared organizations: the author columns become null and the UI shows "Deleted user". Their personal organization and its files are deleted (`purgeAbandonedPersonalOrganizations`).

```mermaid
flowchart LR
    A["deleteFile / deleteFolder / deleteOrganizationFiles<br/>or an owner deleting its folder's files"] --> R["delete rows, commit"]
    R --> B["fileObjectKeys(file)"]
    B --> C["delete s3Key<br/>+ s3Key.preview.jpg for RAW<br/>+ s3Key.thumbnail.jpg for images and videos"]
```

Rows go first, so a failed object deletion leaves an unused object instead of a row that points to a missing file. `deleteFileObjects` returns the failures and the routers log them.

The locations of previews and thumbnails are computed from `s3Key` and the mime type. `file.has_thumbnail` only records whether a thumbnail exists, so the grid doesn't request missing objects. Any code that deletes S3 objects must go through `fileObjectKeys` so these files aren't left behind.

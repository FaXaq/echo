import type { FileKind } from "@echo/modules/drive/domain";

export type SearchDateRange = { from: Date; to: Date };

export type SearchResult =
  | { type: "event"; id: string; title: string; startDate: Date; endDate: Date; allDay: boolean }
  | { type: "song"; id: string; title: string; artist: string | null }
  | { type: "playlist"; id: string; title: string }
  | {
      type: "folder";
      id: string;
      name: string;
      managed: boolean;
      parentFolderId: string | null;
      path: string[];
      rootManaged: boolean;
    }
  | {
      type: "file";
      id: string;
      filename: string;
      kind: FileKind;
      folderId: string | null;
      path: string[];
      rootManaged: boolean;
    };

export type SearchResultType = SearchResult["type"];

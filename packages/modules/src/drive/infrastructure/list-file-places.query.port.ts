import type { KyselyDB } from "@echo/db";
import type { OrganizationScope } from "@echo/modules/shared/domain";
import type { PlaceLabel } from "../domain/index.js";

export type ListFilePlacesQueryInput = { fileIds: string[] };

export type FilePlaces = { home: PlaceLabel; links: PlaceLabel[] };

export type ListFilePlacesQueryPort = (
  db: KyselyDB,
  scope: OrganizationScope,
  input: ListFilePlacesQueryInput,
) => Promise<Record<string, FilePlaces>>;

export type ListFilePlacesQueryPortFactory = () => ListFilePlacesQueryPort;

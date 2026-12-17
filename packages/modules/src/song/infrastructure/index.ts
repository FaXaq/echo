export type { InsertSongInput, InsertSongCommandPort } from "./insert-song.command.port.js";
export { insertSongCommandFactory } from "./insert-song.command.kysely.js";

export type { UpdateSongInput, UpdateSongCommandPort } from "./update-song.command.port.js";
export { updateSongCommandFactory } from "./update-song.command.kysely.js";

export type {
  UpdateSongLyricsInput,
  UpdateSongLyricsCommandPort,
} from "./update-song-lyrics.command.port.js";
export { updateSongLyricsCommandFactory } from "./update-song-lyrics.command.kysely.js";

export type { DeleteSongInput, DeleteSongCommandPort } from "./delete-song.command.port.js";
export { deleteSongCommandFactory } from "./delete-song.command.kysely.js";

export type { GetSongByIdQueryInput, GetSongByIdQueryPort } from "./get-song-by-id.query.port.js";
export { getSongByIdQueryFactory } from "./get-song-by-id.query.kysely.js";

export type { ListSongsQueryPort } from "./list-songs.query.port.js";
export { listSongsQueryFactory } from "./list-songs.query.kysely.js";

export type { SearchSongsQueryInput, SearchSongsQueryPort } from "./search-songs.query.port.js";
export { searchSongsQueryFactory } from "./search-songs.query.kysely.js";

export type {
  ListRecentSongsQueryInput,
  ListRecentSongsQueryPort,
} from "./list-recent-songs.query.port.js";
export { listRecentSongsQueryFactory } from "./list-recent-songs.query.kysely.js";

export type {
  ListSongAudioVersionsQueryInput,
  ListSongAudioVersionsQueryPort,
} from "./list-song-audio-versions.query.port.js";
export { listSongAudioVersionsQueryFactory } from "./list-song-audio-versions.query.kysely.js";

export type {
  SetSongFileRoleInput,
  SetSongFileRoleCommandPort,
} from "./set-song-file-role.command.port.js";
export { setSongFileRoleCommandFactory } from "./set-song-file-role.command.kysely.js";

export type {
  ClearSongFileRoleInput,
  ClearSongFileRoleCommandPort,
} from "./clear-song-file-role.command.port.js";
export { clearSongFileRoleCommandFactory } from "./clear-song-file-role.command.kysely.js";

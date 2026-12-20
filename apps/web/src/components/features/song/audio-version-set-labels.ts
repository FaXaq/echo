import { msg } from "@lingui/core/macro";
import type { MessageDescriptor } from "@lingui/core";
import type { SongFileRole } from "@echo/modules/song/domain";

export const AUDIO_VERSION_SET_LABELS: Record<SongFileRole, MessageDescriptor> = {
  demo: msg`Set as latest demo`,
  final: msg`Set as latest final`,
};

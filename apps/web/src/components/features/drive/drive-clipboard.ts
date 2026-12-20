import { create } from "zustand";

type DriveClipboard = {
  organizationId: string | null;
  fileIds: string[];
  copy: (organizationId: string, fileIds: string[]) => void;
};

export const useDriveClipboard = create<DriveClipboard>((set) => ({
  organizationId: null,
  fileIds: [],
  copy: (organizationId, fileIds) => set({ organizationId, fileIds }),
}));

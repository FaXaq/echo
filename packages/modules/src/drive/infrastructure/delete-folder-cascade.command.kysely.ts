import type { DeleteFolderCascadeCommandPortFactory } from "./delete-folder-cascade.command.port.js";
import { deleteFolderTree } from "./delete-folder-tree.js";

export const deleteFolderCascadeCommandFactory: DeleteFolderCascadeCommandPortFactory =
  () => async (db, scope, input) => {
    const deletedFiles = await db
      .transaction()
      .execute((trx) => deleteFolderTree(trx, scope, input));

    return deletedFiles && { deletedFiles };
  };

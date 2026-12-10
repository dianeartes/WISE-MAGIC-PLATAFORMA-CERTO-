// Cliente tipado das ações do servidor (proxy fetch para /api/studio-moldes).
import type { Actions } from "../../../server/apps/studio-moldes/actions";
import { createActionClient } from "../space-client";
import type { Template } from "./types";

export const api = createActionClient<typeof Actions>("/api/studio-moldes");

/** O dono é carimbado pelo servidor a partir da sessão — o cliente manda só o molde. */
export function toServerTemplate(t: Template) {
  const {
    ownerId: _ownerId,
    ownerEmail: _ownerEmail,
    sharedByOwner: _sharedByOwner,
    ...rest
  } = t;
  return rest;
}

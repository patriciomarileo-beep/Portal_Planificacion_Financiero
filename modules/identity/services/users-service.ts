/** Encapsula las operaciones HTTP de
 * administración de usuarios. */

import type {
  UpdateUserInput,
  UsersPayload,
} from "../domain/user-admin";

type UpdateUserResponse = {
  ok?: boolean;
  error?: string;
};

async function readJson<T>(
  response: Response,
): Promise<T> {
  try {
    return await response.json() as T;
  } catch {
    return {} as T;
  }
}

export async function fetchUsers(
  options: { limit: number; offset: number; search: string },
  signal?: AbortSignal,
): Promise<UsersPayload> {
  const params = new URLSearchParams({
    limit: String(options.limit),
    offset: String(options.offset),
    q: options.search,
  });
  const response = await fetch(
    `/api/usuarios?${params.toString()}`,
    {
      cache: "no-store",
      signal,
    },
  );

  const payload =
    await readJson<UsersPayload>(response);

  if (!response.ok) {
    throw new Error(
      payload.error ||
        "No se pudo cargar usuarios.",
    );
  }

  return payload;
}

export async function updateUser(
  input: UpdateUserInput,
  signal?: AbortSignal,
): Promise<void> {
  const response = await fetch("/api/usuarios", {
    method: "PATCH",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify(input),
    signal,
  });

  const payload =
    await readJson<UpdateUserResponse>(response);

  if (!response.ok) {
    throw new Error(
      payload.error ||
        "No se pudo guardar el usuario.",
    );
  }
}

/** Encapsula las operaciones HTTP de
 * administración de usuarios. */

import type {
  UpdateUserInput,
  UsersPayload,
  UserActivationEmailPreview
} from "../domain/user-admin";

type UpdateUserResponse = {
  ok?: boolean;
  error?: string;
  emailPreview?: UserActivationEmailPreview;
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
  page: number,
  search: string,
  signal?: AbortSignal,
): Promise<UsersPayload> {
  const response = await fetch(
    "/api/usuarios",
    {
      cache: "no-store",
      headers: {
        "x-users-page": String(page),
        "x-users-search": encodeURIComponent(search),
      },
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
): Promise<UpdateUserResponse> {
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
  return payload;
}

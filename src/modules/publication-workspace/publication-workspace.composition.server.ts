import "server-only";
import { headers } from "next/headers";

import { getApiConfig } from "@/shared/api/api-config";
import { createAuthenticatedHttpClient } from "@/shared/api/authenticated-http-client.server";
import { HttpClient } from "@/shared/api/http-client.server";

import { PublicationWorkspaceApiRepository } from "./infrastructure/publication-workspace-api.repository.server";

const PREVIEW_ORIGIN = "https://panel-ml-git-fix-busqueda-familia-403-bramirez14s-projects.vercel.app";

export function createPublicationWorkspaceRepository() {
  const config = getApiConfig();
  if (process.env.VERCEL_ENV === "preview" && process.env.PUBLICATION_PREVIEW_BACKEND_URL === PREVIEW_ORIGIN) {
    const previewFetch: typeof fetch = async (input, init) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (url.origin !== PREVIEW_ORIGIN) throw new Error("Origen preview inválido");
      const identity = (await headers()).get("x-vercel-oidc-token");
      if (!identity) throw new Error("Identidad preview no disponible");
      const outgoing = new Headers(init?.headers);
      outgoing.set("x-vercel-trusted-oidc-idp-token", identity);
      return fetch(input, { ...init, headers: outgoing, redirect: "error" });
    };
    return new PublicationWorkspaceApiRepository(createAuthenticatedHttpClient(
      new HttpClient({ ...config, baseUrl: PREVIEW_ORIGIN }, previewFetch),
    ));
  }
  const client = createAuthenticatedHttpClient(new HttpClient(config));
  return new PublicationWorkspaceApiRepository(client);
}

import { redirect } from "next/navigation";
import { createGetCurrentUserQuery } from "@/modules/auth/auth.composition.server";
import { getAccessToken } from "@/modules/auth/infrastructure/session/auth-session.server";
import { MasterPromptWorkspace } from "@/modules/prompts/master-editor.client";

export const metadata = { title: "Prompts | SAEL" };
export const dynamic = "force-dynamic";
export default async function PromptsPage() {
  const accessToken = await getAccessToken();
  if (!accessToken) redirect("/login");
  const user = await createGetCurrentUserQuery().execute(accessToken);
  return <MasterPromptWorkspace key={user.id} userId={user.id} />;
}

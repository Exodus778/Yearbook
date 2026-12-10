import { createHash, timingSafeEqual } from "node:crypto";
import { getDatabase } from "@netlify/database";

export default async (request: Request) => {
  if (request.method !== "POST")
    return Response.json({ error: "Use POST." }, { status: 405 });
  let input: { id?: string; deleteToken?: string };
  try {
    input = await request.json();
  } catch {
    return Response.json({ error: "Expected JSON." }, { status: 400 });
  }
  if (
    !input.id ||
    !/^[0-9a-f-]{36}$/i.test(input.id) ||
    !input.deleteToken ||
    !/^[0-9a-f]{64}$/i.test(input.deleteToken)
  )
    return Response.json(
      { error: "Invalid deletion credentials." },
      { status: 400 },
    );
  const tokenHash = createHash("sha256")
    .update(input.deleteToken)
    .digest("hex");
  try {
    const db = getDatabase();
    const result = await db.sql<{
      id: string;
    }>`DELETE FROM reports WHERE id = ${input.id}::uuid AND delete_token_hash = ${tokenHash} RETURNING id`;
    if (!result.length)
      return Response.json(
        { error: "Report not found, or deletion link is invalid." },
        { status: 404 },
      );
    return Response.json({ deleted: true });
  } catch (error) {
    console.error("Report deletion failed:", error);
    return Response.json(
      { error: "Could not delete report right now." },
      { status: 503 },
    );
  }
};
export const config = { path: "/api/delete-report", method: "POST" };

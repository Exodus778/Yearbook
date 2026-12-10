import { getDatabase } from "@netlify/database";

export default async (request: Request) => {
  const id = new URL(request.url).searchParams.get("id");
  if (!id || !/^[0-9a-f-]{36}$/i.test(id))
    return Response.json({ error: "Invalid report link." }, { status: 400 });
  try {
    const db = getDatabase();
    const rows = await db.sql<{
      stats: unknown;
      story: unknown;
      ai_generated: boolean;
    }>`SELECT stats, story, ai_generated FROM reports WHERE id = ${id}::uuid`;
    if (!rows.length)
      return Response.json(
        { error: "This yearbook was not found or was deleted." },
        { status: 404 },
      );
    return Response.json(rows[0]);
  } catch (error) {
    console.error("Report read failed:", error);
    return Response.json(
      { error: "Yearbook storage is unavailable." },
      { status: 503 },
    );
  }
};
export const config = { path: "/api/get-report", method: "GET" };

import { getDatabase } from "@netlify/database";

export default async () => {
  try {
    const db = getDatabase();
    const highlights = await db.sql<{
      revenue_band: string;
      order_count_band: string;
      personality: string;
      created_at: string;
    }>`SELECT revenue_band, order_count_band, personality, created_at FROM public_highlights ORDER BY created_at DESC LIMIT 30`;
    return Response.json({ highlights });
  } catch (error) {
    console.error("Public wall read failed:", error);
    return Response.json(
      { error: "Highlights are unavailable right now." },
      { status: 503 },
    );
  }
};
export const config = { path: "/api/wall", method: "GET" };

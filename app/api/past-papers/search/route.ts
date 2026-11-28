import { PP_BY_ID, searchPastPapers, topicCounts } from "@/lib/pastpapers";
import type { PPSubject } from "@/lib/pastpaper-topics";

/** GET /api/past-papers/search?subject=physics&q=refraction&topic=light&paper=1&offset=0 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const asked = url.searchParams.get("subject");
  const subject: PPSubject = asked === "chemistry" || asked === "maths" || asked === "cs" ? asked : "physics";
  const q = (url.searchParams.get("q") ?? "").slice(0, 120);
  const topic = url.searchParams.get("topic") ?? undefined;
  const paper = Number(url.searchParams.get("paper")) || undefined;
  const offset = Math.max(0, Number(url.searchParams.get("offset")) || 0);
  const limit = Math.min(30, Math.max(1, Number(url.searchParams.get("limit")) || 10));

  const own = Object.values(PP_BY_ID).filter((x) => x.subject === subject);
  const bank = { questions: own.length, papers: new Set(own.map((x) => `${x.code}${x.series}${x.year}`)).size, from: Math.min(...own.map((x) => x.year)), to: Math.max(...own.map((x) => x.year)) };
  const extra = { allTopics: topicCounts(subject), bank };
  if (!q.trim() && !topic) return Response.json({ total: 0, results: [], topics: [], ...extra });
  return Response.json({ ...searchPastPapers({ subject, query: q, topic, paper, offset, limit }), ...extra });
}

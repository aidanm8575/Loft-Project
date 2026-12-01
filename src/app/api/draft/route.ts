import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { C, HALLS, STYLES, isBan } from "@/lib/data";
import { roomType, type PlanState } from "@/lib/design";

export const runtime = "nodejs";

// Override with ANTHROPIC_MODEL (e.g. claude-haiku-5-5 for a cheaper, faster picker).
const MODEL = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";

const Draft = z.object({
  name: z.string(),
  summary: z.string(),
  palette: z.object({ bedding: z.string(), accent: z.string(), rug: z.string(), art: z.string(), curt: z.string() }),
  picks: z.array(z.string()),
});

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({ error: "Claude drafting isn't set up: add ANTHROPIC_API_KEY to the server environment." }, { status: 501 });
  }
  let body: { state: PlanState; about?: string };
  try { body = await req.json(); } catch { return Response.json({ error: "Bad request" }, { status: 400 }); }
  const s = body.state;
  if (!s || !HALLS[s.hall]) return Response.json({ error: "Unknown hall" }, { status: 400 });

  const rt = roomType(s);
  const allowed = C.filter((i: any) => !isBan(i) && i.pri < 9);
  const prompt = `You are an interior stylist designing a Boston College dorm room.
Room: ${HALLS[s.hall].name} ${rt.room}, ${rt.label}, ${rt.w} ft x ${rt.d} ft, ${rt.n} resident(s). BC provides Twin XL beds, desks, chairs, dressers and closets.
Starting vibe: ${STYLES[s.style]?.name ?? "Cozy"}. Budget: about $${s.budget} per person (room items are split between residents).
About the residents: ${(body.about || "no extra details").slice(0, 800)}

Pick items ONLY from this catalog (id | name | slot | per person or room | price):
${allowed.map((i: any) => `${i.id} | ${i.name} | ${i.slot} | ${i.per === "p" ? "person" : "room"} | $${Math.min(i.t, i.a)}`).join("\n")}

Rules: at most one item per slot; always include one "bed" item, lamp-desk, ubed, hamper, power, fridge and hooks. BC bans candles, wax warmers, halogen lamps, space heaters, heat-producing appliances, extension cords, lofts and couches, so none of those.
Return a short design name (max 4 words), a two-sentence summary of the look and why it suits them, a palette of five #rrggbb colors, and the picked ids.`;

  const client = new Anthropic();
  try {
    const res = await client.messages.parse({
      model: MODEL,
      max_tokens: 4000,
      output_config: { effort: "low", format: zodOutputFormat(Draft) },
      messages: [{ role: "user", content: prompt }],
    });
    if (res.stop_reason === "refusal" || !res.parsed_output) {
      return Response.json({ error: "Claude couldn't draft this one. Try different details." }, { status: 422 });
    }
    return Response.json(res.parsed_output);
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return Response.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
    if (e instanceof Anthropic.APIError) return Response.json({ error: `Claude API error (${e.status}).` }, { status: 502 });
    return Response.json({ error: "Something went wrong." }, { status: 500 });
  }
}

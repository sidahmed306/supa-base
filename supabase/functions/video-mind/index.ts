// Edge Function "video-mind" : à coller dans Supabase > Edge Functions > Deploy a new function
// Deux actions :
//   { action: "transcribe", youtubeUrl }      -> transcrit la vidéo et l'enregistre en base
//   { action: "ask", videoId, question }      -> répond en citant des segments de la base
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const GEMINI_KEY = Deno.env.get("GEMINI_API_KEY")!;
const MODEL = Deno.env.get("GEMINI_MODEL") ?? "gemini-3.5-flash-lite";

// Base de données avec la clé service (fournie automatiquement par Supabase)
const db = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

// Appel Gemini qui renvoie un JSON respectant le schéma demandé
async function gemini(parts: unknown[], schema: unknown) {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": GEMINI_KEY },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: { responseMimeType: "application/json", responseSchema: schema },
      }),
    },
  );
  const data = await res.json();
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${data.error?.message ?? "erreur"}`);
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Gemini n'a renvoyé aucune réponse");
  return JSON.parse(text);
}

// "https://youtu.be/abc?si=…" ou "...watch?v=abc" -> "abc"
function youtubeId(url: string) {
  return url.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/)?.[1] ?? null;
}

async function transcribe(rawUrl: string) {
  const id = youtubeId(rawUrl ?? "");
  if (!id) throw new Error("Lien YouTube invalide");
  const youtubeUrl = `https://www.youtube.com/watch?v=${id}`;

  // Vidéo déjà analysée : on la renvoie sans rappeler Gemini
  const { data: existing } = await db
    .from("videos")
    .select()
    .eq("youtube_url", youtubeUrl)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (existing) return { video: existing };

  const result = await gemini(
    [
      { fileData: { fileUri: youtubeUrl } },
      {
        text:
          "Transcris fidèlement la parole de cette vidéo, dans sa langue d'origine. " +
          "Découpe en segments courts de 10 à 30 secondes, chacun commençant exactement quand la phrase commence. " +
          "start et end sont en SECONDES depuis le début de la vidéo, croissants et sans chevauchement. " +
          "Donne aussi un titre court et un résumé de 2 phrases en français.",
      },
    ],
    {
      type: "OBJECT",
      properties: {
        title: { type: "STRING" },
        summary: { type: "STRING" },
        segments: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              start: { type: "INTEGER" },
              end: { type: "INTEGER" },
              text: { type: "STRING" },
            },
            required: ["start", "end", "text"],
          },
        },
      },
      required: ["title", "summary", "segments"],
    },
  );

  const { data: video, error } = await db
    .from("videos")
    .insert({ youtube_url: youtubeUrl, title: result.title, summary: result.summary })
    .select()
    .single();
  if (error) throw error;

  // On écarte les segments incohérents plutôt que d'enregistrer de faux timestamps
  const rows = result.segments
    .filter((s: { start: number; end: number; text: string }) =>
      Number.isInteger(s.start) && s.start >= 0 && s.end >= s.start && s.text?.trim()
    )
    .sort((a: { start: number }, b: { start: number }) => a.start - b.start)
    .map((s: { start: number; end: number; text: string }) => ({
      video_id: video.id,
      start_sec: s.start,
      end_sec: s.end,
      text: s.text.trim(),
    }));
  if (rows.length === 0) {
    await db.from("videos").delete().eq("id", video.id);
    throw new Error("Aucune parole exploitable n'a été trouvée dans cette vidéo");
  }
  const { error: segError } = await db.from("segments").insert(rows);
  if (segError) throw segError;

  return { video };
}

// 754 -> "12:34"
function clock(sec: number) {
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
}

async function ask(videoId: string, question: string) {
  if (!videoId || !question?.trim()) throw new Error("Vidéo ou question manquante");
  const { data: segments, error } = await db
    .from("segments")
    .select("id, start_sec, end_sec, text")
    .eq("video_id", videoId)
    .order("start_sec");
  if (error) throw error;
  if (!segments?.length) {
    return { answer: "Cette vidéo n'a pas encore de transcription : impossible de répondre.", sources: [] };
  }

  // Transcription numérotée : Gemini doit citer ces numéros, pas inventer des timestamps
  const transcript = segments.map((s) => `[${s.id}] (${clock(s.start_sec)}) ${s.text}`).join("\n");

  const result = await gemini(
    [{
      text:
        "Voici la transcription d'une vidéo, découpée en segments numérotés :\n\n" + transcript +
        "\n\nQuestion de l'utilisateur : " + question +
        "\n\nRéponds en français, de façon claire et pédagogique (2 à 5 phrases), uniquement à partir de la transcription. " +
        "Dans sources, cite 1 à 3 segments qui justifient le mieux ta réponse : segment_id est le numéro entre crochets, " +
        "why explique en une courte phrase ce que ce passage apporte. " +
        "Si la vidéo ne parle pas du sujet, dis-le clairement et laisse sources vide. N'invente rien.",
    }],
    {
      type: "OBJECT",
      properties: {
        answer: { type: "STRING" },
        sources: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: { segment_id: { type: "INTEGER" }, why: { type: "STRING" } },
            required: ["segment_id", "why"],
          },
        },
      },
      required: ["answer", "sources"],
    },
  );

  // On ne garde que les segments qui existent vraiment en base : jamais de timestamp inventé
  const byId = new Map(segments.map((s) => [s.id, s]));
  const seen = new Set<number>();
  const sources = (result.sources ?? [])
    .filter((c: { segment_id: number }) => byId.has(c.segment_id) && !seen.has(c.segment_id) && seen.add(c.segment_id))
    .map((c: { segment_id: number; why: string }) => ({ ...byId.get(c.segment_id)!, why: c.why }))
    .sort((a: { start_sec: number }, b: { start_sec: number }) => a.start_sec - b.start_sec);
  return { answer: result.answer, sources };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json();
    let out;
    if (body.action === "transcribe") out = await transcribe(body.youtubeUrl);
    else if (body.action === "ask") out = await ask(body.videoId, body.question);
    else throw new Error("Action inconnue");
    return new Response(JSON.stringify(out), {
      headers: { ...cors, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message ?? String(e) }), {
      status: 500,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }
});

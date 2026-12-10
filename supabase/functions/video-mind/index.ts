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

async function transcribe(youtubeUrl: string) {
  const result = await gemini(
    [
      { fileData: { fileUri: youtubeUrl } },
      {
        text:
          "Transcris fidèlement la parole de cette vidéo, dans sa langue d'origine. " +
          "Découpe en segments de 10 à 30 secondes. start et end sont en SECONDES depuis le début. " +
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

  const rows = result.segments.map((s: { start: number; end: number; text: string }) => ({
    video_id: video.id,
    start_sec: s.start,
    end_sec: s.end,
    text: s.text,
  }));
  const { error: segError } = await db.from("segments").insert(rows);
  if (segError) throw segError;

  return { video };
}

async function ask(videoId: string, question: string) {
  const { data: segments, error } = await db
    .from("segments")
    .select("id, start_sec, end_sec, text")
    .eq("video_id", videoId)
    .order("start_sec");
  if (error) throw error;

  // Transcription numérotée : Gemini doit citer ces numéros, pas inventer des timestamps
  const transcript = segments.map((s) => `[${s.id}] ${s.text}`).join("\n");

  const result = await gemini(
    [{
      text:
        "Voici la transcription d'une vidéo, découpée en segments numérotés :\n\n" + transcript +
        "\n\nQuestion de l'utilisateur : " + question +
        "\n\nRéponds en français, clairement et brièvement, uniquement à partir de la transcription. " +
        "Dans segment_ids, liste les numéros des segments (1 à 3) qui justifient le mieux ta réponse. " +
        "Si la vidéo ne parle pas du sujet, dis-le et laisse segment_ids vide.",
    }],
    {
      type: "OBJECT",
      properties: {
        answer: { type: "STRING" },
        segment_ids: { type: "ARRAY", items: { type: "INTEGER" } },
      },
      required: ["answer", "segment_ids"],
    },
  );

  // On ne garde que les segments qui existent vraiment en base
  const sources = segments.filter((s) => result.segment_ids.includes(s.id));
  return { answer: result.answer, sources };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json();
    const out = body.action === "transcribe"
      ? await transcribe(body.youtubeUrl)
      : await ask(body.videoId, body.question);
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

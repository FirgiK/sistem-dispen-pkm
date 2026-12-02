import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SECRET = Deno.env.get("SIGAP_WEBHOOK_SECRET")!;
const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

const STATUS_MAP: Record<string, string> = {
  REPORTED: "Belum Diverifikasi",
  VERIFIED: "Terverifikasi",
  IN_PROGRESS: "Sedang Ditangani",
  RESOLVED: "Selesai",
};

const JENIS_MAP: Record<string, string> = {
  TANAH_LONGSOR: "Tanah Longsor",
  BANJIR: "Banjir",
  PENEMUAN_JENAZAH: "Penemuan Jenazah",
};

const DESA_MAP: Record<number, string> = {
  1: "Bantarkalong",
  2: "Ciandum",
  3: "Ciheras",
  4: "Cikawungading",
  5: "Cipanas",
  6: "Cipatujah",
  7: "Darawati",
  8: "Kertasari",
  9: "Nagrog",
  10: "Nangelasari",
  11: "Padawaras",
  12: "Pameutingan",
  13: "Sindangkerta",
  14: "Sukahurip",
  15: "Tobongjaya",
};

function mapRecord(r: Record<string, any>) {
  return {
    sumber: "SIGAP",
    id_sumber: String(r.id),
    waktu_kejadian: r.occurred_at,
    jenis_bencana: JENIS_MAP[r.disaster_type] ?? r.disaster_type_other ?? r.disaster_type,
    desa: DESA_MAP[r.village_id] ?? null,
    village_id: r.village_id ?? null,
    lokasi_detail: r.location_detail ?? null,
    latitude: r.latitude ?? null,
    longitude: r.longitude ?? null,
    kronologi: r.chronology ?? null,
    dampak: null,
    kebutuhan: r.needs_note ?? null,
    korban_meninggal: r.deaths ?? 0,
    korban_luka: r.injured ?? 0,
    korban_hilang: r.missing ?? 0,
    pengungsi: r.displaced ?? 0,
    status: STATUS_MAP[r.status] ?? r.status,
    pelapor: r.reporter_name ?? null,
    updated_at: r.updated_at ?? new Date().toISOString(),
  };
}

Deno.serve(async (req) => {
  if (req.headers.get("x-webhook-secret") !== SECRET) {
    return new Response("unauthorized", { status: 401 });
  }
  const payload = await req.json();
  if (payload.type !== "INSERT" && payload.type !== "UPDATE") {
    return new Response(JSON.stringify({ ok: true, ignored: payload.type }), {
      headers: { "Content-Type": "application/json" },
    });
  }
  if (!payload.record) {
    return new Response("no record", { status: 400 });
  }
  const { error } = await supabase
    .from("laporan_bencana")
    .upsert(mapRecord(payload.record), { onConflict: "id_sumber" });
  if (error) {
    return new Response(error.message, { status: 500 });
  }
  return new Response(JSON.stringify({ ok: true }), {
    headers: { "Content-Type": "application/json" },
  });
});

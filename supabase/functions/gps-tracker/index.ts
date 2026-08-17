import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface GpsPayload {
  matricula?: string;
  gps_id?: string;
  latitud: number;
  longitud: number;
  velocidad?: number;
  direccion?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({ error: "Method not allowed" }),
      { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  try {
    const body: GpsPayload = await req.json();
    const searchValue = (body.gps_id || body.matricula || '').trim();

    console.log("[gps-tracker] Recibido:", {
      matricula: body.matricula,
      gps_id: body.gps_id,
      latitud: body.latitud,
      longitud: body.longitud,
      velocidad: body.velocidad,
      timestamp: new Date().toISOString(),
    });

    if (!searchValue || body.latitud === undefined || body.longitud === undefined) {
      console.warn("[gps-tracker] Faltan campos requeridos:", body);
      return new Response(
        JSON.stringify({ error: "Faltan campos requeridos: matricula o gps_id, latitud, longitud" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // Buscar el vehículo por matrícula o gps_id (case-insensitive)
    let vehiculo = null;
    let vehError = null;

    // Primero buscar por matrícula (case-insensitive)
    const { data: vehiculoMatricula, error: errorMatricula } = await supabase
      .from("vehiculos")
      .select("id, matricula, estado")
      .ilike("matricula", `%${searchValue}%`)
      .single();

    if (!errorMatricula && vehiculoMatricula) {
      vehiculo = vehiculoMatricula;
    } else if (body.gps_id) {
      // Si no encontró por matrícula, buscar por gps_id
      const { data: vehiculoGps, error: errorGps } = await supabase
        .from("vehiculos")
        .select("id, matricula, estado")
        .eq("gps_id", body.gps_id)
        .single();

      if (!errorGps && vehiculoGps) {
        vehiculo = vehiculoGps;
      } else {
        vehError = errorGps;
      }
    } else {
      vehError = errorMatricula;
    }

    if (vehError || !vehiculo) {
      console.warn(`[gps-tracker] Vehículo no encontrado: matricula=${body.matricula}, gps_id=${body.gps_id}`);
      return new Response(
        JSON.stringify({ error: `Vehículo con matrícula o gps_id '${searchValue}' no encontrado` }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (vehiculo.estado === "inactivo") {
      console.warn("[gps-tracker] Vehículo inactivo:", body.matricula);
      return new Response(
        JSON.stringify({ error: "El vehículo está inactivo" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("[gps-tracker] Vehículo encontrado:", vehiculo.id, vehiculo.matricula);

    // Insertar la posición GPS
    const { data: gpsData, error: insertError } = await supabase
      .from("gps_positions")
      .insert({
        vehiculo_id: vehiculo.id,
        latitud: body.latitud,
        longitud: body.longitud,
        velocidad: body.velocidad ?? 0,
        direccion: body.direccion ?? null,
      })
      .select()
      .single();

    if (insertError) {
      console.error("[gps-tracker] Error al insertar GPS:", insertError.message);
      return new Response(
        JSON.stringify({ error: insertError.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("[gps-tracker] GPS guardado OK:", gpsData.id, "vehiculo:", vehiculo.matricula, "coords:", body.latitud, body.longitud);

    return new Response(
      JSON.stringify({
        success: true,
        vehiculo_id: vehiculo.id,
        matricula: vehiculo.matricula,
        gps_id: gpsData.id,
        timestamp: gpsData.timestamp,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("[gps-tracker] Excepción:", String(err));
    return new Response(
      JSON.stringify({ error: String(err) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

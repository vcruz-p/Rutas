import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: existing } = await supabase.auth.admin.listUsers();
    const alreadyExists = existing.users.some(
      (u) => u.email === "admin@fleet.com"
    );

    if (alreadyExists) {
      return new Response(
        JSON.stringify({ message: "Admin user already exists" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data, error } = await supabase.auth.admin.createUser({
      email: "admin@fleet.com",
      password: "Admin123!",
      email_confirm: true,
      user_metadata: { nombre: "Administrador", role: "admin" },
    });

    if (error) {
      return new Response(
        JSON.stringify({ error: error.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const userId = data.user.id;

    const { error: profileError } = await supabase
      .from("users_profiles")
      .upsert({
        id: userId,
        email: "admin@fleet.com",
        nombre: "Administrador",
        role: "admin",
        username: "admin",
      });

    if (profileError) {
      return new Response(
        JSON.stringify({ error: profileError.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: existingClient } = await supabase
      .from("clientes")
      .select("id")
      .eq("email", "admin@fleet.com")
      .maybeSingle();

    let clientId = existingClient?.id;
    if (!clientId) {
      const { data: clientData, error: clientError } = await supabase
        .from("clientes")
        .insert({
          nombre: "Cliente Admin",
          empresa: "Administración",
          telefono: "",
          email: "admin@fleet.com",
          direccion: "",
          estado: "activo",
        })
        .select("id")
        .single();

      if (clientError) {
        return new Response(
          JSON.stringify({ error: clientError.message }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      clientId = clientData.id;
    }

    const vehicles = [
      { matricula: "P-123456", cliente_id: clientId, estado: "activo" },
      { matricula: "P-2345678", cliente_id: clientId, estado: "activo" },
    ];

    const createdVehicles = [];
    for (const vehicle of vehicles) {
      const { data: existingVehicle } = await supabase
        .from("vehiculos")
        .select("id")
        .eq("matricula", vehicle.matricula)
        .maybeSingle();

      if (!existingVehicle) {
        const { data: newVehicle, error: vehicleError } = await supabase
          .from("vehiculos")
          .insert(vehicle)
          .select("id, matricula")
          .single();

        if (vehicleError) {
          return new Response(
            JSON.stringify({ error: vehicleError.message }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        createdVehicles.push(newVehicle);
      }
    }

    return new Response(
      JSON.stringify({
        message: "Admin user and default vehicles created",
        userId,
        clientId,
        vehicles: createdVehicles,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: String(err) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

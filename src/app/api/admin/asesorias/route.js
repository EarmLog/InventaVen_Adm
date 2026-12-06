import { NextResponse } from "next/server";
import { requerirAdministrador } from "@/lib/utilidades/servidorAdmin";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const { cliente } = await requerirAdministrador(request);
    const { data, error } = await cliente
      .from("asesorias_usuario")
      .select("usuario_id, asesor_nombre, notas_admin, actualizado_en");
    if (error && !/relation .* does not exist|schema cache/i.test(error.message)) throw error;
    const mapa = {};
    for (const fila of data || []) {
      mapa[fila.usuario_id] = {
        usuarioId: fila.usuario_id,
        asesorNombre: fila.asesor_nombre || "",
        notasAdmin: fila.notas_admin || "",
        actualizadoEn: fila.actualizado_en,
      };
    }
    return NextResponse.json({ asesorias: mapa, aviso: error ? "Migración SQL de asesorías pendiente." : "" });
  } catch (error) {
    const estado = /permisos|sesión/.test(error.message) ? 403 : 500;
    return NextResponse.json({ error: error.message || "No se pudieron cargar asesorías." }, { status: estado });
  }
}

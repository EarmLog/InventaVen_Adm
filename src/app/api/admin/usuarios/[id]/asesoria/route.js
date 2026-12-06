import { NextResponse } from "next/server";
import { requerirAdministrador, obtenerPerfilUsuario } from "@/lib/utilidades/servidorAdmin";
import { limpiarTexto } from "@/lib/utilidades/formato";

export const dynamic = "force-dynamic";

export async function GET(request, { params }) {
  try {
    const { cliente, correoAdmin } = await requerirAdministrador(request);
    const { id } = await params;
    const usuario = await obtenerPerfilUsuario(cliente, id, correoAdmin);
    if (!usuario) return NextResponse.json({ error: "El usuario no existe." }, { status: 404 });

    const { data, error } = await cliente
      .from("asesorias_usuario")
      .select("usuario_id, asesor_nombre, notas_admin, actualizado_en, actualizado_por")
      .eq("usuario_id", usuario.id)
      .maybeSingle();
    if (error && !/relation .* does not exist|schema cache/i.test(error.message)) throw error;

    return NextResponse.json({
      asesoria: data
        ? {
            usuarioId: data.usuario_id,
            asesorNombre: data.asesor_nombre || "",
            notasAdmin: data.notas_admin || "",
            actualizadoEn: data.actualizado_en,
          }
        : { usuarioId: usuario.id, asesorNombre: "", notasAdmin: "", actualizadoEn: null },
      aviso: error ? "La tabla de asesorías aún no existe. Aplica la migración SQL." : "",
    });
  } catch (error) {
    const estado = /permisos|sesión/.test(error.message) ? 403 : 500;
    return NextResponse.json({ error: error.message || "No se pudo cargar la asesoría." }, { status: estado });
  }
}

export async function PATCH(request, { params }) {
  try {
    const { cliente, correoAdmin, usuarioAutenticado } = await requerirAdministrador(request);
    const { id } = await params;
    const usuario = await obtenerPerfilUsuario(cliente, id, correoAdmin);
    if (!usuario) return NextResponse.json({ error: "El usuario no existe." }, { status: 404 });
    const cuerpo = await request.json();
    const asesorNombre = limpiarTexto(cuerpo.asesorNombre, 120);
    const notasAdmin = limpiarTexto(cuerpo.notasAdmin, 2000);

    const { data, error } = await cliente
      .from("asesorias_usuario")
      .upsert({
        usuario_id: usuario.id,
        asesor_nombre: asesorNombre,
        notas_admin: notasAdmin,
        actualizado_en: new Date().toISOString(),
        actualizado_por: usuarioAutenticado.id,
      }, { onConflict: "usuario_id" })
      .select("usuario_id, asesor_nombre, notas_admin, actualizado_en")
      .single();
    if (error) {
      if (/relation .* does not exist|schema cache/i.test(error.message)) {
        return NextResponse.json({ error: "Falta aplicar la migración SQL de asesorías en Supabase." }, { status: 400 });
      }
      throw error;
    }

    return NextResponse.json({
      asesoria: {
        usuarioId: data.usuario_id,
        asesorNombre: data.asesor_nombre || "",
        notasAdmin: data.notas_admin || "",
        actualizadoEn: data.actualizado_en,
      },
    });
  } catch (error) {
    const estado = /permisos|sesión/.test(error.message) ? 403 : 500;
    return NextResponse.json({ error: error.message || "No se pudo guardar la asesoría." }, { status: estado });
  }
}

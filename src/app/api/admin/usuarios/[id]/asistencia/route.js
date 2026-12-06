import { NextResponse } from "next/server";
import { requerirAdministrador, obtenerPerfilUsuario } from "@/lib/utilidades/servidorAdmin";
import { limpiarTexto } from "@/lib/utilidades/formato";

export const dynamic = "force-dynamic";

function codigoSesion() {
  return `AS-${Math.random().toString(36).slice(2, 8).toUpperCase()}-${Date.now().toString(36).slice(-4).toUpperCase()}`;
}

export async function GET(request, { params }) {
  try {
    const { cliente, correoAdmin } = await requerirAdministrador(request);
    const { id } = await params;
    const usuario = await obtenerPerfilUsuario(cliente, id, correoAdmin);
    if (!usuario) return NextResponse.json({ error: "El usuario no existe." }, { status: 404 });

    const { data, error } = await cliente
      .from("sesiones_asistencia")
      .select("id, usuario_id, codigo, estado, modo, creado_en, expira_en, cerrado_en, observacion")
      .eq("usuario_id", usuario.id)
      .order("creado_en", { ascending: false })
      .limit(10);
    if (error && !/relation .* does not exist|schema cache/i.test(error.message)) throw error;

    return NextResponse.json({
      sesiones: data || [],
      aviso: error ? "La tabla de sesiones de asistencia no existe. Aplica la migración SQL." : "",
    });
  } catch (error) {
    const estado = /permisos|sesión/.test(error.message) ? 403 : 500;
    return NextResponse.json({ error: error.message || "No se pudo cargar asistencia." }, { status: estado });
  }
}

export async function POST(request, { params }) {
  try {
    const { cliente, correoAdmin, usuarioAutenticado } = await requerirAdministrador(request);
    const { id } = await params;
    const usuario = await obtenerPerfilUsuario(cliente, id, correoAdmin);
    if (!usuario) return NextResponse.json({ error: "El usuario no existe." }, { status: 404 });
    const cuerpo = await request.json().catch(() => ({}));
    const modo = limpiarTexto(cuerpo.modo, 40) || "solo_lectura";
    const observacion = limpiarTexto(cuerpo.observacion, 300);

    const registro = {
      usuario_id: usuario.id,
      admin_id: usuarioAutenticado.id,
      codigo: codigoSesion(),
      estado: "pendiente",
      modo,
      creado_en: new Date().toISOString(),
      expira_en: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      observacion,
    };

    const { data, error } = await cliente
      .from("sesiones_asistencia")
      .insert(registro)
      .select("id, usuario_id, codigo, estado, modo, creado_en, expira_en, cerrado_en, observacion")
      .single();
    if (error) {
      if (/relation .* does not exist|schema cache/i.test(error.message)) {
        // fallback: devolver sesión efímera sin persistencia para no bloquear 4A
        return NextResponse.json({
          sesion: { ...registro, id: registro.codigo, efimera: true },
          aviso: "Migración SQL pendiente: la sesión se creó solo en pantalla (no persistida).",
        });
      }
      throw error;
    }

    return NextResponse.json({ sesion: data });
  } catch (error) {
    const estado = /permisos|sesión/.test(error.message) ? 403 : 500;
    return NextResponse.json({ error: error.message || "No se pudo crear la sesión." }, { status: estado });
  }
}

export async function PATCH(request, { params }) {
  try {
    const { cliente, correoAdmin } = await requerirAdministrador(request);
    const { id } = await params;
    const usuario = await obtenerPerfilUsuario(cliente, id, correoAdmin);
    if (!usuario) return NextResponse.json({ error: "El usuario no existe." }, { status: 404 });
    const cuerpo = await request.json();
    const sesionId = limpiarTexto(cuerpo.sesionId, 80);
    const estadoSesion = limpiarTexto(cuerpo.estado, 30) || "cerrada";
    if (!sesionId) return NextResponse.json({ error: "Falta sesionId." }, { status: 400 });

    const { data, error } = await cliente
      .from("sesiones_asistencia")
      .update({ estado: estadoSesion, cerrado_en: estadoSesion === "cerrada" ? new Date().toISOString() : null })
      .eq("id", sesionId)
      .eq("usuario_id", usuario.id)
      .select("id, usuario_id, codigo, estado, modo, creado_en, expira_en, cerrado_en, observacion")
      .single();
    if (error) throw error;
    return NextResponse.json({ sesion: data });
  } catch (error) {
    const estado = /permisos|sesión/.test(error.message) ? 403 : 500;
    return NextResponse.json({ error: error.message || "No se pudo actualizar la sesión." }, { status: estado });
  }
}

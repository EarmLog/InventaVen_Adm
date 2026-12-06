import { NextResponse } from "next/server";
import { crearClienteServidor, extraerToken } from "@/lib/supabase/servidor";
import { limpiarTexto } from "@/lib/utilidades/formato";

export const dynamic = "force-dynamic";

function codigoSesion() {
  return `CL-${Math.random().toString(36).slice(2, 8).toUpperCase()}-${Date.now().toString(36).slice(-4).toUpperCase()}`;
}

async function requerirUsuario(request) {
  const token = extraerToken(request);
  if (!token) throw new Error("No hay una sesión activa.");
  const cliente = crearClienteServidor();
  const { data, error } = await cliente.auth.getUser(token);
  if (error || !data?.user) throw new Error("La sesión no es válida.");
  return { cliente, usuario: data.user };
}

export async function POST(request) {
  try {
    const { cliente, usuario } = await requerirUsuario(request);
    const cuerpo = await request.json().catch(() => ({}));
    const observacion = limpiarTexto(cuerpo.mensaje, 500);
    const registro = {
      usuario_id: usuario.id,
      admin_id: null,
      codigo: codigoSesion(),
      estado: "pendiente",
      modo: "solicitada_por_cliente",
      creado_en: new Date().toISOString(),
      expira_en: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      observacion,
    };
    const { data, error } = await cliente
      .from("sesiones_asistencia")
      .insert(registro)
      .select("id, codigo, estado, modo, creado_en, expira_en, observacion")
      .single();
    if (error) {
      if (/relation .* does not exist|schema cache/i.test(error.message)) {
        return NextResponse.json({ error: "La asistencia en vivo no está habilitada todavía (falta migración SQL)." }, { status: 400 });
      }
      throw error;
    }
    return NextResponse.json({ sesion: data });
  } catch (error) {
    const estado = /sesión/.test(error.message) ? 401 : 500;
    return NextResponse.json({ error: error.message || "No se pudo solicitar asistencia." }, { status: estado });
  }
}

export async function GET(request) {
  try {
    const { cliente, usuario } = await requerirUsuario(request);
    const { data, error } = await cliente
      .from("sesiones_asistencia")
      .select("id, codigo, estado, modo, creado_en, expira_en, cerrado_en, observacion")
      .eq("usuario_id", usuario.id)
      .order("creado_en", { ascending: false })
      .limit(10);
    if (error && !/relation .* does not exist|schema cache/i.test(error.message)) throw error;
    return NextResponse.json({ sesiones: data || [], aviso: error ? "Migración de asistencia pendiente." : "" });
  } catch (error) {
    const estado = /sesión/.test(error.message) ? 401 : 500;
    return NextResponse.json({ error: error.message || "No se pudo consultar asistencia." }, { status: estado });
  }
}

export async function PATCH(request) {
  try {
    const { cliente, usuario } = await requerirUsuario(request);
    const cuerpo = await request.json();
    const sesionId = limpiarTexto(cuerpo.sesionId, 80);
    const estadoSesion = limpiarTexto(cuerpo.estado, 30) || "cerrada";
    if (!sesionId) return NextResponse.json({ error: "Falta sesionId." }, { status: 400 });
    const { data, error } = await cliente
      .from("sesiones_asistencia")
      .update({ estado: estadoSesion, cerrado_en: ["cerrada", "expirada"].includes(estadoSesion) ? new Date().toISOString() : null })
      .eq("id", sesionId)
      .eq("usuario_id", usuario.id)
      .select("id, codigo, estado, modo, creado_en, expira_en, cerrado_en, observacion")
      .single();
    if (error) throw error;
    return NextResponse.json({ sesion: data });
  } catch (error) {
    const estado = /sesión/.test(error.message) ? 401 : 500;
    return NextResponse.json({ error: error.message || "No se pudo actualizar la sesión." }, { status: estado });
  }
}

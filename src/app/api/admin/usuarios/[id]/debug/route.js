import { NextResponse } from "next/server";
import { requerirAdministrador, obtenerPerfilUsuario } from "@/lib/utilidades/servidorAdmin";
import { listarCopiasUsuario } from "@/lib/admin/respaldoUsuario";

export const dynamic = "force-dynamic";

export async function GET(request, { params }) {
  try {
    const { cliente, correoAdmin } = await requerirAdministrador(request);
    const { id } = await params;
    const usuario = await obtenerPerfilUsuario(cliente, id, correoAdmin);
    if (!usuario) return NextResponse.json({ error: "El usuario no existe." }, { status: 404 });

    const copias = await listarCopiasUsuario(cliente, usuario.id).catch(() => []);
    let reportes = [];
    let errorReportes = "";
    try {
      const { data, error } = await cliente
        .from("reportes_diagnostico")
        .select("id, creado_en, categoria, descripcion, version_app, entorno, eventos")
        .eq("usuario_id", usuario.id)
        .order("creado_en", { ascending: false })
        .limit(50);
      if (error) throw error;
      reportes = (data || []).map((r) => ({
        id: r.id,
        creadoEn: r.creado_en,
        categoria: r.categoria,
        descripcion: r.descripcion,
        versionApp: r.version_app || "",
        entorno: r.entorno || {},
        totalEventos: Array.isArray(r.eventos) ? r.eventos.length : 0,
        eventos: Array.isArray(r.eventos) ? r.eventos.slice(-30) : [],
      }));
    } catch (e) {
      errorReportes = e?.message || "No se pudieron leer los reportes de diagnóstico.";
    }

    return NextResponse.json({
      usuario,
      copias: copias.slice(0, 15),
      reportes,
      errorReportes,
    });
  } catch (error) {
    const estado = /permisos|sesión/.test(error.message) ? 403 : 500;
    return NextResponse.json({ error: error.message || "No se pudo cargar el debug." }, { status: estado });
  }
}

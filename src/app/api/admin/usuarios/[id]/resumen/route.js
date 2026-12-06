import { NextResponse } from "next/server";
import { requerirAdministrador, obtenerPerfilUsuario } from "@/lib/utilidades/servidorAdmin";
import { listarCopiasUsuario, seleccionarCopiaMasReciente, descargarCopiaUsuario, leerRespaldoZip } from "@/lib/admin/respaldoUsuario";
import { resumirSnapshot } from "@/lib/analisis/resumen";

export const dynamic = "force-dynamic";

export async function GET(request, { params }) {
  try {
    const { cliente, correoAdmin } = await requerirAdministrador(request);
    const { id } = await params;
    const usuario = await obtenerPerfilUsuario(cliente, id, correoAdmin);
    if (!usuario) return NextResponse.json({ error: "El usuario no existe." }, { status: 404 });

    const copias = await listarCopiasUsuario(cliente, usuario.id);
    const copia = seleccionarCopiaMasReciente(copias);
    if (!copia) {
      return NextResponse.json({
        usuario,
        copia: null,
        copias: copias.slice(0, 10),
        resumen: null,
        mensaje: "Este usuario aún no tiene copias en la nube.",
      });
    }

    const blob = await descargarCopiaUsuario(cliente, usuario.id, copia.nombre);
    const datos = await leerRespaldoZip(blob);
    const resumen = resumirSnapshot(datos);

    return NextResponse.json({
      usuario,
      copia,
      copias: copias.slice(0, 10),
      resumen,
    });
  } catch (error) {
    const estado = /permisos|sesión/.test(error.message) ? 403 : 500;
    return NextResponse.json({ error: error.message || "No se pudo cargar el resumen." }, { status: estado });
  }
}

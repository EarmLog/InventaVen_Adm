import { NextResponse } from "next/server";
import { requerirAdministrador, obtenerPerfilUsuario } from "@/lib/utilidades/servidorAdmin";
import { limpiarTexto } from "@/lib/utilidades/formato";

export const dynamic = "force-dynamic";

export async function PATCH(request, { params }) {
  try {
    const { cliente } = await requerirAdministrador(request);
    const { id } = await params;
    const usuario = await obtenerPerfilUsuario(cliente, id, String(process.env.ADMIN_EMAIL || "").toLowerCase());
    if (!usuario) return NextResponse.json({ error: "El usuario no existe." }, { status: 404 });

    const cuerpo = await request.json().catch(() => ({}));
    const productoId = limpiarTexto(cuerpo.productoId, 64);
    const stock = Number(cuerpo.stock);
    if (!productoId || !Number.isFinite(stock)) {
      return NextResponse.json({ error: "Se requiere productoId y un stock numerico valido." }, { status: 400 });
    }

    const { data, error } = await cliente
      .from("productos")
      .update({ stock })
      .eq("id", productoId)
      .eq("usuario_id", usuario.id)
      .select("id, stock, stockMinimo, nombre, sku, activo")
      .single();
    if (error) throw error;

    return NextResponse.json({ producto: data });
  } catch (error) {
    const estado = /permisos|sesión/.test(error.message) ? 403 : 500;
    return NextResponse.json({ error: error.message || "No se pudo actualizar el inventario." }, { status: estado });
  }
}

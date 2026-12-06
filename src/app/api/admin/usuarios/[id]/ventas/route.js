import { NextResponse } from "next/server";
import { requerirAdministrador, obtenerPerfilUsuario } from "@/lib/utilidades/servidorAdmin";
import { limpiarTexto } from "@/lib/utilidades/formato";

export const dynamic = "force-dynamic";

export async function POST(request, { params }) {
  try {
    const { cliente } = await requerirAdministrador(request);
    const { id } = await params;
    const usuario = await obtenerPerfilUsuario(cliente, id, String(process.env.ADMIN_EMAIL || "").toLowerCase());
    if (!usuario) return NextResponse.json({ error: "El usuario no existe." }, { status: 404 });

    const cuerpo = await request.json().catch(() => ({}));
    const venta = cuerpo.venta;
    if (!venta || typeof venta !== "object") {
      return NextResponse.json({ error: "Se requiere el cuerpo venta." }, { status: 400 });
    }

    const registro = { ...venta, usuario_id: usuario.id, creado_en: new Date().toISOString() };
    const { data, error } = await cliente.from("ventas").insert(registro).select("id, usuario_id, codigo, numeroFactura, fecha, estado, tipoPago, totalUsd, totalVes, clienteNombre, items").single();
    if (error) throw error;

    return NextResponse.json({ venta: data });
  } catch (error) {
    const estado = /permisos|sesión/.test(error.message) ? 403 : 500;
    return NextResponse.json({ error: error.message || "No se pudo registrar la venta." }, { status: estado });
  }
}

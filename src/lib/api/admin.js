import { obtenerClienteSupabase } from "@/lib/supabase/cliente";

async function obtenerToken() {
  const { data } = await obtenerClienteSupabase().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("La sesión expiró. Inicia sesión nuevamente.");
  return token;
}

async function solicitar(ruta, opciones = {}) {
  const token = await obtenerToken();
  const respuesta = await fetch(ruta, {
    ...opciones,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(opciones.headers || {}),
    },
    cache: "no-store",
  });
  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) {
    throw new Error(datos.error || "No se pudo completar la operación.");
  }
  return datos;
}

export async function listarUsuariosAdmin() {
  const datos = await solicitar("/api/admin/usuarios");
  return datos.usuarios || [];
}

export async function actualizarLicenciaAdmin(payload) {
  const datos = await solicitar("/api/admin/usuarios", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return datos.usuario;
}

export async function crearUsuarioAdmin(payload) {
  return solicitar("/api/admin/usuarios", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function restablecerClaveAdmin(payload) {
  return solicitar("/api/admin/usuarios", {
    method: "PATCH",
    body: JSON.stringify({ ...payload, accion: "restablecerClave" }),
  });
}

export async function eliminarUsuarioAdmin(id) {
  return solicitar("/api/admin/usuarios", {
    method: "DELETE",
    body: JSON.stringify({ id }),
  });
}

export async function listarAsesoriasAdmin() {
  return solicitar("/api/admin/asesorias");
}

export async function obtenerResumenUsuarioAdmin(id) {
  return solicitar(`/api/admin/usuarios/${id}/resumen`);
}

export async function obtenerDebugUsuarioAdmin(id) {
  return solicitar(`/api/admin/usuarios/${id}/debug`);
}

export async function obtenerAsesoriaUsuarioAdmin(id) {
  return solicitar(`/api/admin/usuarios/${id}/asesoria`);
}

export async function guardarAsesoriaUsuarioAdmin(id, payload) {
  return solicitar(`/api/admin/usuarios/${id}/asesoria`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function obtenerAsistenciaUsuarioAdmin(id) {
  return solicitar(`/api/admin/usuarios/${id}/asistencia`);
}

export async function crearSesionAsistenciaAdmin(id, payload = {}) {
  return solicitar(`/api/admin/usuarios/${id}/asistencia`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function actualizarSesionAsistenciaAdmin(id, payload) {
  return solicitar(`/api/admin/usuarios/${id}/asistencia`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function ajustarStockUsuarioAdmin(id, payload) {
  return solicitar(`/api/admin/usuarios/${id}/inventario`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function crearVentaUsuarioAdmin(id, payload) {
  return solicitar(`/api/admin/usuarios/${id}/ventas`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function aplicarRecargaUsuarioAdmin(id, payload) {
  return solicitar(`/api/admin/usuarios/${id}/recargas`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function bloquearUsuarioAdmin(id, bloquear) {
  return solicitar("/api/admin/usuarios", {
    method: "PATCH",
    body: JSON.stringify({ id, accion: "bloquear", bloquear }),
  });
}

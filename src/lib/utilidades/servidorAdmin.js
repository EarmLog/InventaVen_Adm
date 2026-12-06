import { crearClienteServidor, extraerToken } from "@/lib/supabase/servidor";
import { calcularDiasRestantes, limpiarTexto } from "@/lib/utilidades/formato";

export function normalizarPerfil(perfil, correoAdmin) {
  const esAdmin =
    perfil.rol === "administrador" ||
    (correoAdmin && String(perfil.correo || "").toLowerCase() === correoAdmin);
  return {
    id: perfil.id,
    correo: perfil.correo,
    nombreNegocio: perfil.nombre_negocio,
    telefono: perfil.telefono || "",
    tipoCuenta: perfil.tipo_cuenta || "personal",
    negocioRegistrado: Boolean(perfil.negocio_registrado),
    sufijoLegal: perfil.sufijo_legal || "",
    rif: perfil.rif || "",
    rol: esAdmin ? "administrador" : perfil.rol,
    fechaVencimiento: perfil.fecha_vencimiento,
    ultimoAcceso: perfil.ultimo_acceso,
    creadoEn: perfil.creado_en,
    diasLicencia: Math.max(0, calcularDiasRestantes(perfil.fecha_vencimiento)),
  };
}

export async function requerirAdministrador(request) {
  const token = extraerToken(request);
  if (!token) throw new Error("No hay una sesión activa.");
  const cliente = crearClienteServidor();
  const { data: auth, error } = await cliente.auth.getUser(token);
  if (error || !auth?.user) throw new Error("La sesión no es válida o expiró.");

  const { data: perfil, error: errorPerfil } = await cliente
    .from("perfiles")
    .select("*")
    .eq("id", auth.user.id)
    .maybeSingle();
  if (errorPerfil) throw errorPerfil;

  const correoAdmin = String(process.env.ADMIN_EMAIL || "").toLowerCase();
  const autorizado =
    perfil?.rol === "administrador" ||
    (correoAdmin &&
      String(perfil?.correo || auth.user.email).toLowerCase() === correoAdmin);

  if (!autorizado) throw new Error("Esta cuenta no tiene permisos de administración.");
  return { cliente, perfil, correoAdmin, usuarioAutenticado: auth.user };
}

export async function obtenerPerfilUsuario(cliente, id, correoAdmin) {
  const usuarioId = limpiarTexto(id, 64);
  if (!usuarioId) return null;
  const { data, error } = await cliente
    .from("perfiles")
    .select("*")
    .eq("id", usuarioId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return normalizarPerfil(data, correoAdmin);
}

import JSZip from "jszip";

export const BUCKET_RESPALDOS = "respaldos";

function fechaDesdeNombre(nombre) {
  const texto = String(nombre || "");
  const m = texto.match(/^(\d{4})-(\d{2})-(\d{2})_(\d{2})-(\d{2})-(\d{2})(?:-(\d{3}))?/);
  if (m) {
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6]), Number(m[7] || 0));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const legado = texto.match(/respaldo_(\d{4})-(\d{2})-(\d{2})\.zip$/i);
  if (!legado) return null;
  const d = new Date(Number(legado[1]), Number(legado[2]) - 1, Number(legado[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function listarCopiasUsuario(cliente, usuarioId) {
  const { data, error } = await cliente.storage.from(BUCKET_RESPALDOS).list(usuarioId, {
    limit: 100,
    sortBy: { column: "name", order: "desc" },
  });
  if (error) throw new Error(error.message || "No se pudieron listar las copias.");
  return (data || [])
    .filter((a) => String(a.name || "").toLowerCase().endsWith(".zip"))
    .map((a) => {
      const fecha = fechaDesdeNombre(a.name);
      return {
        nombre: a.name,
        ruta: `${usuarioId}/${a.name}`,
        creadoEn: a.created_at || null,
        actualizadoEn: a.updated_at || null,
        tamano: Number(a.metadata?.size || 0),
        fecha: fecha ? fecha.toISOString() : null,
        tipo: /-sync\.zip$/i.test(a.name) ? "sync" : "local",
      };
    })
    .sort((a, b) => new Date(b.fecha || b.creadoEn || 0).getTime() - new Date(a.fecha || a.creadoEn || 0).getTime());
}

export function seleccionarCopiaMasReciente(copias = []) {
  if (!copias.length) return null;
  return copias.find((c) => c.tipo === "sync") || copias[0];
}

export async function descargarCopiaUsuario(cliente, usuarioId, nombre) {
  const { data, error } = await cliente.storage.from(BUCKET_RESPALDOS).download(`${usuarioId}/${nombre}`);
  if (error) throw new Error(error.message || "No se pudo descargar la copia.");
  return data;
}

function arreglo(valor) { return Array.isArray(valor) ? valor : []; }
function objeto(valor) { return valor && typeof valor === "object" && !Array.isArray(valor) ? valor : {}; }

export async function leerRespaldoZip(blob) {
  const buffer = Buffer.from(await blob.arrayBuffer());
  const zip = await JSZip.loadAsync(buffer);
  const entrada = zip.file("respaldo.json");
  if (!entrada) {
    return { app: "InventaVen", version: 0, productos: [], ventas: [], movimientos: [], clientes: [], deudas: [], abonos: [], recargas: [], impresiones: [], ajustes: {}, proveedores: [], compras: [], cajas: [], auditorias: [], facturasFiscales: [], operadoresRecarga: [], montosRecarga: [], secuencias: [] };
  }
  const datos = JSON.parse(await entrada.async("string"));
  return {
    app: datos.app || "InventaVen",
    version: Number(datos.version) || 0,
    exportadoEn: datos.exportadoEn || null,
    sincronizadoEn: datos.sincronizadoEn || null,
    productos: arreglo(datos.productos),
    ventas: arreglo(datos.ventas),
    movimientos: arreglo(datos.movimientos),
    clientes: arreglo(datos.clientes),
    deudas: arreglo(datos.deudas),
    abonos: arreglo(datos.abonos),
    recargas: arreglo(datos.recargas),
    impresiones: arreglo(datos.impresiones),
    ajustes: objeto(datos.ajustes),
    proveedores: arreglo(datos.proveedores),
    compras: arreglo(datos.compras),
    cajas: arreglo(datos.cajas),
    auditorias: arreglo(datos.auditorias),
    facturasFiscales: arreglo(datos.facturasFiscales),
    operadoresRecarga: arreglo(datos.operadoresRecarga),
    montosRecarga: arreglo(datos.montosRecarga),
    secuencias: arreglo(datos.secuencias),
  };
}

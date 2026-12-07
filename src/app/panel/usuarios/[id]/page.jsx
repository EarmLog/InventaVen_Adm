"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  BarChart3,
  Bug,
  ClipboardList,
  ExternalLink,
  LayoutDashboard,
  LifeBuoy,
  Loader2,
  RefreshCw,
  Save,
  ShoppingBag,
  UserCog,
} from "lucide-react";
import { toast } from "sonner";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import Tarjeta from "@/components/ui/Tarjeta";
import Boton from "@/components/ui/Boton";
import Entrada from "@/components/ui/Entrada";
import Etiqueta from "@/components/ui/Etiqueta";
import Alerta from "@/components/ui/Alerta";
import ModalAsistenciaUsuario from "@/components/modules/admin/ModalAsistenciaUsuario";
import {
  actualizarSesionAsistenciaAdmin,
  crearSesionAsistenciaAdmin,
  guardarAsesoriaUsuarioAdmin,
  obtenerAsesoriaUsuarioAdmin,
  obtenerAsistenciaUsuarioAdmin,
  obtenerDebugUsuarioAdmin,
  obtenerResumenUsuarioAdmin,
} from "@/lib/api/admin";
import { obtenerClienteSupabase } from "@/lib/supabase/cliente";
import { formatearFechaHora, formatearNumero, formatearUsd, formatearVes } from "@/lib/utilidades/formato";

const TABS = [
  { id: "resumen", etiqueta: "Resumen y gráficas", Icono: BarChart3 },
  { id: "ventas", etiqueta: "Ventas", Icono: ShoppingBag },
  { id: "movimientos", etiqueta: "Movimientos", Icono: ClipboardList },
  { id: "debug", etiqueta: "Debug", Icono: Bug },
  { id: "asesoria", etiqueta: "Asesoría / Asistencia", Icono: LifeBuoy },
];

const COLORES = ["#059669", "#2563eb", "#d97706", "#dc2626", "#7c3aed", "#0f766e", "#be185d", "#475569"];

function Kpi({ etiqueta, valor, detalle }) {
  return (
    <div className="rounded-xl border border-[var(--borde)] bg-[var(--superficie-2)] p-3">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--texto-suave)]">{etiqueta}</p>
      <p className="mt-1 text-lg font-bold">{valor}</p>
      {detalle ? <p className="text-[10px] text-[var(--texto-tenue)]">{detalle}</p> : null}
    </div>
  );
}

export default function PaginaDetalleUsuarioAdmin() {
  const params = useParams();
  const id = params?.id;
  const [tab, setTab] = useState("resumen");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [resumenData, setResumenData] = useState(null);
  const [debugData, setDebugData] = useState(null);
  const [asesoria, setAsesoria] = useState({ asesorNombre: "", notasAdmin: "", actualizadoEn: null });
  const [asistencia, setAsistencia] = useState({ sesiones: [], aviso: "" });
  const [guardandoAsesoria, setGuardandoAsesoria] = useState(false);
  const [creandoSesion, setCreandoSesion] = useState(false);
  const [modalAsistencia, setModalAsistencia] = useState(null);
  const [asistenciaSesion, setAsistenciaSesion] = useState(null);

  const cargar = useCallback(async () => {
    if (!id) return;
    setCargando(true);
    setError("");
    try {
      const [res, dbg, ase, asi] = await Promise.all([
        obtenerResumenUsuarioAdmin(id),
        obtenerDebugUsuarioAdmin(id),
        obtenerAsesoriaUsuarioAdmin(id),
        obtenerAsistenciaUsuarioAdmin(id),
      ]);
      setResumenData(res);
      setDebugData(dbg);
      setAsesoria(ase.asesoria || { asesorNombre: "", notasAdmin: "", actualizadoEn: null });
      setAsistencia({ sesiones: asi.sesiones || [], aviso: asi.aviso || "" });
    } catch (e) {
      setError(e.message || "No se pudo cargar el usuario.");
    } finally {
      setCargando(false);
    }
  }, [id]);

  useEffect(() => { cargar(); }, [cargar]);

  const usuario = resumenData?.usuario || debugData?.usuario;
  const resumen = resumenData?.resumen;
  const copia = resumenData?.copia;

  async function guardarAsesoria() {
    setGuardandoAsesoria(true);
    try {
      const r = await guardarAsesoriaUsuarioAdmin(id, asesoria);
      setAsesoria(r.asesoria);
      toast.success("Asesoría guardada.");
    } catch (e) {
      toast.error(e.message || "No se pudo guardar.");
    } finally {
      setGuardandoAsesoria(false);
    }
  }

  async function crearSesion(modo) {
    setCreandoSesion(true);
    try {
      const r = await crearSesionAsistenciaAdmin(id, { modo, observacion: modo === "solo_lectura" ? "Sesión de asistencia en modo solo lectura" : "Sesión de asistencia en vivo solicitada por admin" });
      toast.success("Sesión de asistencia creada.");
      setAsistencia((prev) => ({ ...prev, sesiones: r?.sesion ? [r.sesion, ...(prev.sesiones || [])] : prev.sesiones, aviso: r?.aviso || prev.aviso || "" }));
      return r;
    } catch (e) {
      toast.error(e.message || "No se pudo crear la sesión.");
    } finally {
      setCreandoSesion(false);
    }
  }

  async function cerrarSesionAsistencia(sesionId) {
    try {
      const r = await actualizarSesionAsistenciaAdmin(id, { sesionId, estado: "cerrada" });
      setAsistencia((prev) => ({ ...prev, sesiones: (prev.sesiones || []).map((s) => s.id === sesionId ? r?.sesion : s) }));
      toast.success("Sesión cerrada.");
    } catch (e) {
      toast.error(e.message || "No se pudo cerrar la sesión.");
    }
  }

  async function entrarComoCliente() {
    try {
      const token = (await obtenerClienteSupabase().auth.getSession()).data?.session?.access_token;
      if (!token) throw new Error("La sesión expiró. Inicia sesión nuevamente.");
      const respuesta = await fetch("https://inventa-ven-user.vercel.app/api/auth/impersonar", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ userId: id }),
        cache: "no-store",
      });
      const datos = await respuesta.json().catch(() => ({}));
      if (!respuesta.ok) {
        toast.error(datos?.error || "No se pudo iniciar la sesión como el cliente.");
        return;
      }
      window.open(`https://inventa-ven-user.vercel.app/?token=${encodeURIComponent(datos.token)}&usuario=${encodeURIComponent(id)}`, "_blank", "noopener,noreferrer");
    } catch (e) {
      toast.error(e.message || "No se pudo iniciar la sesión como el cliente.");
    }
  }

  const ventasPorDia = resumen?.ventasPorDia || [];
  const ventasPorMetodo = resumen?.ventasPorMetodo || [];
  const topProductos = resumen?.topProductos || [];
  const categorias = resumen?.ventasPorCategoria || [];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <Link href="/panel" className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--texto-suave)] hover:text-[var(--texto)]">
            <ArrowLeft className="h-3.5 w-3.5" /> Volver a usuarios
          </Link>
          <h1 className="mt-2 truncate text-2xl font-bold tracking-tight">{usuario?.nombreNegocio || "Usuario"}</h1>
          <p className="mt-1 text-sm text-[var(--texto-suave)]">{usuario?.correo || ""} {usuario?.telefono ? `· ${usuario.telefono}` : ""}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {copia ? <Etiqueta variante="exito">Última copia: {formatearFechaHora(copia.fecha || copia.creadoEn)}</Etiqueta> : <Etiqueta variante="advertencia">Sin copia en nube</Etiqueta>}
            {copia?.nombre ? <Etiqueta variante="neutra">{copia.tipo === "sync" ? "sync" : "local"} · {copia.nombre}</Etiqueta> : null}
            <Etiqueta variante="info">Vista solo lectura</Etiqueta>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Boton variante="secundario" onClick={cargar} cargando={cargando}><RefreshCw className="h-4 w-4" />Actualizar</Boton>
          <Boton variante="secundario" onClick={() => { setModalAsistencia(usuario); setAsistenciaSesion(null); }}>
            <ExternalLink className="h-4 w-4" />Abrir asistencia
          </Boton>
          <Boton variante="secundario" onClick={() => { if (typeof window !== "undefined") window.open(`/panel/usuarios/${id}/asistencia`, "_blank", "noopener,noreferrer"); }}>
            <LayoutDashboard className="h-4 w-4" />Abrir dashboard
          </Boton>
          <Boton variante="secundario" onClick={entrarComoCliente}>
            <UserCog className="h-4 w-4" />Entrar como cliente
          </Boton>
        </div>
      </div>

      {error ? <Alerta tipo="error">{error}</Alerta> : null}
      {resumenData?.mensaje ? <Alerta tipo="advertencia">{resumenData.mensaje}</Alerta> : null}

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t.id} type="button" onClick={() => setTab(t.id)}
            className={["inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition", tab === t.id ? "border-[var(--primario)] bg-[var(--primario-suave)] text-[var(--primario-fuerte)]" : "border-[var(--borde)] bg-[var(--superficie)] text-[var(--texto-suave)] hover:bg-[var(--superficie-2)]"].join(" ")}>
            <t.Icono className="h-4 w-4" />{t.etiqueta}
          </button>
        ))}
      </div>

      {cargando && !resumenData ? (
        <Tarjeta><div className="flex items-center justify-center gap-2 py-12 text-sm text-[var(--texto-suave)]"><Loader2 className="h-4 w-4 animate-spin" />Cargando datos del usuario...</div></Tarjeta>
      ) : null}

      {tab === "resumen" && resumen ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi etiqueta="Productos" valor={formatearNumero(resumen.conteos.productos)} detalle={`${formatearNumero(resumen.conteos.stockBajo)} con stock bajo`} />
            <Kpi etiqueta="Ventas" valor={formatearNumero(resumen.conteos.ventasValidas)} detalle={`${formatearNumero(resumen.conteos.ventas)} registros totales`} />
            <Kpi etiqueta="Total vendido (USD)" valor={formatearUsd(resumen.totales.ventasUsd)} detalle={`Ticket promedio ${formatearUsd(resumen.totales.ticketPromedioUsd)}`} />
            <Kpi etiqueta="Total vendido (VES)" valor={formatearVes(resumen.totales.ventasVes)} detalle={`Movimientos: ${formatearNumero(resumen.conteos.movimientos)}`} />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <Tarjeta className="p-4">
              <p className="mb-3 text-sm font-semibold">Ventas por día (últimos 30)</p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={ventasPorDia}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--borde)" />
                    <XAxis dataKey="fecha" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="totalUsd" name="USD" stroke="#059669" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="cantidad" name="Cantidad" stroke="#2563eb" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Tarjeta>

            <Tarjeta className="p-4">
              <p className="mb-3 text-sm font-semibold">Top productos</p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topProductos} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--borde)" />
                    <XAxis type="number" tick={{ fontSize: 10 }} />
                    <YAxis type="category" dataKey="nombre" width={110} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Bar dataKey="cantidad" name="Cantidad" fill="#059669" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Tarjeta>
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <Tarjeta className="p-4">
              <p className="mb-3 text-sm font-semibold">Ventas por método</p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={ventasPorMetodo} dataKey="cantidad" nameKey="metodo" outerRadius={95} label>
                      {ventasPorMetodo.map((_, i) => <Cell key={i} fill={COLORES[i % COLORES.length]} />)}
                    </Pie>
                    <Tooltip /><Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </Tarjeta>
            <Tarjeta className="p-4">
              <p className="mb-3 text-sm font-semibold">Categorías (USD)</p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categorias}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--borde)" />
                    <XAxis dataKey="categoria" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Bar dataKey="totalUsd" name="USD" fill="#2563eb" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Tarjeta>
          </div>

          <Tarjeta className="p-4">
            <p className="mb-3 text-sm font-semibold">Productos con stock bajo</p>
            {resumen.productosStockBajo?.length ? (
              <div className="overflow-x-auto">
                <table className="tabla-base">
                  <thead><tr><th>Producto</th><th>SKU</th><th>Stock</th><th>Mínimo</th></tr></thead>
                  <tbody>
                    {resumen.productosStockBajo.map((p) => (
                      <tr key={p.id || p.sku}><td>{p.nombre}</td><td>{p.sku}</td><td className="text-[var(--peligro)] font-semibold">{formatearNumero(p.stock)}</td><td>{formatearNumero(p.stockMinimo)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="text-sm text-[var(--texto-suave)]">No hay productos con stock bajo.</p>}
          </Tarjeta>
        </div>
      ) : null}

      {tab === "ventas" ? (
        <Tarjeta className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="tabla-base min-w-[900px]">
              <thead><tr><th>Código</th><th>Fecha</th><th>Cliente</th><th>Pago</th><th>Estado</th><th>Items</th><th>Total USD</th><th>Total VES</th></tr></thead>
              <tbody>
                {(resumen?.ultimasVentas || []).map((v) => (
                  <tr key={v.id}>
                    <td className="font-medium">{v.codigo || v.numeroFactura || "—"}</td>
                    <td>{formatearFechaHora(v.fecha)}</td>
                    <td>{v.clienteNombre || "—"}</td>
                    <td>{v.tipoPago || "—"}</td>
                    <td><Etiqueta variante={v.estado === "cancelada" ? "peligro" : "exito"}>{v.estado || "completada"}</Etiqueta></td>
                    <td>{formatearNumero(v.items)}</td>
                    <td>{formatearUsd(v.totalUsd)}</td>
                    <td>{formatearVes(v.totalVes)}</td>
                  </tr>
                ))}
                {!resumen?.ultimasVentas?.length ? <tr><td colSpan={8} className="py-8 text-center text-[var(--texto-suave)]">No hay ventas en la copia.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </Tarjeta>
      ) : null}

      {tab === "movimientos" ? (
        <Tarjeta className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="tabla-base min-w-[980px]">
              <thead><tr><th>Fecha</th><th>Tipo</th><th>Producto</th><th>Cantidad</th><th>Stock antes</th><th>Stock después</th><th>Motivo</th><th>Usuario</th></tr></thead>
              <tbody>
                {(resumen?.ultimosMovimientos || []).map((m) => (
                  <tr key={m.id}>
                    <td>{formatearFechaHora(m.fecha)}</td>
                    <td><Etiqueta variante={m.tipo === "entrada" ? "exito" : m.tipo === "salida" ? "advertencia" : "neutra"}>{m.tipo || "—"}</Etiqueta></td>
                    <td>{m.productoNombre || "—"}</td>
                    <td className="font-semibold">{formatearNumero(m.cantidad)}</td>
                    <td>{formatearNumero(m.stockAntes)}</td>
                    <td>{formatearNumero(m.stockDespues)}</td>
                    <td className="max-w-[220px] truncate">{m.motivo || "—"}</td>
                    <td>{m.usuarioNombre || "—"}</td>
                  </tr>
                ))}
                {!resumen?.ultimosMovimientos?.length ? <tr><td colSpan={8} className="py-8 text-center text-[var(--texto-suave)]">No hay movimientos en la copia.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </Tarjeta>
      ) : null}

      {tab === "debug" ? (
        <div className="space-y-4">
          <Tarjeta className="p-4">
            <p className="text-sm font-semibold">Copias en nube</p>
            <p className="mt-1 text-xs text-[var(--texto-suave)]">Últimas copias encontradas para este usuario (solo lectura).</p>
            <div className="mt-3 space-y-2">
              {(debugData?.copias || []).map((c) => (
                <div key={c.nombre} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--borde)] bg-[var(--superficie-2)] px-3 py-2 text-xs">
                  <span className="font-medium">{c.nombre}</span>
                  <span className="text-[var(--texto-suave)]">{c.tipo} · {formatearFechaHora(c.fecha || c.creadoEn)} · {formatearNumero((c.tamano || 0) / 1024)} KB</span>
                </div>
              ))}
              {!debugData?.copias?.length ? <p className="text-sm text-[var(--texto-suave)]">Sin copias.</p> : null}
            </div>
          </Tarjeta>
          {debugData?.errorReportes ? <Alerta tipo="advertencia">Reportes de diagnóstico: {debugData.errorReportes}</Alerta> : null}
          <Tarjeta className="p-4">
            <p className="text-sm font-semibold">Reportes de diagnóstico</p>
            <div className="mt-3 space-y-3">
              {(debugData?.reportes || []).map((r) => (
                <details key={r.id} className="rounded-xl border border-[var(--borde)] bg-[var(--superficie-2)] p-3">
                  <summary className="cursor-pointer text-sm font-medium">
                    <span className="mr-2">{formatearFechaHora(r.creadoEn)}</span>
                    <Etiqueta variante={r.categoria === "error" ? "peligro" : "neutra"}>{r.categoria || "otro"}</Etiqueta>
                    <span className="ml-2 text-[var(--texto-suave)]">{r.versionApp || ""} · {r.totalEventos} eventos</span>
                  </summary>
                  <p className="mt-2 whitespace-pre-wrap text-xs text-[var(--texto)]">{r.descripcion || "Sin descripción"}</p>
                  {r.entorno ? <pre className="mt-2 overflow-x-auto rounded-lg bg-[var(--superficie)] p-2 text-[10px] text-[var(--texto-suave)]">{JSON.stringify(r.entorno, null, 2)}</pre> : null}
                  {r.eventos?.length ? <pre className="mt-2 overflow-x-auto rounded-lg bg-[var(--superficie)] p-2 text-[10px] text-[var(--texto-suave)]">{JSON.stringify(r.eventos, null, 2)}</pre> : null}
                </details>
              ))}
              {!debugData?.reportes?.length ? <p className="text-sm text-[var(--texto-suave)]">No hay reportes de diagnóstico para este usuario.</p> : null}
            </div>
          </Tarjeta>
        </div>
      ) : null}

      {tab === "asesoria" ? (
        <div className="space-y-4">
          <Tarjeta className="p-4">
            <div className="flex items-center gap-2">
              <UserCog className="h-5 w-5 text-[var(--primario)]" />
              <div>
                <p className="text-sm font-semibold">Asesor / responsable</p>
                <p className="text-xs text-[var(--texto-suave)]">Define qué compañero asesora a este cliente y deja notas internas.</p>
              </div>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-[var(--texto-suave)]">Asesor responsable</span>
                <Entrada value={asesoria.asesorNombre || ""} onChange={(e) => setAsesoria((p) => ({ ...p, asesorNombre: e.target.value }))} placeholder="Nombre del compañero" />
              </label>
              <div className="flex items-end text-[11px] text-[var(--texto-suave)]">
                {asesoria.actualizadoEn ? `Última actualización: ${formatearFechaHora(asesoria.actualizadoEn)}` : "Sin guardar aún."}
              </div>
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-semibold text-[var(--texto-suave)]">Notas internas</span>
                <textarea className="campo min-h-28 w-full" value={asesoria.notasAdmin || ""} onChange={(e) => setAsesoria((p) => ({ ...p, notasAdmin: e.target.value }))} placeholder="Ej: cliente atendido por María, prefiere WhatsApp, revisar módulo de impresiones..." />
              </label>
            </div>
            <div className="mt-3 flex justify-end">
              <Boton onClick={guardarAsesoria} cargando={guardandoAsesoria}><Save className="h-4 w-4" />Guardar asesoría</Boton>
            </div>
          </Tarjeta>

          <Tarjeta className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">Asistencia</p>
                <p className="text-xs text-[var(--texto-suave)]">Opción A: ver su panel en modo solo lectura (nueva pestaña, sin mezclar datos). Opción B: sesión de asistencia en vivo (registro/código para coordinar soporte).</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Boton variante="secundario" onClick={() => { setModalAsistencia(usuario); setAsistenciaSesion(null); }} cargando={creandoSesion}><ExternalLink className="h-4 w-4" />Asistir (solo lectura)</Boton>
                <Boton onClick={async () => { const r = await crearSesion("en_vivo"); setAsistenciaSesion(r?.sesion); setModalAsistencia(usuario); }} cargando={creandoSesion}><LifeBuoy className="h-4 w-4" />Crear sesión en vivo</Boton>
              </div>
            </div>
            {asistencia.aviso ? <div className="mt-3"><Alerta tipo="advertencia">{asistencia.aviso}</Alerta></div> : null}
            <div className="mt-3 space-y-2">
              {(asistencia.sesiones || []).map((s) => (
                <div key={s.id || s.codigo} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--borde)] bg-[var(--superficie-2)] px-3 py-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold">{s.codigo} <span className="font-normal text-[var(--texto-suave)]">· {s.modo}</span></p>
                    <p className="text-[10px] text-[var(--texto-tenue)]">{formatearFechaHora(s.creado_en || s.creadoEn)} · expira {formatearFechaHora(s.expira_en || s.expiraEn)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Etiqueta variante={s.estado === "cerrada" ? "neutra" : s.estado === "activa" ? "exito" : "advertencia"}>{s.estado}</Etiqueta>
                    {s.modo === "solo_lectura" ? <Boton variante="secundario" tamano="sm" onClick={() => { setModalAsistencia(usuario); setAsistenciaSesion(s); }}><ExternalLink className="h-3.5 w-3.5" />Abrir</Boton> : null}
                    {s.estado !== "cerrada" && s.id && !s.efimera ? <Boton variante="secundario" tamano="sm" onClick={() => cerrarSesionAsistencia(s.id)}>Cerrar</Boton> : null}
                  </div>
                </div>
              ))}
              {!asistencia.sesiones?.length ? <p className="text-sm text-[var(--texto-suave)]">No hay sesiones de asistencia.</p> : null}
            </div>
          </Tarjeta>
        </div>
      ) : null}
      <ModalAsistenciaUsuario
        abierto={Boolean(modalAsistencia)}
        usuario={modalAsistencia}
        sesion={asistenciaSesion}
        onCerrar={() => {
          setModalAsistencia(null);
          setAsistenciaSesion(null);
        }}
      />
    </div>
  );
}

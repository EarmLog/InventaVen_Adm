"use client";

import { useCallback, useEffect, useState } from "react";
import { BarChart3, Bug, ClipboardList, LifeBuoy, RefreshCw, Save, ShoppingBag, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import Boton from "@/components/ui/Boton";
import Tarjeta from "@/components/ui/Tarjeta";
import Etiqueta from "@/components/ui/Etiqueta";
import Alerta from "@/components/ui/Alerta";
import Entrada from "@/components/ui/Entrada";
import { ajustarStockUsuarioAdmin, aplicarRecargaUsuarioAdmin, crearVentaUsuarioAdmin, crearSesionAsistenciaAdmin, guardarAsesoriaUsuarioAdmin, obtenerAsesoriaUsuarioAdmin, obtenerAsistenciaUsuarioAdmin, obtenerDebugUsuarioAdmin, obtenerResumenUsuarioAdmin } from "@/lib/api/admin";
import { formatearFechaHora, formatearNumero, formatearUsd, formatearVes } from "@/lib/utilidades/formato";

const SECCIONES = [
  { id: "resumen", etiqueta: "Resumen", Icono: BarChart3 },
  { id: "inventario", etiqueta: "Inventario", Icono: ClipboardList },
  { id: "ventas", etiqueta: "Ventas / POS", Icono: ShoppingBag },
  { id: "graficas", etiqueta: "Gráficas", Icono: TrendingUp },
  { id: "movimientos", etiqueta: "Movimientos", Icono: ClipboardList },
  { id: "debug", etiqueta: "Debug", Icono: Bug },
  { id: "asesoria", etiqueta: "Asesoría / Asistencia", Icono: LifeBuoy },
];

function Kpi({ etiqueta, valor, detalle }) {
  return (
    <div className="rounded-xl border border-[var(--borde)] bg-[var(--superficie-2)] p-3">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--texto-suave)]">{etiqueta}</p>
      <p className="mt-1 text-lg font-bold">{valor}</p>
      {detalle ? <p className="text-[10px] text-[var(--texto-tenue)]">{detalle}</p> : null}
    </div>
  );
}

export default function DashboardUsuarioReadOnly({ usuario, sesion }) {
  const idUsuario = usuario?.id;
  const [tab, setTab] = useState("resumen");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [resumenData, setResumenData] = useState(null);
  const [debugData, setDebugData] = useState(null);
  const [asesoria, setAsesoria] = useState({ asesorNombre: "", notasAdmin: "", actualizadoEn: null });
  const [asistencia, setAsistencia] = useState({ sesiones: [], aviso: "" });
  const [guardandoAsesoria, setGuardandoAsesoria] = useState(false);
  const [creandoSesion, setCreandoSesion] = useState(false);
  const [stocks, setStocks] = useState({});
  const [guardandoStock, setGuardandoStock] = useState(false);
  const [ventaProductoId, setVentaProductoId] = useState("");
  const [ventaCantidad, setVentaCantidad] = useState(1);
  const [ventaTotalUsd, setVentaTotalUsd] = useState(0);
  const [guardandoVenta, setGuardandoVenta] = useState(false);
  const [recargaMonto, setRecargaMonto] = useState(0);
  const [guardandoRecarga, setGuardandoRecarga] = useState(false);

  const cargar = useCallback(async () => {
    if (!idUsuario) return;
    setCargando(true);
    setError("");
    try {
      const [res, dbg, ase, asi] = await Promise.all([
        obtenerResumenUsuarioAdmin(idUsuario),
        obtenerDebugUsuarioAdmin(idUsuario),
        obtenerAsesoriaUsuarioAdmin(idUsuario),
        obtenerAsistenciaUsuarioAdmin(idUsuario),
      ]);
      setResumenData(res);
      setDebugData(dbg);
      setAsesoria(ase.asesoria || { asesorNombre: "", notasAdmin: "", actualizadoEn: null });
      setAsistencia({ sesiones: asi.sesiones || [], aviso: asi.aviso || "" });
    } catch (e) {
      setError(e.message || "No se pudo cargar el dashboard del usuario.");
    } finally {
      setCargando(false);
    }
  }, [idUsuario]);

  useEffect(() => {
    if (!idUsuario) return;
    setTab("resumen");
    cargar();
  }, [idUsuario, cargar]);

  async function guardarAsesoria() {
    if (!idUsuario) return;
    setGuardandoAsesoria(true);
    try {
      const r = await guardarAsesoriaUsuarioAdmin(idUsuario, asesoria);
      setAsesoria(r.asesoria);
      toast.success("Asesoría guardada.");
    } catch (e) {
      toast.error(e.message || "No se pudo guardar la asesoría.");
    } finally {
      setGuardandoAsesoria(false);
    }
  }

  async function crearSesion(modo) {
    if (!idUsuario) return;
    setCreandoSesion(true);
    try {
      const r = await crearSesionAsistenciaAdmin(idUsuario, { modo, observacion: modo === "solo_lectura" ? "Sesión de asistencia en modo solo lectura" : "Sesión de asistencia en vivo solicitada por admin" });
      setAsistencia((prev) => ({ ...prev, sesiones: r?.sesion ? [r.sesion, ...(prev.sesiones || [])] : prev.sesiones, aviso: r?.aviso || prev.aviso || "" }));
      toast.success("Sesión de asistencia creada.");
    } catch (e) {
      toast.error(e.message || "No se pudo crear la sesión.");
    } finally {
      setCreandoSesion(false);
    }
  }

  async function guardarStock(producto) {
    if (!idUsuario || !producto?.id) return;
    const stock = Number(stocks[producto.id] ?? producto.stock);
    setGuardandoStock(true);
    try {
      const r = await ajustarStockUsuarioAdmin(idUsuario, { productoId: producto.id, stock });
      toast.success("Stock actualizado.");
      await cargar();
    } catch (e) {
      toast.error(e.message || "No se pudo actualizar el stock.");
    } finally {
      setGuardandoStock(false);
    }
  }

  async function registrarVenta() {
    if (!idUsuario) return;
    const productos = resumen?.topProductos || [];
    const producto = productos.find((p) => p.nombre === ventaProductoId) || productos[0];
    if (!producto) {
      toast.error("No hay productos disponibles para registrar la venta.");
      return;
    }
    const cantidad = Math.max(1, Number(ventaCantidad) || 1);
    const totalUsd = Number(ventaTotalUsd) || 0;
    setGuardandoVenta(true);
    try {
      const r = await crearVentaUsuarioAdmin(idUsuario, {
        venta: {
          items: [{ productoId: producto.id, nombreProducto: producto.nombre, cantidad, subtotalUsd: totalUsd }],
          totalUsd,
          totalVes: 0,
          tipoPago: "efectivo",
          estado: "completada",
          clienteNombre: "Soporte",
        },
      });
      toast.success("Venta registrada.");
      await cargar();
    } catch (e) {
      toast.error(e.message || "No se pudo registrar la venta.");
    } finally {
      setGuardandoVenta(false);
    }
  }

  async function aplicarRecarga() {
    if (!idUsuario) return;
    if (!Number.isFinite(recargaMonto) || recargaMonto <= 0) {
      toast.error("El monto de la recarga debe ser mayor a cero.");
      return;
    }
    setGuardandoRecarga(true);
    try {
      const r = await aplicarRecargaUsuarioAdmin(idUsuario, {
        recarga: { monto: recargaMonto, estado: "aplicada" },
      });
      toast.success("Recarga aplicada.");
      await cargar();
    } catch (e) {
      toast.error(e.message || "No se pudo aplicar la recarga.");
    } finally {
      setGuardandoRecarga(false);
    }
  }

  const resumen = resumenData?.resumen;
  const copia = resumenData?.copia;
  const debug = debugData;

  return (
    <div className="space-y-4">
      {error ? <Alerta tipo="error">{error}</Alerta> : null}
      {resumenData?.mensaje ? <Alerta tipo="advertencia">{resumenData.mensaje}</Alerta> : null}

      <div className="flex items-center gap-2 rounded-xl border border-[var(--borde)] bg-[var(--superficie-2)] px-3 py-2">
        <LifeBuoy className="h-4 w-4 text-[var(--primario)]" />
        <p className="text-xs text-[var(--texto-suave)]">
          Asistencia <Etiqueta variante="info">solo lectura</Etiqueta> {sesion?.codigo ? <Etiqueta variante="neutra">Sesión {sesion.codigo}</Etiqueta> : null}
          {copia ? <Etiqueta variante="exito">Copia: {formatearFechaHora(copia.fecha || copia.creadoEn)}</Etiqueta> : null}
        </p>
        <Boton variante="secundario" tamano="sm" onClick={cargar} cargando={cargando} className="ml-auto">
          <RefreshCw className="h-3.5 w-3.5" /> Actualizar
        </Boton>
      </div>

      <div className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)]">
        <div className="flex gap-2 overflow-x-auto lg:flex-col lg:flex-nowrap">
          {SECCIONES.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => setTab(sec.id)}
              className={[
                "flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition lg:w-full",
                tab === sec.id
                  ? "border-[var(--primario)] bg-[var(--primario-suave)] text-[var(--primario-fuerte)]"
                  : "border-[var(--borde)] bg-[var(--superficie)] text-[var(--texto-suave)] hover:bg-[var(--superficie-2)]",
              ].join(" ")}
            >
              <sec.Icono className="h-4 w-4" />
              {sec.etiqueta}
            </button>
          ))}
        </div>

        <div className="min-w-0 space-y-4">
          {tab === "resumen" ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Kpi etiqueta="Productos" valor={formatearNumero(resumen?.conteos?.productos)} detalle={`${formatearNumero(resumen?.conteos?.stockBajo)} con stock bajo`} />
                <Kpi etiqueta="Ventas válidas" valor={formatearNumero(resumen?.conteos?.ventasValidas)} detalle={`${formatearNumero(resumen?.conteos?.ventas)} registros totales`} />
                <Kpi etiqueta="Total USD" valor={formatearUsd(resumen?.totales?.ventasUsd)} detalle={`Ticket promedio ${formatearUsd(resumen?.totales?.ticketPromedioUsd)}`} />
                <Kpi etiqueta="Total VES" valor={formatearVes(resumen?.totales?.ventasVes)} detalle={`Movimientos: ${formatearNumero(resumen?.conteos?.movimientos)}`} />
              </div>
              <Tarjeta className="p-4">
                <p className="text-sm font-semibold">Últimas ventas</p>
                <div className="mt-3 overflow-x-auto">
                  <table className="tabla-base min-w-[700px]">
                    <thead><tr><th>Código</th><th>Fecha</th><th>Pago</th><th>Estado</th><th>Total USD</th><th>Total VES</th></tr></thead>
                    <tbody>
                      {(resumen?.ultimasVentas || []).slice(0, 12).map((v) => (
                        <tr key={v.id}>
                          <td>{v.codigo || v.numeroFactura || "—"}</td>
                          <td>{formatearFechaHora(v.fecha)}</td>
                          <td>{v.tipoPago || "—"}</td>
                          <td>{v.estado || "completada"}</td>
                          <td>{formatearUsd(v.totalUsd)}</td>
                          <td>{formatearVes(v.totalVes)}</td>
                        </tr>
                      ))}
                      {!resumen?.ultimasVentas?.length ? <tr><td colSpan={6} className="py-6 text-center text-[var(--texto-suave)]">Sin ventas.</td></tr> : null}
                    </tbody>
                  </table>
                </div>
              </Tarjeta>
              <Tarjeta className="p-4">
                <p className="text-sm font-semibold">Aplicar recarga (soporte)</p>
                <p className="mt-1 text-xs text-[var(--texto-suave)]">Registra una recarga directa sobre los datos del usuario.</p>
                <div className="mt-3 flex flex-wrap items-end gap-2">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-[var(--texto-suave)]">Monto USD</span>
                    <input type="number" min={0} step="0.01" value={recargaMonto} onChange={(e) => setRecargaMonto(Number(e.target.value))} className="w-full rounded-lg border border-[var(--borde)] bg-[var(--superficie)] px-2 py-2 text-xs" />
                  </label>
                  <Boton onClick={aplicarRecarga} cargando={guardandoRecarga}><RefreshCw className="h-4 w-4" />Aplicar recarga</Boton>
                </div>
              </Tarjeta>
            </>
          ) : null}

          {tab === "inventario" ? (
            <Tarjeta className="p-4">
              <p className="text-sm font-semibold">Inventario (snapshot)</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <Kpi etiqueta="Productos" valor={formatearNumero(resumen?.conteos?.productos)} detalle={`${formatearNumero(resumen?.conteos?.productosActivos)} activos`} />
                <Kpi etiqueta="Stock bajo" valor={formatearNumero(resumen?.conteos?.stockBajo)} detalle="Productos bajo mínimo" />
                <Kpi etiqueta="Valor estimado" valor={formatearUsd(resumen?.totales?.valorInventarioUsd || 0)} detalle="Basado en última copia" />
              </div>
              <div className="mt-3 overflow-x-auto">
                <table className="tabla-base min-w-[700px]">
                  <thead><tr><th>Producto</th><th>SKU</th><th>Stock</th><th>Mínimo</th><th>Compra USD</th><th>Venta USD</th></tr></thead>
                  <tbody>
                    {(resumen?.productosStockBajo || []).map((p) => (
                      <tr key={p.id || p.sku}>
                        <td>{p.nombre}</td>
                        <td>{p.sku || "—"}</td>
                        <td className="font-semibold text-[var(--peligro)]">{formatearNumero(p.stock)}</td>
                        <td>{formatearNumero(p.stockMinimo)}</td>
                        <td>{formatearUsd(p.precioCompraUsd || 0)}</td>
                        <td>{formatearUsd(p.precioVentaUsd || 0)}</td>
                      </tr>
                    ))}
                    {!resumen?.productosStockBajo?.length ? <tr><td colSpan={6} className="py-6 text-center text-[var(--texto-suave)]">Sin productos con stock bajo.</td></tr> : null}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 rounded-xl border border-[var(--borde)] bg-[var(--superficie-2)] p-3">
                <p className="text-sm font-semibold">Ajuste de stock (operacion directa)</p>
                <p className="mt-1 text-xs text-[var(--texto-suave)]">Modifica el stock directamente sobre los datos del usuario.</p>
                <div className="mt-3 space-y-2">
                  {(resumen?.productosStockBajo || []).map((p) => (
                    <div key={p.id} className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate text-xs font-medium">{p.nombre}</span>
                      <input
                        type="number"
                        min={0}
                        value={stocks[p.id] ?? p.stock}
                        onChange={(e) => setStocks((prev) => ({ ...prev, [p.id]: Number(e.target.value) }))}
                        className="w-24 rounded-lg border border-[var(--borde)] bg-[var(--superficie)] px-2 py-2 text-xs"
                      />
                      <Boton onClick={() => guardarStock(p)} cargando={guardandoStock}>Guardar</Boton>
                    </div>
                  ))}
                  {!resumen?.productosStockBajo?.length ? <p className="py-4 text-center text-xs text-[var(--texto-suave)]">Sin productos con stock bajo.</p> : null}
                </div>
              </div>
            </Tarjeta>
          ) : null}

          {tab === "ventas" ? (
            <>
              <Tarjeta className="p-4">
              <p className="text-sm font-semibold">Ventas / POS (snapshot)</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <Kpi etiqueta="Ventas válidas" valor={formatearNumero(resumen?.conteos?.ventasValidas)} detalle={`${formatearNumero(resumen?.conteos?.ventas)} registros totalos`} />
                <Kpi etiqueta="Total USD" valor={formatearUsd(resumen?.totales?.ventasUsd)} detalle={`Ticket promedio ${formatearUsd(resumen?.totales?.ticketPromedioUsd)}`} />
                <Kpi etiqueta="Total VES" valor={formatearVes(resumen?.totales?.ventasVes)} detalle={`Total ventas: ${formatearUsd(resumen?.totales?.ventasUsd + resumen?.totales?.ventasVes)}`} />
              </div>
              <div className="mt-3">
                <p className="text-xs font-semibold text-[var(--texto-suave)]">Top productos</p>
                <div className="mt-2 space-y-2">
                  {(resumen?.topProductos || []).slice(0, 8).map((p) => (
                    <div key={p.nombre} className="flex items-center justify-between rounded-lg border border-[var(--borde)] bg-[var(--superficie-2)] px-3 py-2 text-xs">
                      <span className="font-medium">{p.nombre}</span>
                      <span className="font-semibold">{formatearNumero(p.cantidad)} und. · {formatearUsd(p.totalUsd)}</span>
                    </div>
                  ))}
                  {!resumen?.topProductos?.length ? <p className="py-4 text-center text-xs text-[var(--texto-suave)]">Sin ventas registradas.</p> : null}
                </div>
              </div>
            </Tarjeta>
            <>
            <Tarjeta className="p-4">
              <p className="text-sm font-semibold">Registrar venta (soporte)</p>
              <p className="mt-1 text-xs text-[var(--texto-suave)]">Crea una venta directa sobre los datos del usuario.</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-[var(--texto-suave)]">Producto</span>
                  <select className="w-full rounded-lg border border-[var(--borde)] bg-[var(--superficie)] px-2 py-2 text-xs" value={ventaProductoId} onChange={(e) => setVentaProductoId(e.target.value)}>
                    {(resumen?.topProductos || []).map((p) => (
                      <option key={p.nombre} value={p.nombre}>{p.nombre}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-[var(--texto-suave)]">Cantidad</span>
                  <input type="number" min={1} value={ventaCantidad} onChange={(e) => setVentaCantidad(Number(e.target.value))} className="w-full rounded-lg border border-[var(--borde)] bg-[var(--superficie)] px-2 py-2 text-xs" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-[var(--texto-suave)]">Total USD</span>
                  <input type="number" min={0} step="0.01" value={ventaTotalUsd} onChange={(e) => setVentaTotalUsd(Number(e.target.value))} className="w-full rounded-lg border border-[var(--borde)] bg-[var(--superficie)] px-2 py-2 text-xs" />
                </label>
              </div>
              <div className="mt-3 flex justify-end">
                <Boton onClick={registrarVenta} cargando={guardandoVenta}><ShoppingBag className="h-4 w-4" />Registrar venta</Boton>
              </div>
              </Tarjeta>
            </>
          ) : null}

          {tab === "graficas" ? (
            <Tarjeta className="p-4">
              <p className="text-sm font-semibold">Gráficas (snapshot)</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-[var(--borde)] bg-[var(--superficie-2)] p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--texto-suave)]">Ventas por día (30 días)</p>
                  <div className="mt-2 max-h-56 overflow-y-auto">
                    {(resumen?.ventasPorDia || []).map((d) => (
                      <div key={d.fecha} className="flex items-center justify-between rounded-lg border border-[var(--borde)] bg-[var(--superficie)] px-3 py-2 text-xs">
                        <span>{d.fecha}</span>
                        <span className="font-semibold">{formatearUsd(d.totalUsd)} · {formatearNumero(d.cantidad)} ventas</span>
                      </div>
                    ))}
                    {!resumen?.ventasPorDia?.length ? <p className="py-4 text-center text-xs text-[var(--texto-suave)]">Sin datos.</p> : null}
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--borde)] bg-[var(--superficie-2)] p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--texto-suave)]">Ventas por método</p>
                  <div className="mt-2 space-y-2">
                    {(resumen?.ventasPorMetodo || []).map((m) => (
                      <div key={m.metodo} className="flex items-center justify-between rounded-lg border border-[var(--borde)] bg-[var(--superficie)] px-3 py-2 text-xs">
                        <span className="font-medium">{m.metodo}</span>
                        <span className="font-semibold">{formatearNumero(m.cantidad)} ventas</span>
                      </div>
                    ))}
                    {!resumen?.ventasPorMetodo?.length ? <p className="py-4 text-center text-xs text-[var(--texto-suave)]">Sin datos.</p> : null}
                  </div>
                </div>
              </div>
            </Tarjeta>
          ) : null}

          {tab === "movimientos" ? (
            <Tarjeta className="p-4">
              <p className="text-sm font-semibold">Movimientos (snapshot)</p>
              <div className="mt-3 overflow-x-auto">
                <table className="tabla-base min-w-[800px]">
                  <thead><tr><th>Fecha</th><th>Tipo</th><th>Producto</th><th>Cantidad</th><th>Antes</th><th>Después</th><th>Motivo</th></tr></thead>
                  <tbody>
                    {(resumen?.ultimosMovimientos || []).map((m) => (
                      <tr key={m.id}>
                        <td>{formatearFechaHora(m.fecha)}</td>
                        <td>{m.tipo || "—"}</td>
                        <td>{m.productoNombre || "—"}</td>
                        <td className="font-semibold">{formatearNumero(m.cantidad)}</td>
                        <td>{formatearNumero(m.stockAntes)}</td>
                        <td>{formatearNumero(m.stockDespues)}</td>
                        <td>{m.motivo || "—"}</td>
                      </tr>
                    ))}
                    {!resumen?.ultimosMovimientos?.length ? <tr><td colSpan={7} className="py-6 text-center text-[var(--texto-suave)]">Sin movimientos.</td></tr> : null}
                  </tbody>
                </table>
              </div>
            </Tarjeta>
          ) : null}

          {tab === "debug" ? (
            <Tarjeta className="p-4">
              <p className="text-sm font-semibold">Debug</p>
              {debug?.errorReportes ? <Alerta tipo="advertencia">Reportes: {debug.errorReportes}</Alerta> : null}
              <div className="mt-3 space-y-2">
                {(debug?.reportes || []).map((r) => (
                  <div key={r.id} className="rounded-xl border border-[var(--borde)] bg-[var(--superficie-2)] p-3">
                    <p className="text-xs font-semibold">{formatearFechaHora(r.creadoEn)} · {r.categoria}</p>
                    <p className="mt-1 text-xs text-[var(--texto)]">{r.descripcion || "Sin descripción"}</p>
                  </div>
                ))}
                {!debug?.reportes?.length ? <p className="text-sm text-[var(--texto-suave)]">Sin reportes.</p> : null}
              </div>
            </Tarjeta>
          ) : null}

          {tab === "asesoria" ? (
            <Tarjeta className="p-4">
              <p className="text-sm font-semibold">Asesoría / notas</p>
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
                  <textarea className="campo min-h-28 w-full" value={asesoria.notasAdmin || ""} onChange={(e) => setAsesoria((p) => ({ ...p, notasAdmin: e.target.value }))} placeholder="Ej: cliente atendido por María, revisar módulo de impresiones..." />
                </label>
              </div>
              <div className="mt-3 flex justify-end">
                <Boton onClick={guardarAsesoria} cargando={guardandoAsesoria}>
                  <Save className="h-4 w-4" /> Guardar asesoría
                </Boton>
              </div>
            </Tarjeta>
          ) : null}
        </div>
      </div>
    </div>
  );
}

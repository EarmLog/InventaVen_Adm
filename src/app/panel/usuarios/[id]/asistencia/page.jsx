"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2, RefreshCw, ShieldAlert } from "lucide-react";
import Tarjeta from "@/components/ui/Tarjeta";
import Boton from "@/components/ui/Boton";
import Etiqueta from "@/components/ui/Etiqueta";
import Alerta from "@/components/ui/Alerta";
import { obtenerResumenUsuarioAdmin } from "@/lib/api/admin";
import { formatearFechaHora, formatearNumero, formatearUsd, formatearVes } from "@/lib/utilidades/formato";

function PaginaAsistenciaUsuarioContenido() {
  const params = useParams();
  const search = useSearchParams();
  const id = params?.id;
  const sesion = search?.get("sesion") || "";
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);

  const cargar = useCallback(async () => {
    if (!id) return;
    setCargando(true);
    setError("");
    try {
      const r = await obtenerResumenUsuarioAdmin(id);
      setData(r);
    } catch (e) {
      setError(e.message || "No se pudo cargar la vista de asistencia.");
    } finally {
      setCargando(false);
    }
  }, [id]);

  useEffect(() => { cargar(); }, [cargar]);

  const usuario = data?.usuario;
  const resumen = data?.resumen;
  const copia = data?.copia;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link href={`/panel/usuarios/${id}`} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--texto-suave)] hover:text-[var(--texto)]">
            <ArrowLeft className="h-3.5 w-3.5" /> Volver al detalle
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">Asistencia · {usuario?.nombreNegocio || "Usuario"}</h1>
          <p className="mt-1 text-sm text-[var(--texto-suave)]">Vista aislada de solo lectura. No modifica datos del usuario ni mezcla inventarios.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Etiqueta variante="info">Solo lectura</Etiqueta>
            {sesion ? <Etiqueta variante="neutra">Sesión: {sesion}</Etiqueta> : null}
            {copia ? <Etiqueta variante="exito">Copia: {formatearFechaHora(copia.fecha || copia.creadoEn)}</Etiqueta> : <Etiqueta variante="advertencia">Sin copia</Etiqueta>}
          </div>
        </div>
        <Boton variante="secundario" onClick={cargar} cargando={cargando}><RefreshCw className="h-4 w-4" />Actualizar</Boton>
      </div>

      <Alerta tipo="advertencia">
        <div className="flex items-start gap-2">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Esta pantalla muestra la última copia sincronizada del usuario. Sirve para asistir/diagnosticar. No ejecuta acciones sobre su base local ni sobre su inventario.</span>
        </div>
      </Alerta>

      {error ? <Alerta tipo="error">{error}</Alerta> : null}
      {cargando && !data ? <Tarjeta><div className="flex items-center justify-center gap-2 py-10 text-sm text-[var(--texto-suave)]"><Loader2 className="h-4 w-4 animate-spin" />Cargando snapshot...</div></Tarjeta> : null}

      {resumen ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Tarjeta className="p-4"><p className="text-[10px] font-semibold uppercase text-[var(--texto-suave)]">Productos</p><p className="mt-1 text-xl font-bold">{formatearNumero(resumen.conteos.productos)}</p></Tarjeta>
            <Tarjeta className="p-4"><p className="text-[10px] font-semibold uppercase text-[var(--texto-suave)]">Ventas válidas</p><p className="mt-1 text-xl font-bold">{formatearNumero(resumen.conteos.ventasValidas)}</p></Tarjeta>
            <Tarjeta className="p-4"><p className="text-[10px] font-semibold uppercase text-[var(--texto-suave)]">Total USD</p><p className="mt-1 text-xl font-bold">{formatearUsd(resumen.totales.ventasUsd)}</p></Tarjeta>
            <Tarjeta className="p-4"><p className="text-[10px] font-semibold uppercase text-[var(--texto-suave)]">Total VES</p><p className="mt-1 text-xl font-bold">{formatearVes(resumen.totales.ventasVes)}</p></Tarjeta>
          </div>

          <Tarjeta className="p-4">
            <p className="text-sm font-semibold">Últimas ventas (snapshot)</p>
            <div className="mt-3 overflow-x-auto">
              <table className="tabla-base min-w-[800px]">
                <thead><tr><th>Código</th><th>Fecha</th><th>Estado</th><th>Pago</th><th>Total USD</th><th>Total VES</th></tr></thead>
                <tbody>
                  {(resumen.ultimasVentas || []).slice(0, 20).map((v) => (
                    <tr key={v.id}><td>{v.codigo || v.numeroFactura || "—"}</td><td>{formatearFechaHora(v.fecha)}</td><td>{v.estado || "completada"}</td><td>{v.tipoPago || "—"}</td><td>{formatearUsd(v.totalUsd)}</td><td>{formatearVes(v.totalVes)}</td></tr>
                  ))}
                  {!resumen.ultimasVentas?.length ? <tr><td colSpan={6} className="py-6 text-center text-[var(--texto-suave)]">Sin ventas.</td></tr> : null}
                </tbody>
              </table>
            </div>
          </Tarjeta>

          <Tarjeta className="p-4">
            <p className="text-sm font-semibold">Últimos movimientos (snapshot)</p>
            <div className="mt-3 overflow-x-auto">
              <table className="tabla-base min-w-[900px]">
                <thead><tr><th>Fecha</th><th>Tipo</th><th>Producto</th><th>Cantidad</th><th>Antes</th><th>Después</th><th>Motivo</th></tr></thead>
                <tbody>
                  {(resumen.ultimosMovimientos || []).slice(0, 25).map((m) => (
                    <tr key={m.id}><td>{formatearFechaHora(m.fecha)}</td><td>{m.tipo}</td><td>{m.productoNombre || "—"}</td><td>{formatearNumero(m.cantidad)}</td><td>{formatearNumero(m.stockAntes)}</td><td>{formatearNumero(m.stockDespues)}</td><td>{m.motivo || "—"}</td></tr>
                  ))}
                  {!resumen.ultimosMovimientos?.length ? <tr><td colSpan={7} className="py-6 text-center text-[var(--texto-suave)]">Sin movimientos.</td></tr> : null}
                </tbody>
              </table>
            </div>
          </Tarjeta>
        </>
      ) : null}
    </div>
  );
}

export default function PaginaAsistencia() {
  return (
    <Suspense fallback={<Tarjeta><div className="flex items-center justify-center gap-2 py-10 text-sm text-[var(--texto-suave)]"><Loader2 className="h-4 w-4 animate-spin" />Cargando vista de asistencia...</div></Tarjeta>}>
      <PaginaAsistenciaUsuarioContenido />
    </Suspense>
  );
}

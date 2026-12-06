"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2, ShieldAlert } from "lucide-react";
import Tarjeta from "@/components/ui/Tarjeta";
import Alerta from "@/components/ui/Alerta";
import DashboardUsuarioReadOnly from "@/components/modules/admin/DashboardUsuarioReadOnly";
import { obtenerResumenUsuarioAdmin } from "@/lib/api/admin";

function PaginaAsistenciaUsuarioContenido() {
  const params = useParams();
  const search = useSearchParams();
  const id = params?.id;
  const sesion = search?.get("sesion") || "";
  const [usuario, setUsuario] = useState(null);

  useEffect(() => {
    if (!id) return;
    let activo = true;
    obtenerResumenUsuarioAdmin(id)
      .then((r) => { if (activo) setUsuario(r?.usuario || null); })
      .catch(() => {});
    return () => { activo = false; };
  }, [id]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link href={`/panel/usuarios/${id}`} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--texto-suave)] hover:text-[var(--texto)]">
            <ArrowLeft className="h-3.5 w-3.5" /> Volver al detalle
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">Asistencia · {usuario?.nombreNegocio || "Usuario"}</h1>
          <p className="mt-1 text-sm text-[var(--texto-suave)]">Vista aislada de solo lectura. No modifica datos del usuario ni mezcla inventarios.</p>
        </div>
      </div>

      <Alerta tipo="advertencia">
        <div className="flex items-start gap-2">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Esta pantalla muestra la última copia sincronizada del usuario. Sirve para asistir/diagnosticar. No ejecuta acciones sobre su base local ni sobre su inventario.</span>
        </div>
      </Alerta>

      {usuario ? (
        <DashboardUsuarioReadOnly usuario={usuario} sesion={sesion} />
      ) : (
        <Tarjeta>
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-[var(--texto-suave)]">
            <Loader2 className="h-4 w-4 animate-spin" />Cargando usuario...
          </div>
        </Tarjeta>
      )}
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

"use client";

import Modal from "@/components/ui/Modal";
import DashboardUsuarioReadOnly from "@/components/modules/admin/DashboardUsuarioReadOnly";

export default function ModalAsistenciaUsuario({ abierto, usuario, sesion, onCerrar }) {
  return (
    <Modal
      abierto={abierto}
      onCerrar={onCerrar}
      titulo={`Asistencia · ${usuario?.nombreNegocio || "Usuario"}`}
      descripcion={`Vista ${sesion ? `de la sesión ${sesion}` : "de solo lectura"} del dashboard del usuario.`}
      ancho="xl"
      bloqueado={false}
    >
      <DashboardUsuarioReadOnly usuario={usuario} sesion={sesion} />
    </Modal>
  );
}

function n(v) { const x = Number(v); return Number.isFinite(x) ? x : 0; }
function fecha(v) { const t = new Date(v).getTime(); return Number.isFinite(t) ? t : 0; }

export function resumirSnapshot(datos) {
  const productos = Array.isArray(datos?.productos) ? datos.productos : [];
  const ventas = Array.isArray(datos?.ventas) ? datos.ventas : [];
  const movimientos = Array.isArray(datos?.movimientos) ? datos.movimientos : [];
  const recargas = Array.isArray(datos?.recargas) ? datos.recargas : [];
  const impresiones = Array.isArray(datos?.impresiones) ? datos.impresiones : [];
  const deudas = Array.isArray(datos?.deudas) ? datos.deudas : [];
  const abonos = Array.isArray(datos?.abonos) ? datos.abonos : [];

  const ventasValidas = ventas.filter((v) => v?.estado !== "cancelada");
  const totalVentasUsd = ventasValidas.reduce((a, v) => a + n(v.totalUsd), 0);
  const totalVentasVes = ventasValidas.reduce((a, v) => a + n(v.totalVes), 0);
  const stockBajo = productos.filter((p) => n(p.stock) <= n(p.stockMinimo) && p?.activo !== false);

  const ventasPorDiaMap = new Map();
  for (const v of ventasValidas) {
    const d = String(v.fecha || "").slice(0, 10) || "sin-fecha";
    const prev = ventasPorDiaMap.get(d) || { fecha: d, cantidad: 0, totalUsd: 0, totalVes: 0 };
    prev.cantidad += 1;
    prev.totalUsd += n(v.totalUsd);
    prev.totalVes += n(v.totalVes);
    ventasPorDiaMap.set(d, prev);
  }
  const ventasPorDia = [...ventasPorDiaMap.values()].sort((a, b) => a.fecha.localeCompare(b.fecha)).slice(-30);

  const metodosMap = new Map();
  for (const v of ventasValidas) {
    const k = v.tipoPago || "otro";
    metodosMap.set(k, (metodosMap.get(k) || 0) + 1);
  }
  const ventasPorMetodo = [...metodosMap.entries()].map(([metodo, cantidad]) => ({ metodo, cantidad }));

  const productoMap = new Map(productos.map((p) => [p.id, p]));
  const categoriaMap = new Map();
  for (const v of ventasValidas) {
    for (const item of (v.items || [])) {
      const p = productoMap.get(item.productoId);
      const cat = p?.categoria || "Sin categoría";
      const prev = categoriaMap.get(cat) || { categoria: cat, totalUsd: 0, cantidad: 0 };
      prev.totalUsd += n(item.subtotalUsd);
      prev.cantidad += n(item.cantidad);
      categoriaMap.set(cat, prev);
    }
  }
  const ventasPorCategoria = [...categoriaMap.values()].sort((a, b) => b.totalUsd - a.totalUsd).slice(0, 10);

  const topMap = new Map();
  for (const v of ventasValidas) {
    for (const item of (v.items || [])) {
      const key = item.productoId || item.nombreProducto || "desconocido";
      const prev = topMap.get(key) || { nombre: item.nombreProducto || "Producto", cantidad: 0, totalUsd: 0 };
      prev.cantidad += n(item.cantidad);
      prev.totalUsd += n(item.subtotalUsd);
      topMap.set(key, prev);
    }
  }
  const topProductos = [...topMap.values()].sort((a, b) => b.cantidad - a.cantidad).slice(0, 10);

  const ultimasVentas = [...ventas].sort((a, b) => fecha(b.fecha) - fecha(a.fecha)).slice(0, 30).map((v) => ({
    id: v.id, codigo: v.codigo, numeroFactura: v.numeroFactura, fecha: v.fecha, estado: v.estado,
    tipoPago: v.tipoPago, totalUsd: n(v.totalUsd), totalVes: n(v.totalVes), clienteNombre: v.clienteNombre || "",
    items: (v.items || []).length,
  }));
  const ultimosMovimientos = [...movimientos].sort((a, b) => fecha(b.fecha) - fecha(a.fecha)).slice(0, 50).map((m) => ({
    id: m.id, fecha: m.fecha, tipo: m.tipo, motivo: m.motivo || "", productoNombre: m.productoNombre || m.nombreProducto || "",
    cantidad: n(m.cantidad), stockAntes: n(m.stockAntes), stockDespues: n(m.stockDespues), usuarioNombre: m.usuarioNombre || "",
  }));

  return {
    conteos: {
      productos: productos.length,
      productosActivos: productos.filter((p) => p?.activo !== false).length,
      stockBajo: stockBajo.length,
      ventas: ventas.length,
      ventasValidas: ventasValidas.length,
      movimientos: movimientos.length,
      clientes: (Array.isArray(datos?.clientes) ? datos.clientes : []).length,
      deudas: deudas.length,
      abonos: abonos.length,
      recargas: recargas.length,
      impresiones: impresiones.length,
    },
    totales: {
      ventasUsd: totalVentasUsd,
      ventasVes: totalVentasVes,
      ticketPromedioUsd: ventasValidas.length ? totalVentasUsd / ventasValidas.length : 0,
    },
    productosStockBajo: stockBajo.slice(0, 15).map((p) => ({ id: p.id, nombre: p.nombre, sku: p.sku, stock: n(p.stock), stockMinimo: n(p.stockMinimo) })),
    ventasPorDia,
    ventasPorMetodo,
    ventasPorCategoria,
    topProductos,
    ultimasVentas,
    ultimosMovimientos,
    exportadoEn: datos?.exportadoEn || null,
    sincronizadoEn: datos?.sincronizadoEn || null,
  };
}

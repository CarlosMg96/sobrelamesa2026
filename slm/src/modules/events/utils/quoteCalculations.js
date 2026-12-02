export const IVA_RATE = 0.16;
export const IVA_DIVISOR = 1 + IVA_RATE;
export const DEPOSIT_RATE = 0.35;
export const SERVICES_CATEGORY_ID = 41;

/**
 * Determina si una fila de la cotización corresponde a un producto activo (no eliminado ni sección/nota).
 */
export function isActiveProductItem(item) {
  if (!item) return false;
  const isDeleted = item.row_status === 'deleted' || item.row_status === 'cancelled';
  if (isDeleted) return false;
  return item.type === 'product' || !item.type;
}

/**
 * Determina si un producto pertenece a la categoría SERVICIOS (excluida del cálculo de depósito en garantía).
 */
export function isServiceProduct(item) {
  if (!item) return false;
  const catName = String(item.categoria || '').trim().toUpperCase();
  const catId = Number(item.categoria_producto_id || 0);
  return catName === 'SERVICIOS' || catId === SERVICES_CATEGORY_ID;
}

/**
 * Calcula los montos de una sola partida (producto).
 */
export function calculateItemAmounts(item = {}, { showSinIva = false } = {}) {
  const qty = Number(item.cantidad) || 0;
  const rawPrice = Number(item.precio_producto ?? item.precio_renta) || 0;
  const unitPrice = showSinIva ? rawPrice / IVA_DIVISOR : rawPrice;
  const days = Number(item.dias) || 1;
  const disc = Number(item.descuento) || 0;

  const gross = qty * unitPrice * days;
  const net = disc > 0 ? gross * (1 - disc / 100) : gross;

  return {
    qty,
    rawPrice,
    unitPrice,
    days,
    disc,
    gross,
    net,
  };
}

/**
 * Motor centralizado de cálculos financieros de una cotización.
 * Única fuente de verdad para editor, resumen financiero, modales de detalle y vistas de cotización.
 */
export function calculateQuoteTotals({
  items = [],
  descuento = 0,
  deposito = 0,
  lavado_desinfeccion = 0,
  descuento_lavado = 0,
} = {}) {
  const activeProducts = (items || []).filter(isActiveProductItem);

  let totalRental = 0;
  let totalRentalGross = 0;
  let costoServicios = 0;

  activeProducts.forEach((prod) => {
    const { qty, rawPrice, disc, gross, net } = calculateItemAmounts(prod);
    // Si la partida ya trae un subtotal explícito (ej. edición en vivo), mantener coherencia con la fórmula
    const itemNet = Number.isFinite(Number(prod.subtotal)) && prod.precio_producto === undefined
      ? Number(prod.subtotal)
      : net;

    if (isServiceProduct(prod)) {
      const srvGross = qty * rawPrice;
      costoServicios += disc > 0 ? srvGross * (1 - disc / 100) : srvGross;
    }

    totalRental += itemNet;
    totalRentalGross += gross || itemNet;
  });

  // Descuento general del evento
  const discountPct = Number(descuento) || 0;
  const discountAmount = discountPct > 0 ? totalRental * (discountPct / 100) : 0;
  const costQuotationNet = Math.max(0, totalRental - discountAmount);

  // Desglose de IVA (16% incluido en los precios de lista)
  const subtotalSinIva = costQuotationNet / IVA_DIVISOR;
  const ivaAmount = costQuotationNet - subtotalSinIva;

  // Costo de lavado y desinfección
  const washAmount = Number(lavado_desinfeccion) || 0;
  const washDiscountPct = Number(descuento_lavado) || 0;
  const washNet = Math.max(0, washAmount * (1 - washDiscountPct / 100));

  // Depósito en garantía (35% sobre renta bruta excluyendo servicios)
  const hasDeposit = Number(deposito) === 1;
  const depositAmount = hasDeposit
    ? Math.max(0, totalRentalGross - costoServicios) * DEPOSIT_RATE
    : 0;

  // Totales finales
  const grandTotal = costQuotationNet + washNet;
  const totalConIva = costQuotationNet + washNet + depositAmount;
  const totalSinIva = subtotalSinIva + washNet + depositAmount;

  return {
    activeProducts,
    itemsCount: activeProducts.length,
    totalRental,
    totalRentalGross,
    costoServicios,
    discountPct,
    discountAmount,
    costQuotationNet,
    subtotal: costQuotationNet,
    subtotalSinIva,
    ivaAmount,
    washAmount,
    washDiscountPct,
    washNet,
    hasDeposit,
    depositAmount,
    grandTotal,
    totalConIva,
    totalSinIva,
  };
}

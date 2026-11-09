import { useState, useEffect, useMemo } from 'react';
import {
  History,
  Search,
  ChevronRight,
  Printer,
  RotateCcw,
  XCircle,
  Check,
  CreditCard,
  Banknote,
  ArrowLeftRight,
  User,
  Calendar,
  AlertCircle,
  Users,
  Store,
} from 'lucide-react';
import { cn } from '@/utils/cn';
import { Card, Button, Badge, Input, Select, EmptyState, Modal } from '@/components/ui';
import { PageHeader } from '@/layout/PageHeader';
import { formatCurrency } from '@/utils/format';
import { db, stockTotalProducto } from '@/db';
import type { Venta } from '@/db';
import { usePDV } from '@/contexts/PuntoDeVentaContext';
import { toast } from '@/utils/toast';
import { registrarLog } from '@/utils/logger';
import TicketPreview from '@/components/TicketPreview';

type EstadoVenta = 'completada' | 'cancelada' | 'devuelta' | 'error';

const estadoConfig: Record<
  EstadoVenta,
  { label: string; variant: 'success' | 'danger' | 'warning' | 'default' }
> = {
  completada: { label: 'Completada', variant: 'success' },
  cancelada: { label: 'Cancelada', variant: 'danger' },
  devuelta: { label: 'Devuelta', variant: 'warning' },
  error: { label: 'Error', variant: 'danger' },
};

const metodoIcon: Record<string, typeof CreditCard> = {
  efectivo: Banknote,
  tarjeta: CreditCard,
  transferencia: ArrowLeftRight,
  fiado: Users,
};

export function HistorialVentas() {
  const { pdvActivo, modoTodos } = usePDV();

  const [ventas, setVentas] = useState<Venta[]>([]);
  const [cargando, setCargando] = useState(true);

  const [search, setSearch] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<string>('todos');
  const [filtroMetodo, setFiltroMetodo] = useState<string>('todos');
  const [filtroVendedor, setFiltroVendedor] = useState<string>('todos');

  const [ventaExpandida, setVentaExpandida] = useState<number | null>(null);
  const [ventaTicket, setVentaTicket] = useState<Venta | null>(null);

  // Modal cancelar
  const [modalCancelar, setModalCancelar] = useState<{ venta: Venta } | null>(null);
  const [razonCancelacion, setRazonCancelacion] = useState('');

  // Modal devolver
  const [modalDevolver, setModalDevolver] = useState<{ venta: Venta } | null>(null);
  const [razonDevolucion, setRazonDevolucion] = useState('');

  const [procesando, setProcesando] = useState(false);

  // ===== CARGA =====
  const recargar = async () => {
    try {
      const todas = await db.ventas.toArray();
      setVentas(todas.sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime()));
    } catch (e: any) {
      console.error('[historial] Error:', e);
      toast.error('Error al cargar ventas');
    }
  };

  useEffect(() => {
    setCargando(true);
    recargar().finally(() => setCargando(false));
  }, []);

  // ===== VENTAS FILTRADAS POR PDV =====
  const ventasPDV = useMemo(() => {
    if (modoTodos || !pdvActivo?.id) return ventas;
    return ventas.filter((v) => v.puntoDeVentaId === pdvActivo.id);
  }, [ventas, pdvActivo, modoTodos]);

  // ===== VENDEDORES ÚNICOS =====
  const vendedores = useMemo(() => {
    const map = new Map<number, string>();
    ventasPDV.forEach((v) => {
      if (!map.has(v.vendedorId)) map.set(v.vendedorId, v.vendedorNombre);
    });
    return Array.from(map.entries()).map(([id, nombre]) => ({ id, nombre }));
  }, [ventasPDV]);

  // ===== FILTROS =====
  const ventasFiltradas = useMemo(() => {
    let lista = ventasPDV;

    if (filtroEstado !== 'todos') {
      lista = lista.filter((v) => v.estado === filtroEstado);
    }
    if (filtroMetodo !== 'todos') {
      lista = lista.filter((v) =>
        (v.metodosPago ?? []).some((p) => p.tipo === filtroMetodo)
      );
    }
    if (filtroVendedor !== 'todos') {
      lista = lista.filter((v) => String(v.vendedorId) === filtroVendedor);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      lista = lista.filter(
        (v) =>
          String(v.id).toLowerCase().includes(q) ||
          (v.clienteNombre && v.clienteNombre.toLowerCase().includes(q)) ||
          v.vendedorNombre.toLowerCase().includes(q)
      );
    }

    return lista.slice(0, 100);
  }, [ventasPDV, search, filtroEstado, filtroMetodo, filtroVendedor]);

  const totalFiltrado = ventasFiltradas
    .filter((v) => v.estado === 'completada')
    .reduce((s, v) => s + v.total, 0);

  // ===== CANCELAR VENTA =====
  const cancelarVenta = async () => {
    if (!modalCancelar) return;
    if (!razonCancelacion.trim()) {
      toast.warn('Motivo requerido');
      return;
    }

    setProcesando(true);
    try {
      const venta = modalCancelar.venta;
      const items = venta.items ?? [];

      // 🛡️ Transacción: reintegrar stock + ajustar fiado + cambiar estado
      await db.transaction(
        'rw',
        db.ventas,
        db.productos,
        db.clientes,
        db.movimientosInventario,
        async () => {
          // 1) Reintegrar stock
          for (const item of items) {
            const prod = await db.productos.get(item.productoId);
            if (!prod) continue;

            // Variantes
            if (item.varianteId && prod.variantes) {
              const variantesAct = prod.variantes.map((v) =>
                v.id === item.varianteId
                  ? { ...v, stockActual: v.stockActual + item.cantidad }
                  : v
              );
              const stockTotal = variantesAct.reduce((s, v) => s + v.stockActual, 0);
              await db.productos.update(prod.id!, {
                variantes: variantesAct,
                stockActual: stockTotal,
              });
            } else {
              await db.productos.update(prod.id!, {
                stockActual: prod.stockActual + item.cantidad,
              });
            }

            // Movimiento
            await db.movimientosInventario.add({
              productoId: prod.id!,
              productoNombre: item.productoNombre,
              tipo: 'entrada',
              cantidad: item.cantidad,
              motivo: `Cancelación venta #${venta.id}`,
              fecha: new Date(),
              realizadoPor: 'Admin',
              stockAnterior: prod.stockActual,
              stockNuevo: prod.stockActual + item.cantidad,
              puntoDeVentaId: venta.puntoDeVentaId,
            });
          }

          // 2) Si es fiado, restar del saldo
          if (venta.esFiado && venta.clienteId) {
            const cli = await db.clientes.get(venta.clienteId);
            if (cli) {
              await db.clientes.update(venta.clienteId, {
                saldoPendiente: Math.max(0, cli.saldoPendiente - venta.total),
              });
            }
          }

          // 3) Cambiar estado
          await db.ventas.update(venta.id!, {
            estado: 'cancelada',
            notaCancelacion: razonCancelacion.trim(),
          });
        }
      );

      await registrarLog('usuario_eliminado', `Venta #${venta.id} cancelada`, {
        detalles: `Total: $${venta.total.toFixed(2)} · Motivo: ${razonCancelacion}`,
      });

      toast.ok('Venta cancelada', `#${venta.id} · Stock reintegrado`);
      await recargar();
      setModalCancelar(null);
      setRazonCancelacion('');
    } catch (e: any) {
      console.error('[historial] Error cancelando:', e);
      toast.error('Error al cancelar', e?.message);
    } finally {
      setProcesando(false);
    }
  };

  // ===== DEVOLVER VENTA =====
  const devolverVenta = async () => {
    if (!modalDevolver) return;
    if (!razonDevolucion.trim()) {
      toast.warn('Motivo requerido');
      return;
    }

    setProcesando(true);
    try {
      const venta = modalDevolver.venta;
      const items = venta.items ?? [];

      await db.transaction(
        'rw',
        db.ventas,
        db.productos,
        db.clientes,
        db.devoluciones,
        db.movimientosInventario,
        async () => {
          // 1) Reintegrar stock + crear devolución por cada item
          for (const item of items) {
            const prod = await db.productos.get(item.productoId);
            if (!prod) continue;

            if (item.varianteId && prod.variantes) {
              const variantesAct = prod.variantes.map((v) =>
                v.id === item.varianteId
                  ? { ...v, stockActual: v.stockActual + item.cantidad }
                  : v
              );
              const stockTotal = variantesAct.reduce((s, v) => s + v.stockActual, 0);
              await db.productos.update(prod.id!, {
                variantes: variantesAct,
                stockActual: stockTotal,
              });
            } else {
              await db.productos.update(prod.id!, {
                stockActual: prod.stockActual + item.cantidad,
              });
            }

            await db.devoluciones.add({
              ventaId: venta.id!,
              productoId: item.productoId,
              productoNombre: item.productoNombre,
              cantidad: item.cantidad,
              motivo: razonDevolucion.trim(),
              fecha: new Date(),
              realizadoPor: 'Admin',
              montoReembolsado: item.subtotal,
              puntoDeVentaId: venta.puntoDeVentaId,
            });

            await db.movimientosInventario.add({
              productoId: prod.id!,
              productoNombre: item.productoNombre,
              tipo: 'devolucion',
              cantidad: item.cantidad,
              motivo: `Devolución venta #${venta.id}`,
              fecha: new Date(),
              realizadoPor: 'Admin',
              stockAnterior: prod.stockActual,
              stockNuevo: prod.stockActual + item.cantidad,
              puntoDeVentaId: venta.puntoDeVentaId,
            });
          }

          // 2) Si es fiado, restar del saldo
          if (venta.esFiado && venta.clienteId) {
            const cli = await db.clientes.get(venta.clienteId);
            if (cli) {
              await db.clientes.update(venta.clienteId, {
                saldoPendiente: Math.max(0, cli.saldoPendiente - venta.total),
              });
            }
          }

          // 3) Cambiar estado
          await db.ventas.update(venta.id!, {
            estado: 'devuelta',
          });
        }
      );

      await registrarLog('usuario_editado', `Venta #${venta.id} devuelta`, {
        detalles: `Total: $${venta.total.toFixed(2)} · Motivo: ${razonDevolucion}`,
      });

      toast.ok('Devolución registrada', `#${venta.id} · Stock reintegrado`);
      await recargar();
      setModalDevolver(null);
      setRazonDevolucion('');
    } catch (e: any) {
      console.error('[historial] Error devolviendo:', e);
      toast.error('Error al devolver', e?.message);
    } finally {
      setProcesando(false);
    }
  };

  // ===== RENDER: CARGANDO =====
  if (cargando) {
    return (
      <div className="animate-fade-in">
        <PageHeader
          title="Historial de Ventas"
          subtitle="Cargando…"
          icon={<History className="w-5 h-5" />}
        />
        <Card className="mt-4">
          <div className="flex items-center justify-center py-12">
            <div className="w-8 h-8 animate-spin rounded-full border-2 border-blue-500/30 border-t-blue-500" />
          </div>
        </Card>
      </div>
    );
  }

  // ===== RENDER PRINCIPAL =====
  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Historial de Ventas"
        subtitle={`${ventasFiltradas.length} venta${ventasFiltradas.length !== 1 ? 's' : ''} · ${formatCurrency(totalFiltrado)}`}
        icon={<History className="w-5 h-5" />}
      />

      {/* Filtros */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 mt-4">
        <div className="flex-1 min-w-0">
          <Input
            type="text"
            placeholder="Buscar por ID, cliente o vendedor..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftIcon={<Search className="w-4 h-4" />}
          />
        </div>
        <div className="w-full sm:w-44 shrink-0">
          <Select
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value)}
          >
            <option value="todos">Todos los estados</option>
            <option value="completada">Completadas</option>
            <option value="cancelada">Canceladas</option>
            <option value="devuelta">Devueltas</option>
          </Select>
        </div>
        <div className="w-full sm:w-48 shrink-0">
          <Select
            value={filtroMetodo}
            onChange={(e) => setFiltroMetodo(e.target.value)}
          >
            <option value="todos">Todos los métodos</option>
            <option value="efectivo">Efectivo</option>
            <option value="tarjeta">Tarjeta</option>
            <option value="transferencia">Transferencia</option>
            <option value="fiado">Fiado</option>
          </Select>
        </div>
        <div className="w-full sm:w-48 shrink-0">
          <Select
            value={filtroVendedor}
            onChange={(e) => setFiltroVendedor(e.target.value)}
          >
            <option value="todos">Todos los vendedores</option>
            {vendedores.map((v) => (
              <option key={v.id} value={v.id}>
                {v.nombre}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* Lista de ventas */}
      <Card className="mt-4" padding="sm">
        {ventasFiltradas.length > 0 ? (
          <div className="divide-y divide-white/5">
            {ventasFiltradas.map((venta) => {
              const expanded = ventaExpandida === venta.id;
              const estCfg = estadoConfig[venta.estado as EstadoVenta] ?? estadoConfig.error;
              const items = venta.items ?? [];

              return (
                <div key={venta.id}>
                  {/* Row principal */}
                  <button
                    onClick={() => setVentaExpandida(expanded ? null : venta.id!)}
                    className="w-full flex items-center gap-3 py-3 px-3 hover:bg-white/5 transition-colors duration-100 text-left"
                  >
                    <ChevronRight
                      className={cn(
                        'w-4 h-4 text-slate-600 shrink-0 transition-transform duration-150',
                        expanded && 'rotate-90'
                      )}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                        <span className="text-sm font-medium text-slate-100 truncate">
                          {venta.clienteNombre ?? 'Venta general'}
                        </span>
                        <Badge variant={estCfg.variant} dot>
                          {estCfg.label}
                        </Badge>
                        {venta.esFiado && <Badge variant="warning">Fiado</Badge>}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-500 flex-wrap">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {new Date(venta.fecha).toLocaleDateString('es', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <span className="flex items-center gap-1">
                          <User className="w-3 h-3" />
                          {venta.vendedorNombre}
                        </span>
                        <span>
                          {items.length} item{items.length !== 1 ? 's' : ''}
                        </span>
                        {!modoTodos && venta.puntoDeVentaNombre && (
                          <span className="flex items-center gap-1">
                            <Store className="w-3 h-3" />
                            {venta.puntoDeVentaNombre.replace(/^[^\s]+\s/, '')}
                          </span>
                        )}
                      </div>
                    </div>
                    <span
                      className={cn(
                        'text-sm font-semibold tabular-nums shrink-0',
                        venta.estado === 'completada'
                          ? 'text-white'
                          : 'text-slate-500 line-through'
                      )}
                    >
                      {formatCurrency(venta.total)}
                    </span>
                  </button>

                  {/* Detalle expandible */}
                  {expanded && (
                    <div className="px-3 pb-4 pt-1 animate-fade-in">
                      <div className="bg-slate-800/30 rounded-lg border border-white/5 p-4 space-y-3">
                        {/* Items */}
                        {items.length > 0 ? (
                          <div>
                            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-2">
                              Productos
                            </p>
                            <div className="space-y-1.5">
                              {items.map((item, i) => (
                                <div
                                  key={i}
                                  className="flex items-center justify-between text-sm"
                                >
                                  <span className="text-slate-200">
                                    <span className="text-slate-500 tabular-nums">
                                      {item.cantidad}x
                                    </span>{' '}
                                    {item.productoNombre}
                                    {item.varianteNombre && (
                                      <span className="text-blue-400 text-xs ml-1">
                                        ({item.varianteNombre})
                                      </span>
                                    )}
                                  </span>
                                  <span className="text-slate-300 tabular-nums">
                                    {formatCurrency(item.subtotal)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-slate-500">
                            Venta sin detalle de items (registro antiguo)
                          </p>
                        )}

                        {/* Totales */}
                        <div className="pt-3 border-t border-white/5 space-y-1">
                          {venta.subtotalSinDescuento !== undefined && (
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-500">Subtotal</span>
                              <span className="text-slate-300 tabular-nums">
                                {formatCurrency(venta.subtotalSinDescuento)}
                              </span>
                            </div>
                          )}
                          {(venta.descuentoGlobalMonto ?? 0) > 0 && (
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-500">
                                Descuento
                                {venta.descuentoGlobalPorcentaje
                                  ? ` (${venta.descuentoGlobalPorcentaje}%)`
                                  : ''}
                              </span>
                              <span className="text-red-400 tabular-nums">
                                -{formatCurrency(venta.descuentoGlobalMonto!)}
                              </span>
                            </div>
                          )}
                          {(venta.impuestoMonto ?? 0) > 0 && (
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-500">
                                Impuesto ({venta.impuestoPorcentaje}%)
                              </span>
                              <span className="text-slate-300 tabular-nums">
                                {formatCurrency(venta.impuestoMonto!)}
                              </span>
                            </div>
                          )}
                          <div className="flex items-center justify-between pt-1 border-t border-white/5">
                            <span className="text-sm font-semibold text-white">
                              Total
                            </span>
                            <span className="text-sm font-semibold text-white tabular-nums">
                              {formatCurrency(venta.total)}
                            </span>
                          </div>
                          {(venta.vueltoCUP ?? 0) > 0 && (
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-500">Vuelto</span>
                              <span className="text-emerald-400 tabular-nums">
                                {formatCurrency(venta.vueltoCUP!)}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Métodos de pago */}
                        {(venta.metodosPago ?? []).length > 0 && (
                          <div className="pt-3 border-t border-white/5">
                            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-2">
                              Pago
                            </p>
                            <div className="flex items-center gap-2 flex-wrap">
                              {venta.metodosPago.map((p, i) => {
                                const Icon = metodoIcon[p.tipo] ?? CreditCard;
                                return (
                                  <Badge key={i} variant="info">
                                    <Icon className="w-3 h-3 mr-1" />
                                    {p.tipo} — {formatCurrency(p.montoEnCUP)}
                                  </Badge>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Notas */}
                        {venta.notas && (
                          <div className="pt-3 border-t border-white/5">
                            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">
                              Notas
                            </p>
                            <p className="text-sm text-slate-300">{venta.notas}</p>
                          </div>
                        )}

                        {venta.notaCancelacion && (
                          <div className="pt-3 border-t border-white/5">
                            <p className="text-xs font-medium text-rose-400 uppercase tracking-wider mb-1">
                              Motivo de cancelación
                            </p>
                            <p className="text-sm text-rose-200">{venta.notaCancelacion}</p>
                          </div>
                        )}

                        {/* Acciones */}
                        <div className="flex items-center gap-2 pt-3 border-t border-white/5 flex-wrap">
                          <Button
                            variant="secondary"
                            size="sm"
                            leftIcon={<Printer className="w-3.5 h-3.5" />}
                            onClick={() => setVentaTicket(venta)}
                          >
                            Reimprimir
                          </Button>
                          {venta.estado === 'completada' && (
                            <>
                              <Button
                                variant="ghost"
                                size="sm"
                                leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                                onClick={() => {
                                  setRazonDevolucion('');
                                  setModalDevolver({ venta });
                                }}
                              >
                                Devolver
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                leftIcon={<XCircle className="w-3.5 h-3.5" />}
                                onClick={() => {
                                  setRazonCancelacion('');
                                  setModalCancelar({ venta });
                                }}
                                className="text-slate-500 hover:text-red-400"
                              >
                                Cancelar
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={<History className="w-6 h-6" />}
            title="No hay ventas"
            description="No se encontraron ventas con los filtros aplicados"
          />
        )}
      </Card>

      {/* Ticket para reimprimir */}
      {ventaTicket && pdvActivo && (
        <TicketPreview
          venta={ventaTicket}
          nombreNegocio={pdvActivo.nombre}
          direccionNegocio={pdvActivo.direccion}
          telefonoNegocio={pdvActivo.telefono}
          onCerrar={() => setVentaTicket(null)}
        />
      )}

      {/* Modal cancelar */}
      <Modal
        open={modalCancelar !== null}
        onClose={() => !procesando && setModalCancelar(null)}
        title="Cancelar venta"
        size="sm"
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setModalCancelar(null)}
              disabled={procesando}
            >
              Volver
            </Button>
            <Button
              variant="danger"
              onClick={cancelarVenta}
              disabled={!razonCancelacion.trim() || procesando}
              loading={procesando}
              leftIcon={!procesando && <Check className="w-4 h-4" />}
            >
              Confirmar cancelación
            </Button>
          </>
        }
      >
        {modalCancelar && (
          <div className="space-y-4">
            <div className="rounded-lg border border-rose-500/20 bg-rose-500/10 p-3">
              <p className="text-xs text-rose-300/80 mb-1">Venta a cancelar</p>
              <p className="text-sm font-semibold text-rose-200">
                #{modalCancelar.venta.id} — {formatCurrency(modalCancelar.venta.total)}
              </p>
              <p className="text-xs text-rose-300/70 mt-1">
                {modalCancelar.venta.clienteNombre ?? 'Venta general'} ·{' '}
                {(modalCancelar.venta.items ?? []).length} items
              </p>
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/10 p-3">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-300 space-y-1">
                <p className="font-semibold">Esta acción:</p>
                <ul className="list-disc list-inside space-y-0.5">
                  <li>Reintegra el stock de todos los productos</li>
                  {modalCancelar.venta.esFiado && (
                    <li>Reduce la deuda del cliente</li>
                  )}
                  <li>Marca la venta como <strong>cancelada</strong></li>
                  <li>No se puede deshacer</li>
                </ul>
              </div>
            </div>

            <div>
              <label className="text-xs text-slate-400 mb-1.5 block">
                Motivo *
              </label>
              <Input
                value={razonCancelacion}
                onChange={(e) => setRazonCancelacion(e.target.value)}
                placeholder="Ej: Cobro duplicado por error…"
                autoFocus
              />
            </div>
          </div>
        )}
      </Modal>

      {/* Modal devolver */}
      <Modal
        open={modalDevolver !== null}
        onClose={() => !procesando && setModalDevolver(null)}
        title="Devolver venta"
        size="sm"
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setModalDevolver(null)}
              disabled={procesando}
            >
              Volver
            </Button>
            <Button
              onClick={devolverVenta}
              disabled={!razonDevolucion.trim() || procesando}
              loading={procesando}
              leftIcon={!procesando && <Check className="w-4 h-4" />}
            >
              Confirmar devolución
            </Button>
          </>
        }
      >
        {modalDevolver && (
          <div className="space-y-4">
            <div className="rounded-lg border border-amber-500/20 bg-amber-500/10 p-3">
              <p className="text-xs text-amber-300/80 mb-1">Venta a devolver</p>
              <p className="text-sm font-semibold text-amber-200">
                #{modalDevolver.venta.id} — {formatCurrency(modalDevolver.venta.total)}
              </p>
              <p className="text-xs text-amber-300/70 mt-1">
                {modalDevolver.venta.clienteNombre ?? 'Venta general'} ·{' '}
                {(modalDevolver.venta.items ?? []).length} items
              </p>
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-blue-500/20 bg-blue-500/10 p-3">
              <AlertCircle className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
              <div className="text-xs text-blue-300 space-y-1">
                <p className="font-semibold">Esta acción:</p>
                <ul className="list-disc list-inside space-y-0.5">
                  <li>Registra una devolución por cada producto</li>
                  <li>Reintegra el stock al inventario</li>
                  {modalDevolver.venta.esFiado && (
                    <li>Reduce la deuda del cliente</li>
                  )}
                  <li>Marca la venta como <strong>devuelta</strong></li>
                </ul>
                <p className="text-blue-200/70 mt-1">
                  Para devoluciones parciales, usa la pantalla <strong>Devoluciones</strong>.
                </p>
              </div>
            </div>

            <div>
              <label className="text-xs text-slate-400 mb-1.5 block">
                Motivo *
              </label>
              <Input
                value={razonDevolucion}
                onChange={(e) => setRazonDevolucion(e.target.value)}
                placeholder="Ej: Producto en mal estado…"
                autoFocus
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
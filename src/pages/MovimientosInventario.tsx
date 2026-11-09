import { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeftRight,
  Search,
  ArrowDownToLine,
  ArrowUpFromLine,
  SlidersHorizontal,
  AlertTriangle,
  ClipboardCheck,
  Calendar,
  PackagePlus,
  RotateCcw,
  Store,
} from 'lucide-react';
import { PageHeader } from '@/layout/PageHeader';
import { Card, Badge, Input, Select, EmptyState } from '@/components/ui';
import { cn } from '@/utils/cn';
import { db } from '@/db';
import type { MovimientoInventario } from '@/db';
type TipoMovimiento = MovimientoInventario['tipo'];
import { usePDV } from '@/contexts/PuntoDeVentaContext';

type BadgeVariant = 'default' | 'success' | 'danger' | 'warning' | 'info';

const tipoConfig: Record<
  TipoMovimiento,
  { label: string; variant: BadgeVariant; icon: typeof ArrowDownToLine }
> = {
  entrada: { label: 'Entrada', variant: 'success', icon: ArrowDownToLine },
  salida: { label: 'Salida', variant: 'danger', icon: ArrowUpFromLine },
  ajuste: { label: 'Ajuste', variant: 'info', icon: SlidersHorizontal },
  perdida: { label: 'Pérdida', variant: 'danger', icon: AlertTriangle },
  devolucion: { label: 'Devolución', variant: 'warning', icon: RotateCcw },
  transferencia_salida: { label: 'Transf. Salida', variant: 'info', icon: ArrowLeftRight },
  transferencia_entrada: { label: 'Transf. Entrada', variant: 'info', icon: ArrowLeftRight },
  compra: { label: 'Compra', variant: 'success', icon: PackagePlus },
  conteo: { label: 'Conteo', variant: 'warning', icon: ClipboardCheck },
};

const filtroOpciones: { value: string; label: string }[] = [
  { value: 'todos', label: 'Todos los tipos' },
  { value: 'entrada', label: 'Entradas' },
  { value: 'salida', label: 'Salidas' },
  { value: 'ajuste', label: 'Ajustes' },
  { value: 'perdida', label: 'Pérdidas' },
  { value: 'devolucion', label: 'Devoluciones' },
  { value: 'compra', label: 'Compras' },
  { value: 'conteo', label: 'Conteos' },
];

export function MovimientosInventario() {
  const { pdvActivo, modoTodos } = usePDV();

  const [movimientos, setMovimientos] = useState<MovimientoInventario[]>([]);
  const [cargando, setCargando] = useState(true);
  const [search, setSearch] = useState('');
  const [tipoFiltro, setTipoFiltro] = useState('todos');

  // ===== CARGA =====
  useEffect(() => {
    (async () => {
      try {
        const todos = await db.movimientosInventario.toArray();
        setMovimientos(todos.sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime()));
      } catch (e) {
        console.error('[movimientos] Error:', e);
      } finally {
        setCargando(false);
      }
    })();
  }, []);

  // ===== FILTROS =====
  const movimientosPDV = useMemo(() => {
    if (modoTodos || !pdvActivo?.id) return movimientos;
    return movimientos.filter((m) => m.puntoDeVentaId === pdvActivo.id);
  }, [movimientos, pdvActivo, modoTodos]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return movimientosPDV.filter((m) => {
      const matchTipo = tipoFiltro === 'todos' || m.tipo === tipoFiltro;
      const matchSearch = !q || m.productoNombre.toLowerCase().includes(q) || m.motivo.toLowerCase().includes(q);
      return matchTipo && matchSearch;
    });
  }, [movimientosPDV, search, tipoFiltro]);

  const totalPorTipo = useMemo(() => {
    const counts: Record<string, number> = {};
    movimientosPDV.forEach((m) => {
      counts[m.tipo] = (counts[m.tipo] || 0) + 1;
    });
    return counts;
  }, [movimientosPDV]);

  if (cargando) {
    return (
      <div className="animate-fade-in">
        <PageHeader title="Movimientos" subtitle="Cargando…" icon={<ArrowLeftRight className="w-5 h-5" />} />
        <Card className="mt-4 flex items-center justify-center py-12">
          <div className="w-8 h-8 animate-spin rounded-full border-2 border-blue-500/30 border-t-blue-500" />
        </Card>
      </div>
    );
  }

  if (!pdvActivo && !modoTodos) {
    return (
      <div className="animate-fade-in">
        <PageHeader title="Movimientos" subtitle="Selecciona un PDV" icon={<ArrowLeftRight className="w-5 h-5" />} />
        <Card className="mt-4 flex flex-col items-center justify-center py-16 text-center">
          <Store className="w-8 h-8 text-slate-500 mb-4" />
          <h3 className="text-base font-semibold text-slate-100">Sin punto de venta</h3>
        </Card>
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Movimientos de inventario"
        subtitle={pdvActivo?.nombre.replace(/^[^\s]+\s/, '') ?? 'Todos los puntos de venta'}
        icon={<ArrowLeftRight className="w-5 h-5" />}
      />

      {/* KPIs por tipo (limitado a los más importantes para no llenar la pantalla) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-6">
        {(['entrada', 'salida', 'ajuste', 'perdida', 'compra', 'conteo'] as TipoMovimiento[]).map((tipo) => {
          const cfg = tipoConfig[tipo];
          const Icon = cfg.icon;
          return (
            <Card key={tipo} padding="sm">
              <div className="flex flex-col gap-2">
                <div
                  className={cn(
                    'w-8 h-8 rounded-lg border flex items-center justify-center',
                    cfg.variant === 'success' && 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
                    cfg.variant === 'danger' && 'bg-red-500/10 border-red-500/20 text-red-400',
                    cfg.variant === 'warning' && 'bg-amber-500/10 border-amber-500/20 text-amber-400',
                    cfg.variant === 'info' && 'bg-blue-500/10 border-blue-500/20 text-blue-400',
                    cfg.variant === 'default' && 'bg-slate-800 border-white/10 text-slate-300'
                  )}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-lg font-semibold text-white">{totalPorTipo[tipo] || 0}</p>
                  <p className="text-xs text-slate-500 font-medium">{cfg.label}</p>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-6">
        <div className="sm:col-span-2">
          <Input
            placeholder="Buscar por producto o motivo..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftIcon={<Search className="w-4 h-4" />}
          />
        </div>
        <div>
          <Select value={tipoFiltro} onChange={(e) => setTipoFiltro(e.target.value)}>
            {filtroOpciones.map((op) => (
              <option key={op.value} value={op.value}>{op.label}</option>
            ))}
          </Select>
        </div>
      </div>

      {/* Table */}
      <Card padding="sm" className="mt-4 overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            icon={<ArrowLeftRight className="w-6 h-6" />}
            title="Sin movimientos"
            description="No se encontraron movimientos con los filtros aplicados."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10 text-left">
                  <th className="py-3 px-3 text-xs font-semibold text-slate-400">Tipo</th>
                  <th className="py-3 px-3 text-xs font-semibold text-slate-400">Producto</th>
                  <th className="py-3 px-3 text-xs font-semibold text-slate-400 text-right">Stock</th>
                  <th className="py-3 px-3 text-xs font-semibold text-slate-400">Motivo</th>
                  <th className="py-3 px-3 text-xs font-semibold text-slate-400 text-right">Fecha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filtered.map((mov) => {
                  const cfg = tipoConfig[mov.tipo] ?? tipoConfig.ajuste;
                  const Icon = cfg.icon;
                  return (
                    <tr key={mov.id} className="hover:bg-white/5 transition-colors duration-150">
                      <td className="py-3 px-3">
                        <Badge variant={cfg.variant}>
                          <Icon className="w-3 h-3 mr-1" />
                          {cfg.label}
                        </Badge>
                      </td>
                      <td className="py-3 px-3">
                        <span className="text-sm font-medium text-slate-100">{mov.productoNombre}</span>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <span
                          className={cn(
                            'text-sm font-semibold',
                            mov.cantidad > 0 ? 'text-emerald-400' : 'text-red-400'
                          )}
                        >
                          {mov.cantidad > 0 ? '+' : ''}
                          {mov.cantidad}
                        </span>
                        <p className="text-[10px] text-slate-500 mt-0.5">{mov.stockAnterior} → {mov.stockNuevo}</p>
                      </td>
                      <td className="py-3 px-3">
                        <span className="text-xs text-slate-400 truncate max-w-[200px] block">{mov.motivo}</span>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center gap-1.5 justify-end text-xs text-slate-400">
                          <Calendar className="w-3.5 h-3.5 text-slate-500" />
                          <span>{new Date(mov.fecha).toLocaleString('es', { dateStyle: 'short', timeStyle: 'short' })}</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
import { useState, useEffect, useMemo } from 'react';
import {
  ShieldCheck,
  Search,
  Calendar,
  User,
  Info,
  Download,
} from 'lucide-react';
import { Card, Button, Badge, Input, Select, EmptyState } from '@/components/ui';
import { PageHeader } from '@/layout/PageHeader';
import { db } from '@/db';
import type { LogSeguridad } from '@/db';

const tipoConfig: Record<
  string,
  { label: string; variant: 'default' | 'success' | 'danger' | 'warning' | 'info' }
> = {
  login_ok: { label: 'Login OK', variant: 'success' },
  login_fallido: { label: 'Login fallido', variant: 'danger' },
  logout: { label: 'Cierre de sesión', variant: 'default' },
  venta_cancelada: { label: 'Venta cancelada', variant: 'danger' },
  backup_exportado: { label: 'Backup exportado', variant: 'info' },
  backup_importado: { label: 'Backup importado', variant: 'info' },
  cierre_caja: { label: 'Cierre de caja', variant: 'warning' },
  usuario_creado: { label: 'Usuario creado', variant: 'info' },
  usuario_eliminado: { label: 'Usuario eliminado', variant: 'danger' },
  configuracion: { label: 'Configuración', variant: 'default' },
  licencia_activada: { label: 'Licencia activada', variant: 'success' },
  datos_borrados: { label: 'Datos borrados', variant: 'danger' },
};

export function Seguridad() {
  const [logs, setLogs] = useState<LogSeguridad[]>([]);
  const [cargando, setCargando] = useState(true);
  const [search, setSearch] = useState('');
  const [filtroTipo, setFiltroTipo] = useState<string>('todos');

  useEffect(() => {
    db.logsSeguridad.toArray().then(data => {
      setLogs(data.sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime()));
      setCargando(false);
    });
  }, []);

  const logsFiltrados = useMemo(() => {
    let lista = logs;
    if (filtroTipo !== 'todos') lista = lista.filter((l) => l.tipo === filtroTipo);
    if (search.trim()) {
      const q = search.toLowerCase();
      lista = lista.filter(
        (l) =>
          (l.usuarioNombre && l.usuarioNombre.toLowerCase().includes(q)) ||
          (l.descripcion && l.descripcion.toLowerCase().includes(q)) ||
          l.tipo.toLowerCase().includes(q)
      );
    }
    return lista;
  }, [logs, search, filtroTipo]);

  const tiposPresentes = useMemo(
    () => Array.from(new Set(logs.map((l) => l.tipo))),
    [logs]
  );

  const getTipoConfig = (tipo: string) =>
    tipoConfig[tipo] ?? { label: tipo, variant: 'default' as const };

  const formatDate = (fecha: Date) =>
    new Date(fecha).toLocaleDateString('es', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  if (cargando) {
    return (
      <div className="animate-fade-in">
        <PageHeader title="Seguridad" subtitle="Cargando…" icon={<ShieldCheck className="w-5 h-5" />} />
        <Card className="mt-4 flex items-center justify-center py-12">
          <div className="w-8 h-8 animate-spin rounded-full border-2 border-blue-500/30 border-t-blue-500" />
        </Card>
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Seguridad"
        subtitle={`${logs.length} registros de auditoría`}
        icon={<ShieldCheck className="w-5 h-5" />}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-4">
        <div className="sm:col-span-2">
          <Input
            type="text"
            placeholder="Buscar por usuario, detalle o tipo..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftIcon={<Search className="w-4 h-4" />}
          />
        </div>
        <Select value={filtroTipo} onChange={(e) => setFiltroTipo(e.target.value)}>
          <option value="todos">Todos los tipos</option>
          {tiposPresentes.map((tipo) => {
            const cfg = getTipoConfig(tipo);
            return <option key={tipo} value={tipo}>{cfg.label}</option>;
          })}
        </Select>
      </div>

      <Card className="mt-4" padding="sm">
        {logsFiltrados.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="text-left text-xs font-medium text-slate-500 uppercase tracking-wider py-3 px-3">Fecha</th>
                  <th className="text-left text-xs font-medium text-slate-500 uppercase tracking-wider py-3 px-3">Usuario</th>
                  <th className="text-left text-xs font-medium text-slate-500 uppercase tracking-wider py-3 px-3">Tipo</th>
                  <th className="text-left text-xs font-medium text-slate-500 uppercase tracking-wider py-3 px-3">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {logsFiltrados.map((log) => {
                  const cfg = getTipoConfig(log.tipo);
                  return (
                    <tr key={log.id} className="hover:bg-white/5 transition-colors duration-100">
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="text-sm text-slate-400 flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-slate-600" />
                          {formatDate(log.fecha)}
                        </span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="text-sm text-slate-200 flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-slate-600" />
                          {log.usuarioNombre || 'Sistema'}
                        </span>
                      </td>
                      <td className="py-3 px-3"><Badge variant={cfg.variant}>{cfg.label}</Badge></td>
                      <td className="py-3 px-3">
                        <span className="text-sm text-slate-400 flex items-start gap-1.5 max-w-md">
                          <Info className="w-3.5 h-3.5 text-slate-600 shrink-0 mt-0.5" />
                          {log.descripcion} {log.detalles ? `— ${log.detalles}` : ''}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={<ShieldCheck className="w-6 h-6" />}
            title="No hay registros"
            description="No se encontraron logs con los filtros aplicados"
          />
        )}
      </Card>
    </div>
  );
}
import type { ProyectoMigracion } from '../../../db';
import { ESTADOS_PROYECTO } from '../types';

interface Props {
    proyecto: ProyectoMigracion;
    onAbrir: () => void;
    onEliminar: () => void;
    onDuplicar: () => void;
}

function formatearFechaRelativa(fecha: Date): string {
    const ahora = Date.now();
    const diff = ahora - new Date(fecha).getTime();
    const minutos = Math.floor(diff / 60000);
    if (minutos < 1) return 'ahora mismo';
    if (minutos < 60) return `hace ${minutos} min`;
    const horas = Math.floor(minutos / 60);
    if (horas < 24) return `hace ${horas} h`;
    const dias = Math.floor(horas / 24);
    if (dias < 30) return `hace ${dias} día${dias !== 1 ? 's' : ''}`;
    const meses = Math.floor(dias / 30);
    return `hace ${meses} mes${meses !== 1 ? 'es' : ''}`;
}

const COLORES_ESTADO: Record<string, string> = {
    amber: 'border-amber-400/30 bg-amber-500/10 text-amber-300',
    blue: 'border-blue-400/30 bg-blue-500/10 text-blue-300',
    emerald: 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300',
};

export default function TarjetaProyecto({ proyecto, onAbrir, onEliminar, onDuplicar }: Props) {
    const estado = ESTADOS_PROYECTO.find(e => e.id === proyecto.estado) ?? ESTADOS_PROYECTO[0];
    const colorClase = COLORES_ESTADO[estado.color] ?? COLORES_ESTADO.amber;

    return (
        <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 transition-colors hover:border-violet-400/40">
            <div className="mb-3 flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                    <h3 className="truncate text-base font-bold text-gray-100">
                        {proyecto.nombreCliente}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-gray-500">
                        Creado {formatearFechaRelativa(proyecto.fechaCreacion)}
                        {proyecto.fechaModificacion.getTime() !== proyecto.fechaCreacion.getTime() &&
                            ` · Editado ${formatearFechaRelativa(proyecto.fechaModificacion)}`}
                    </p>
                </div>
                <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${colorClase}`}>
                    {estado.icon} {estado.label}
                </span>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-2 text-center">
                <div className="rounded-lg border border-white/5 bg-slate-800/50 py-2">
                    <p className="text-lg font-black text-blue-300">{proyecto.productos.length}</p>
                    <p className="text-[10px] font-bold uppercase text-gray-500">Productos</p>
                </div>
                <div className="rounded-lg border border-white/5 bg-slate-800/50 py-2">
                    <p className="text-lg font-black text-cyan-300">{proyecto.categorias.length}</p>
                    <p className="text-[10px] font-bold uppercase text-gray-500">Categorías</p>
                </div>
            </div>

            <div className="flex gap-2">
                <button
                    onClick={onAbrir}
                    className="flex-1 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 py-2.5 text-sm font-bold text-white shadow-md transition-transform hover:-translate-y-0.5"
                >
                    Abrir
                </button>
                <button
                    onClick={onDuplicar}
                    title="Duplicar proyecto"
                    className="rounded-xl border border-white/10 bg-slate-800/60 px-3 text-sm text-gray-300 transition-colors hover:bg-slate-800"
                >
                    📋
                </button>
                <button
                    onClick={onEliminar}
                    title="Eliminar proyecto"
                    className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 text-sm text-rose-300 transition-colors hover:bg-rose-500/20"
                >
                    🗑️
                </button>
            </div>
        </div>
    );
}
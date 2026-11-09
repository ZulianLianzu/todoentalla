import { useState } from 'react';
import { STYLES, sectionTitle, input, label, modalOverlay, modalPanel, modalTitle, modalClose } from '../../../theme';
import type { ProyectoMigracion } from '../../../db';
import { renombrarCategoria } from '../../../utils/migracionUtils';

interface Props {
    proyecto: ProyectoMigracion;
    onActualizar: (p: ProyectoMigracion) => void;
}

export default function PanelCategorias({ proyecto, onActualizar }: Props) {
    const [editando, setEditando] = useState<string | null>(null);
    const [nombreNuevo, setNombreNuevo] = useState('');

    // Contar productos por categoría
    const conteo = new Map<string, number>();
    proyecto.productos.forEach(p => {
        if (p.categoria) {
            conteo.set(p.categoria, (conteo.get(p.categoria) || 0) + 1);
        }
    });

    const categorias = Array.from(conteo.entries())
        .map(([nombre, cantidad]) => ({ nombre, cantidad }))
        .sort((a, b) => b.cantidad - a.cantidad);

    const manejarRenombrar = () => {
        if (!editando || !nombreNuevo.trim()) return;
        const nuevo = renombrarCategoria(proyecto, editando, nombreNuevo);
        onActualizar(nuevo);
        setEditando(null);
        setNombreNuevo('');
    };

    return (
        <div>
            <p className={`${sectionTitle} mb-2`}>Categorías ({categorias.length})</p>

            {categorias.length === 0 ? (
                <p className="py-6 text-center text-sm text-gray-500">Sin categorías todavía</p>
            ) : (
                <div className="space-y-1.5">
                    {categorias.map(cat => (
                        <div
                            key={cat.nombre}
                            className="flex items-center gap-2 rounded-xl border border-white/10 bg-slate-800/40 p-2.5"
                        >
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 text-sm font-black text-white">
                                {cat.cantidad}
                            </span>
                            <span className="min-w-0 flex-1 truncate text-sm font-bold text-gray-100">
                                {cat.nombre}
                            </span>
                            <button
                                onClick={() => { setEditando(cat.nombre); setNombreNuevo(cat.nombre); }}
                                className="shrink-0 rounded-lg border border-white/10 bg-slate-800/60 px-2.5 py-1 text-xs font-bold text-gray-300 transition-colors hover:bg-slate-800"
                            >
                                ✏️
                            </button>
                        </div>
                    ))}
                </div>
            )}

            {editando && (
                <div className={modalOverlay}>
                    <style>{STYLES}</style>
                    <div className={`${modalPanel} max-w-md`}>
                        <div className="flex items-center justify-between bg-gradient-to-r from-cyan-600 to-blue-700 px-6 py-4">
                            <h2 className={modalTitle}>✏️ Renombrar categoría</h2>
                            <button onClick={() => { setEditando(null); setNombreNuevo(''); }} className={modalClose}>&times;</button>
                        </div>
                        <div className="space-y-4 p-6">
                            <div>
                                <p className="mb-2 text-[11px] text-gray-500">
                                    Vas a renombrar <strong className="text-gray-300">{editando}</strong>. Se actualizarán todos los productos.
                                </p>
                                <label className={label}>Nuevo nombre</label>
                                <input
                                    type="text"
                                    value={nombreNuevo}
                                    onChange={(e) => setNombreNuevo(e.target.value)}
                                    onKeyDown={(e) => { if (e.key === 'Enter') manejarRenombrar(); }}
                                    className={input}
                                    autoFocus
                                />
                            </div>
                            <div className="flex gap-2">
                                <button onClick={() => { setEditando(null); setNombreNuevo(''); }}
                                    className="flex-1 rounded-xl border border-white/10 bg-slate-800/60 py-3 text-sm font-bold text-gray-300">
                                    Cancelar
                                </button>
                                <button
                                    onClick={manejarRenombrar}
                                    disabled={!nombreNuevo.trim()}
                                    className="flex-1 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-700 py-3 text-sm font-black text-white disabled:opacity-40"
                                >
                                    Renombrar
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
import { useState, useMemo } from 'react';
import { sectionTitle, input, label } from '../../../theme';
import { analizarPegado, filasAProductos } from '../../../utils/migracionUtils';
import type { ProductoMigracion } from '../../../db';

interface Props {
    onAgregar: (productos: ProductoMigracion[]) => void;
}

const CAMPOS_DESTINO = [
    { id: 'nombre', label: 'Nombre', requerido: true },
    { id: 'categoria', label: 'Categoría', requerido: true },
    { id: 'precioVenta', label: 'Precio venta', requerido: true },
    { id: 'precioCompra', label: 'Precio compra', requerido: false },
    { id: 'stockActual', label: 'Stock actual', requerido: false },
    { id: 'stockMinimo', label: 'Stock mínimo', requerido: false },
    { id: 'codigoBarras', label: 'Código de barras', requerido: false },
    { id: 'unidadMedida', label: 'Unidad', requerido: false },
    { id: 'descripcion', label: 'Descripción', requerido: false },
];

const PLACEHOLDER = `Pega aquí las celdas (Ctrl+V desde Excel)…

Ejemplo:
Coca Cola 2L	Bebidas	500	300	24
Pan de molde	Alimentos	120	80	15
Leche en polvo	Lácteos	850	600	8`;

export default function PegadoMasivo({ onAgregar }: Props) {
    const [texto, setTexto] = useState('');
    const [mapeo, setMapeo] = useState<Record<string, number>>({});

    const analisis = useMemo(() => analizarPegado(texto), [texto]);

    // Auto-mapear columnas por posición si el usuario no ha tocado nada
    const mapeoEfectivo = useMemo(() => {
        if (Object.keys(mapeo).length > 0) return mapeo;
        // Mapeo por defecto: 0=nombre, 1=categoria, 2=precioVenta, 3=precioCompra, 4=stockActual
        return {
            nombre: 0,
            categoria: 1,
            precioVenta: 2,
            precioCompra: 3,
            stockActual: 4,
        };
    }, [mapeo]);

    const numColumnas = analisis.filas[0]?.length ?? 0;

    const productosPreview = useMemo(() => {
        if (analisis.filas.length === 0) return [];
        return filasAProductos(analisis.filas.slice(0, 5), mapeoEfectivo);
    }, [analisis.filas, mapeoEfectivo]);

    const manejarAgregar = () => {
        if (analisis.filas.length === 0) return;
        const todos = filasAProductos(analisis.filas, mapeoEfectivo);
        if (todos.length === 0) return;
        onAgregar(todos);
        setTexto('');
        setMapeo({});
    };

    const setMapeoCampo = (campo: string, idx: number) => {
        const nuevo = { ...mapeoEfectivo };
        if (idx < 0) {
            delete nuevo[campo];
        } else {
            // Quitar el idx de otro campo si estaba repetido (excepto el actual)
            Object.keys(nuevo).forEach(k => {
                if (k !== campo && nuevo[k] === idx) delete nuevo[k];
            });
            nuevo[campo] = idx;
        }
        setMapeo(nuevo);
    };

    const separadoresLabel: Record<string, string> = {
        'tab': '⇥ Tabulaciones',
        'coma': ', Comas',
        'punto-y-coma': '; Punto y coma',
        'pipe': '| Pipe',
        'desconocido': '⚠️ No detectado',
    };

    return (
        <div className="space-y-4">
            <div>
                <label className={label}>Pega las celdas copiadas de Excel o escribe una fila por producto</label>
                <textarea
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                    className={`${input} font-mono text-xs`}
                    rows={8}
                    placeholder={PLACEHOLDER}
                />
            </div>

            {analisis.filas.length > 0 && (
                <>
                    <div className="rounded-xl border border-blue-400/20 bg-blue-500/10 p-3 text-xs text-blue-100">
                        <p className="mb-1 font-bold">🔍 Detectado:</p>
                        <ul className="list-disc space-y-0.5 pl-5 text-blue-200/90">
                            <li>{analisis.totalFilas} fila{analisis.totalFilas !== 1 ? 's' : ''}</li>
                            <li>{numColumnas} columna{numColumnas !== 1 ? 's' : ''} por fila</li>
                            <li>Separador: <strong>{separadoresLabel[analisis.separador]}</strong></li>
                        </ul>
                    </div>

                    {/* Mapeo de columnas */}
                    <div>
                        <p className={`${sectionTitle} mb-2`}>Mapea las columnas</p>
                        <div className="space-y-2">
                            {CAMPOS_DESTINO.map(campo => (
                                <div key={campo.id} className="flex items-center gap-2 rounded-xl border border-white/10 bg-slate-800/40 p-2">
                                    <span className="min-w-0 flex-1 truncate text-xs font-bold text-gray-200">
                                        {campo.label}
                                        {campo.requerido && <span className="ml-1 text-rose-400">*</span>}
                                    </span>
                                    <select
                                        value={mapeoEfectivo[campo.id] ?? -1}
                                        onChange={(e) => setMapeoCampo(campo.id, parseInt(e.target.value))}
                                        className="w-40 shrink-0 rounded-lg border border-white/10 bg-slate-800 px-2 py-1.5 text-xs text-gray-100 outline-none"
                                    >
                                        <option value={-1}>— ignorar —</option>
                                        {Array.from({ length: numColumnas }).map((_, i) => (
                                            <option key={i} value={i}>
                                                Col {i + 1}: {analisis.filas[0]?.[i]?.slice(0, 20) || '…'}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Preview */}
                    {productosPreview.length > 0 && (
                        <div>
                            <p className={`${sectionTitle} mb-2`}>Vista previa (primeros 5)</p>
                            <div className="overflow-x-auto rounded-xl border border-white/10 bg-slate-900/40">
                                <table className="w-full text-xs">
                                    <thead className="border-b border-white/10 bg-slate-900/70">
                                        <tr>
                                            <th className="px-2 py-2 text-left font-bold text-gray-300">Nombre</th>
                                            <th className="px-2 py-2 text-left font-bold text-gray-300">Categoría</th>
                                            <th className="px-2 py-2 text-right font-bold text-gray-300">Precio</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {productosPreview.map((p, i) => (
                                            <tr key={i} className="border-b border-white/5 last:border-0">
                                                <td className="max-w-[200px] truncate px-2 py-1.5 text-gray-100">{p.nombre || '—'}</td>
                                                <td className="max-w-[120px] truncate px-2 py-1.5 text-gray-400">{p.categoria || '—'}</td>
                                                <td className="px-2 py-1.5 text-right font-mono text-blue-300">${p.precioVenta.toFixed(2)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* Botón */}
                    <button
                        onClick={manejarAgregar}
                        disabled={analisis.filas.length === 0}
                        className="w-full rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 py-3 text-base font-black text-white shadow-md transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
                    >
                        ➕ Agregar {analisis.totalFilas} producto{analisis.totalFilas !== 1 ? 's' : ''}
                    </button>
                </>
            )}
        </div>
    );
}
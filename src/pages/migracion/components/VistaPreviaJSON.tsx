import { useMemo, useState } from 'react';
import { STYLES, modalOverlay, modalPanel, modalTitle, modalClose, sectionTitle, } from '../../../theme';
import type { ProyectoMigracion } from '../../../db';
import { proyectoAJSON, validarProyecto } from '../../../utils/migracionUtils';

interface Props {
    proyecto: ProyectoMigracion;
    onCerrar: () => void;
    onCompartir: () => void;
}

// Resaltador de sintaxis simple (sin dependencias)
function resaltarJSON(texto: string): string {
    // Escapamos HTML primero
    let html = texto
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    // Strings entre comillas dobles (keys y valores)
    html = html.replace(/"([^"\\]*(?:\\.[^"\\]*)*)"(\s*:)?/g, (_, contenido, esKey) => {
        if (esKey) {
            return `<span class="text-cyan-300">"${contenido}"</span><span class="text-gray-500">:</span>`;
        }
        return `<span class="text-emerald-300">"${contenido}"</span>`;
    });

    // Números
    html = html.replace(/:\s*(-?\d+\.?\d*)/g, ': <span class="text-amber-300">$1</span>');

    // Booleanos y null
    html = html.replace(/\b(true|false|null)\b/g, '<span class="text-rose-300">$1</span>');

    // Puntuación
    html = html.replace(/([{}[\]])/g, '<span class="text-gray-400">$1</span>');
    html = html.replace(/(,)/g, '<span class="text-gray-500">$1</span>');

    return html;
}

export default function VistaPreviaJSON({ proyecto, onCerrar, onCompartir }: Props) {
    const [modoCompacto, setModoCompacto] = useState(false);
    const [copiado, setCopiado] = useState(false);

    const jsonData = useMemo(() => proyectoAJSON(proyecto), [proyecto]);
    const jsonTexto = useMemo(
        () => JSON.stringify(jsonData, null, modoCompacto ? 0 : 2),
        [jsonData, modoCompacto]
    );
    const jsonResaltado = useMemo(() => resaltarJSON(jsonTexto), [jsonTexto]);
    const validacion = useMemo(() => validarProyecto(proyecto), [proyecto]);

    const tamanoKB = (new Blob([jsonTexto]).size / 1024).toFixed(1);

    const copiar = async () => {
        try {
            await navigator.clipboard.writeText(jsonTexto);
            setCopiado(true);
            setTimeout(() => setCopiado(false), 2000);
        } catch {
            alert('No se pudo copiar');
        }
    };

    return (
        <div className={modalOverlay}>
            <style>{STYLES}</style>
            <div className={`${modalPanel} my-4 max-w-4xl`}>
                <div className="flex items-center justify-between bg-gradient-to-r from-blue-600 to-indigo-700 px-4 py-3 md:px-6 md:py-4">
                    <div>
                        <h2 className={modalTitle}>👁️ Vista previa del JSON</h2>
                        <p className="text-xs text-white/70">
                            {validacion.totalProductos} productos · {validacion.totalCategorias} categorías · {tamanoKB} KB
                        </p>
                    </div>
                    <button onClick={onCerrar} className={modalClose}>&times;</button>
                </div>

                <div className="max-h-[75vh] space-y-4 overflow-y-auto p-4 md:p-6">

                    {/* VALIDACIÓN */}
                    <div>
                        <p className={`${sectionTitle} mb-2`}>Validación</p>

                        {validacion.errores.length === 0 && validacion.advertencias.length === 0 && (
                            <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 p-3">
                                <p className="text-sm font-bold text-emerald-300">
                                    ✅ Todo en orden — listo para entregar
                                </p>
                            </div>
                        )}

                        {validacion.errores.length > 0 && (
                            <div className="mb-2 rounded-xl border border-rose-400/25 bg-rose-500/10 p-3">
                                <p className="mb-1 text-sm font-bold text-rose-300">
                                    ❌ {validacion.errores.length} error{validacion.errores.length !== 1 ? 'es' : ''} crítico{validacion.errores.length !== 1 ? 's' : ''}
                                </p>
                                <ul className="list-disc pl-5 text-xs text-rose-200">
                                    {validacion.errores.map((e, i) => <li key={i}>{e}</li>)}
                                </ul>
                            </div>
                        )}

                        {validacion.advertencias.length > 0 && (
                            <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 p-3">
                                <p className="mb-1 text-sm font-bold text-amber-300">
                                    ⚠️ {validacion.advertencias.length} advertencia{validacion.advertencias.length !== 1 ? 's' : ''}
                                </p>
                                <ul className="list-disc pl-5 text-xs text-amber-200">
                                    {validacion.advertencias.map((a, i) => <li key={i}>{a}</li>)}
                                </ul>
                            </div>
                        )}
                    </div>

                    {/* CONTROLES */}
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            onClick={() => setModoCompacto(!modoCompacto)}
                            className="rounded-lg border border-white/10 bg-slate-800/60 px-3 py-1.5 text-xs font-bold text-gray-300 hover:bg-slate-800"
                        >
                            {modoCompacto ? '🎨 Formateado' : '📏 Compacto'}
                        </button>
                        <button
                            onClick={copiar}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${copiado
                                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                                : 'border-white/10 bg-slate-800/60 text-gray-300 hover:bg-slate-800'
                                }`}
                        >
                            {copiado ? '✅ Copiado' : '📋 Copiar JSON'}
                        </button>
                    </div>

                    {/* JSON CON SYNTAX HIGHLIGHT */}
                    <div>
                        <p className={`${sectionTitle} mb-2`}>Contenido</p>
                        <pre className="max-h-96 overflow-auto rounded-xl border border-white/10 bg-slate-950/80 p-4 text-xs leading-relaxed">
                            <code
                                className="font-mono text-gray-300"
                                dangerouslySetInnerHTML={{ __html: jsonResaltado }}
                            />
                        </pre>
                    </div>
                </div>

                {/* FOOTER */}
                <div className="flex flex-col gap-2 border-t border-white/10 p-4 md:flex-row md:p-6">
                    <button
                        onClick={onCerrar}
                        className="flex-1 rounded-xl border border-white/10 bg-slate-800/60 py-3 text-sm font-bold text-gray-300 hover:bg-slate-800"
                    >
                        Cerrar
                    </button>
                    <button
                        onClick={onCompartir}
                        disabled={!validacion.valido}
                        className="flex-1 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 py-3 text-sm font-black text-white shadow-md transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
                    >
                        📤 Compartir
                    </button>
                </div>
            </div>
        </div>
    );
}
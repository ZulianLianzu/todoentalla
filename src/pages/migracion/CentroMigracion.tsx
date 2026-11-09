import { useState, useEffect } from 'react';
import { Database, Plus, FileText, FileSpreadsheet, ClipboardPaste, FileJson } from 'lucide-react';
import { db } from '@/db';
import type { Usuario, ProyectoMigracion } from '@/db';
import { PageHeader } from '@/layout/PageHeader';
import { Card, Button, Input, Modal, Badge } from '@/components/ui';
import TarjetaProyecto from './components/TarjetaProyecto';
import ProyectoMigracionVista from './ProyectoMigracion';
import {
    crearProyecto, eliminarProyecto, duplicarProyecto,
    parsearProyectoDesdeJSON,
} from '@/utils/migracionUtils';

interface Props {
    usuarioActual: Usuario;
    onVolver: () => void;
}

type ModalTipo = null | 'nuevo-manual' | 'nuevo-pegado' | 'nuevo-excel' | 'importar-json';

export default function CentroMigracion({ usuarioActual, onVolver }: Props) {
    const [proyectos, setProyectos] = useState<ProyectoMigracion[]>([]);
    const [cargando, setCargando] = useState(true);
    const [proyectoAbierto, setProyectoAbierto] = useState<ProyectoMigracion | null>(null);

    const [modal, setModal] = useState<ModalTipo>(null);
    const [nombreNuevo, setNombreNuevo] = useState('');
    const [jsonPegado, setJsonPegado] = useState('');
    const [errorImport, setErrorImport] = useState<string | null>(null);

    const cargar = async () => {
        setCargando(true);
        const lista = await db.proyectosMigracion.orderBy('fechaModificacion').reverse().toArray();
        setProyectos(lista);
        setCargando(false);
    };

    useEffect(() => { cargar(); }, []);

    const crearYAbrir = async (origen: 'manual' | 'pegado' | 'excel') => {
        if (!nombreNuevo.trim()) return;
        const id = await crearProyecto(nombreNuevo, origen);
        const p = await db.proyectosMigracion.get(id);
        setModal(null);
        setNombreNuevo('');
        if (p) {
            setProyectoAbierto(p);
            sessionStorage.setItem('cc.migracion.abrirPanel', origen === 'excel' ? 'excel' : origen === 'pegado' ? 'pegado' : '');
        }
        cargar();
    };

    const manejarImportarJSON = async () => {
        setErrorImport(null);
        const res = parsearProyectoDesdeJSON(jsonPegado);
        if (!res.ok) {
            setErrorImport(res.error);
            return;
        }
        const id = await db.proyectosMigracion.add(res.proyecto);
        const p = await db.proyectosMigracion.get(id);
        setModal(null);
        setJsonPegado('');
        if (p) setProyectoAbierto(p);
        cargar();
    };

    if (proyectoAbierto) {
        return (
            <ProyectoMigracionVista
                proyecto={proyectoAbierto}
                usuarioActual={usuarioActual}
                onVolver={async () => {
                    setProyectoAbierto(null);
                    await cargar();
                }}
                onActualizar={(p) => setProyectoAbierto(p)}
            />
        );
    }

    const totalProductos = proyectos.reduce((s, p) => s + p.productos.length, 0);
    const totalCategorias = proyectos.reduce((s, p) => s + p.categorias.length, 0);
    const entregados = proyectos.filter(p => p.estado === 'entregado').length;

    return (
        <div className="animate-fade-in max-w-5xl mx-auto space-y-6">
            <PageHeader
                title="Centro de Migración"
                subtitle="Prepara inventarios de clientes para importar"
                icon={<Database className="w-5 h-5" />}
                actions={
                    <Button variant="ghost" size="sm" onClick={onVolver}>
                        ← Volver
                    </Button>
                }
            />

            {/* ESTADÍSTICAS */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card className="p-4">
                    <p className="text-2xl font-black text-violet-400">{proyectos.length}</p>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mt-1">Proyectos</p>
                </Card>
                <Card className="p-4">
                    <p className="text-2xl font-black text-blue-400">{totalProductos}</p>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mt-1">Productos</p>
                </Card>
                <Card className="p-4">
                    <p className="text-2xl font-black text-cyan-400">{totalCategorias}</p>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mt-1">Categorías</p>
                </Card>
                <Card className="p-4">
                    <p className="text-2xl font-black text-emerald-400">{entregados}</p>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mt-1">Entregados</p>
                </Card>
            </div>

            {/* NUEVA MIGRACIÓN */}
            <Card className="p-6">
                <h2 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
                    <Plus className="w-4 h-4 text-blue-400" /> Nueva migración
                </h2>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <button onClick={() => setModal('nuevo-manual')} className="group flex flex-col items-center gap-3 rounded-xl border border-white/10 bg-slate-800/40 p-4 text-center transition-colors hover:border-violet-400/40 hover:bg-slate-800/70">
                        <div className="w-12 h-12 rounded-lg bg-violet-500/10 flex items-center justify-center text-violet-400 group-hover:scale-110 transition-transform">
                            <FileText className="w-6 h-6" />
                        </div>
                        <div>
                            <span className="block text-sm font-bold text-slate-100">Desde cero</span>
                            <span className="block text-[10px] text-slate-500 mt-0.5">Uno por uno</span>
                        </div>
                    </button>
                    <button onClick={() => setModal('nuevo-pegado')} className="group flex flex-col items-center gap-3 rounded-xl border border-white/10 bg-slate-800/40 p-4 text-center transition-colors hover:border-cyan-400/40 hover:bg-slate-800/70">
                        <div className="w-12 h-12 rounded-lg bg-cyan-500/10 flex items-center justify-center text-cyan-400 group-hover:scale-110 transition-transform">
                            <ClipboardPaste className="w-6 h-6" />
                        </div>
                        <div>
                            <span className="block text-sm font-bold text-slate-100">Pegar texto</span>
                            <span className="block text-[10px] text-slate-500 mt-0.5">Copiado de Excel</span>
                        </div>
                    </button>
                    <button onClick={() => setModal('nuevo-excel')} className="group flex flex-col items-center gap-3 rounded-xl border border-emerald-400/20 bg-emerald-500/5 p-4 text-center transition-colors hover:border-emerald-400/50 hover:bg-emerald-500/10">
                        <div className="w-12 h-12 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400 group-hover:scale-110 transition-transform">
                            <FileSpreadsheet className="w-6 h-6" />
                        </div>
                        <div>
                            <span className="block text-sm font-bold text-emerald-100">Desde Excel</span>
                            <span className="block text-[10px] text-emerald-500 mt-0.5">.xlsx .csv .ods</span>
                        </div>
                    </button>
                    <button onClick={() => setModal('importar-json')} className="group flex flex-col items-center gap-3 rounded-xl border border-white/10 bg-slate-800/40 p-4 text-center transition-colors hover:border-blue-400/40 hover:bg-slate-800/70">
                        <div className="w-12 h-12 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-400 group-hover:scale-110 transition-transform">
                            <FileJson className="w-6 h-6" />
                        </div>
                        <div>
                            <span className="block text-sm font-bold text-slate-100">JSON existente</span>
                            <span className="block text-[10px] text-slate-500 mt-0.5">Pegar y editar</span>
                        </div>
                    </button>
                </div>
            </Card>

            {/* PROYECTOS */}
            <Card className="p-6">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                        📁 Mis proyectos
                    </h2>
                    {proyectos.length > 0 && <Badge variant="default">{proyectos.length}</Badge>}
                </div>

                {cargando ? (
                    <div className="py-12 flex justify-center">
                        <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-500/30 border-t-blue-500" />
                    </div>
                ) : proyectos.length === 0 ? (
                    <div className="py-12 text-center">
                        <Database className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                        <p className="text-sm font-bold text-slate-300">Aún no tienes proyectos</p>
                        <p className="text-xs text-slate-500 mt-1">Crea uno arriba para comenzar</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {proyectos.map(p => (
                            <TarjetaProyecto
                                key={p.id}
                                proyecto={p}
                                onAbrir={() => setProyectoAbierto(p)}
                                onDuplicar={async () => {
                                    await duplicarProyecto(p.id!);
                                    cargar();
                                }}
                                onEliminar={async () => {
                                    if (!confirm(`¿Eliminar "${p.nombreCliente}"?\n\nEsta acción no se puede deshacer.`)) return;
                                    await eliminarProyecto(p.id!);
                                    cargar();
                                }}
                            />
                        ))}
                    </div>
                )}
            </Card>

            {/* MODALES */}
            <Modal
                open={modal !== null}
                onClose={() => { setModal(null); setNombreNuevo(''); setJsonPegado(''); setErrorImport(null); }}
                title={
                    modal === 'nuevo-manual' ? 'Nuevo proyecto manual' :
                        modal === 'nuevo-pegado' ? 'Nuevo proyecto con pegado' :
                            modal === 'nuevo-excel' ? 'Nuevo proyecto desde Excel' : 'Importar JSON existente'
                }
                size={modal === 'importar-json' ? 'lg' : 'md'}
                footer={
                    modal !== 'importar-json' ? (
                        <>
                            <Button variant="ghost" onClick={() => { setModal(null); setNombreNuevo(''); }}>Cancelar</Button>
                            <Button onClick={() => crearYAbrir(modal as 'manual' | 'pegado' | 'excel')} disabled={!nombreNuevo.trim()}>
                                Crear
                            </Button>
                        </>
                    ) : (
                        <>
                            <Button variant="ghost" onClick={() => { setModal(null); setJsonPegado(''); setErrorImport(null); }}>Cancelar</Button>
                            <Button onClick={manejarImportarJSON} disabled={!jsonPegado.trim()}>
                                Importar
                            </Button>
                        </>
                    )
                }
            >
                {modal === 'importar-json' ? (
                    <div className="space-y-4">
                        <div>
                            <label className="block text-xs font-medium text-slate-400 mb-1.5">Pega el JSON aquí</label>
                            <textarea
                                value={jsonPegado}
                                onChange={(e) => { setJsonPegado(e.target.value); setErrorImport(null); }}
                                className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs font-mono text-slate-100 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 h-64"
                                placeholder='{"version":1,"productos":[{...}]}'
                            />
                        </div>
                        {errorImport && <p className="text-xs font-bold text-rose-400">⚠️ {errorImport}</p>}
                    </div>
                ) : (
                    <div className="space-y-4">
                        <div>
                            <label className="block text-xs font-medium text-slate-400 mb-1.5">Nombre del cliente</label>
                            <Input
                                value={nombreNuevo}
                                onChange={(e) => setNombreNuevo(e.target.value)}
                                onKeyDown={(e) => { if (e.key === 'Enter') crearYAbrir(modal as 'manual' | 'pegado' | 'excel'); }}
                                placeholder='Ej: Panadería "Juan"'
                                autoFocus
                            />
                            {modal !== 'nuevo-manual' && (
                                <p className="mt-2 text-[11px] text-slate-500">
                                    Se abrirá el proyecto con el panel de {modal === 'nuevo-pegado' ? 'pegado' : 'Excel'} listo.
                                </p>
                            )}
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    );
}
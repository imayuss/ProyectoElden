import React, { useState, useMemo } from 'react';
import {
  ArrowLeft, Plus, Edit2, Trash2, Users, Shield, Clock, Activity,
  ChevronRight, Search, CheckCircle, XCircle, Eye, Calendar,
  ToggleLeft, ToggleRight, AlertTriangle, Star, UserCheck
} from 'lucide-react';
import { useData } from '../../contexts/DataContext';
import { Employee } from '../../types';
import { DocumentTypeManagement } from './DocumentTypeManagement';
import { PositionManagement } from './PositionManagement';

// ─── Types ────────────────────────────────────────────────────────────────────

type MainView = 'dashboard' | 'list' | 'add' | 'edit' | 'delete' | 'roles' | 'activity' | 'shifts';

type Role = 'admin' | 'receptionist' | 'supervisor' | 'maintenance' | 'cashier';
type Permission =
  | 'manage_reservations' | 'view_reports' | 'manage_clients'
  | 'manage_employees' | 'manage_fields' | 'view_payments'
  | 'manage_payments' | 'manage_settings';

interface EmployeeRole {
  employeeId: string;
  role: Role;
  permissions: Permission[];
  assignedAt: string;
}

interface ShiftEntry {
  id: string;
  employeeId: string;
  day: string;
  startTime: string;
  endTime: string;
  fieldId?: string;
  notes?: string;
}

interface ActivityLog {
  id: string;
  employeeId: string;
  action: string;
  details: string;
  timestamp: string;
  category: 'reservation' | 'system' | 'payment' | 'client';
}

// ─── Constants ────────────────────────────────────────────────────────────────

const ROLES: { value: Role; label: string; color: string; description: string }[] = [
  { value: 'admin',        label: 'Administrador',  color: 'bg-purple-500/20 text-purple-300 border-purple-500/30', description: 'Acceso completo al sistema' },
  { value: 'supervisor',   label: 'Supervisor',     color: 'bg-blue-500/20 text-blue-300 border-blue-500/30',       description: 'Supervisa operaciones diarias' },
  { value: 'receptionist', label: 'Recepcionista',  color: 'bg-green-500/20 text-green-300 border-green-500/30',    description: 'Gestión de reservas y clientes' },
  { value: 'cashier',      label: 'Cajero',         color: 'bg-amber-500/20 text-amber-300 border-amber-500/30',    description: 'Manejo de pagos y cobros' },
  { value: 'maintenance',  label: 'Mantenimiento',  color: 'bg-red-500/20 text-red-300 border-red-500/30',          description: 'Mantenimiento de instalaciones' },
];

const PERMISSIONS: { value: Permission; label: string; icon: string }[] = [
  { value: 'manage_reservations', label: 'Gestionar Reservas',  icon: '📅' },
  { value: 'view_reports',        label: 'Ver Informes',        icon: '📊' },
  { value: 'manage_clients',      label: 'Gestionar Clientes',  icon: '👥' },
  { value: 'manage_employees',    label: 'Gestionar Empleados', icon: '🏢' },
  { value: 'manage_fields',       label: 'Gestionar Canchas',   icon: '🏟️' },
  { value: 'view_payments',       label: 'Ver Pagos',           icon: '💳' },
  { value: 'manage_payments',     label: 'Procesar Pagos',      icon: '💰' },
  { value: 'manage_settings',     label: 'Configuración',       icon: '⚙️' },
];

const ROLE_DEFAULT_PERMISSIONS: Record<Role, Permission[]> = {
  admin:        ['manage_reservations','view_reports','manage_clients','manage_employees','manage_fields','view_payments','manage_payments','manage_settings'],
  supervisor:   ['manage_reservations','view_reports','manage_clients','manage_fields','view_payments'],
  receptionist: ['manage_reservations','manage_clients','view_payments'],
  cashier:      ['view_payments','manage_payments','manage_reservations'],
  maintenance:  ['manage_fields'],
};

const DAYS = ['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];

const DEMO_ACTIVITY: ActivityLog[] = [
  { id: 'a1', employeeId: '', action: 'Reserva confirmada', details: 'Cancha Sintética Norte — 18:00', timestamp: '2025-06-05T14:32:00', category: 'reservation' },
  { id: 'a2', employeeId: '', action: 'Pago registrado',    details: '$90,000 — Efectivo',            timestamp: '2025-06-05T13:15:00', category: 'payment'     },
  { id: 'a3', employeeId: '', action: 'Cliente registrado', details: 'Juan Pérez — CC 1234567',       timestamp: '2025-06-05T11:00:00', category: 'client'      },
  { id: 'a4', employeeId: '', action: 'Reserva cancelada',  details: 'Cancha Multiuso — 20:00',       timestamp: '2025-06-04T17:45:00', category: 'reservation' },
  { id: 'a5', employeeId: '', action: 'Inicio de sesión',   details: 'Acceso desde 192.168.1.10',     timestamp: '2025-06-04T08:00:00', category: 'system'      },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function useLocalStorage<T>(key: string, initial: T): [T, (v: T | ((prev: T) => T)) => void] {
  const [state, setState] = useState<T>(() => {
    try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : initial; } catch { return initial; }
  });
  const set = (v: T | ((prev: T) => T)) => {
    setState(prev => {
      const next = typeof v === 'function' ? (v as (p: T) => T)(prev) : v;
      try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* quota */ }
      return next;
    });
  };
  return [state, set];
}

function getRoleBadge(role: Role) {
  return ROLES.find(r => r.value === role) ?? ROLES[2];
}

function formatTs(ts: string) {
  const d = new Date(ts);
  return d.toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' });
}

function catColor(cat: ActivityLog['category']) {
  return { reservation: 'text-green-400', payment: 'text-amber-400', client: 'text-blue-400', system: 'text-gray-400' }[cat];
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function StatCard({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string | number; sub?: string }) {
  return (
    <div className="bg-white/10 backdrop-blur-sm rounded-xl p-5 flex items-start gap-4">
      <div className="p-2 bg-white/10 rounded-lg">{icon}</div>
      <div>
        <p className="text-gray-400 text-sm">{label}</p>
        <p className="text-white font-bold text-2xl">{value}</p>
        {sub && <p className="text-gray-400 text-xs mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

function NavCard({ icon, label, sub, onClick, accent }: { icon: React.ReactNode; label: string; sub: string; onClick: () => void; accent: string }) {
  return (
    <button onClick={onClick}
      className="bg-white/10 backdrop-blur-sm rounded-xl p-6 hover:bg-white/20 transition-all duration-300 text-left group w-full flex items-center gap-4"
    >
      <div className={`p-3 rounded-xl ${accent} group-hover:scale-110 transition-transform`}>{icon}</div>
      <div className="flex-1 min-w-0">
        <h3 className="text-white font-bold text-lg">{label}</h3>
        <p className="text-gray-400 text-sm">{sub}</p>
      </div>
      <ChevronRight className="w-5 h-5 text-gray-500 group-hover:text-white transition-colors" />
    </button>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

interface Props { onBack: () => void; }

export const EmployeeManagement: React.FC<Props> = ({ onBack }) => {
  const { employees, positions, documentTypes, fields, addEmployee, updateEmployee, deleteEmployee } = useData() as any;

  const [view, setView] = useState<MainView>('dashboard');
  const [selected, setSelected] = useState<Employee | null>(null);
  const [search, setSearch] = useState('');

  // Persistent local state for new features
  const [roles, setRoles] = useLocalStorage<EmployeeRole[]>('elden_emp_roles', []);
  const [shifts, setShifts] = useLocalStorage<ShiftEntry[]>('elden_emp_shifts', []);

  const [showDocumentType, setShowDocumentType] = useState(false);
  const [showPosition, setShowPosition]     = useState(false);

  // Form state
  const emptyForm = { name: '', documentType: '', documentNumber: '', positionId: '', phone: '', email: '', password: '' };
  const [form, setForm] = useState(emptyForm);
  const setF = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  // Role editor state
  const [editRoleFor, setEditRoleFor] = useState<string>('');
  const [roleValue,   setRoleValue]   = useState<Role>('receptionist');
  const [rolePerms,   setRolePerms]   = useState<Permission[]>([]);

  // Shift editor state
  const emptyShift = { employeeId: '', day: 'Lunes', startTime: '08:00', endTime: '16:00', notes: '' };
  const [shiftForm, setShiftForm] = useState(emptyShift);
  const setSF = (k: string, v: string) => setShiftForm(f => ({ ...f, [k]: v }));

  // ─── Derived ──────────────────────────────────────────────────────────────

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return (employees as Employee[]).filter(e =>
      e.name.toLowerCase().includes(q) ||
      (e.email ?? '').toLowerCase().includes(q)
    );
  }, [employees, search]);

  const getDocTypeName = (id: string) => {
    const d = documentTypes?.find((dt: any) => dt.id === id);
    return d ? `${d.code} - ${d.name}` : id;
  };
  const getPosName = (id: string) => {
    const p = positions?.find((pos: any) => pos.id === id);
    return p ? p.name : id;
  };
  const getEmpRole = (id: string) => roles.find(r => r.employeeId === id);
  const getEmpShifts = (id: string) => shifts.filter(s => s.employeeId === id);

  // ─── Handlers ─────────────────────────────────────────────────────────────

  const handleEdit = (emp: Employee) => {
    setSelected(emp);
    setForm({ name: emp.name, documentType: emp.documentType, documentNumber: emp.documentNumber, positionId: emp.positionId, phone: emp.phone, email: emp.email || '', password: '' });
    setView('edit');
  };

  const handleDelete = (emp: Employee) => { setSelected(emp); setView('delete'); };

  const handleViewRoles = (emp: Employee) => {
    setSelected(emp);
    const existing = getEmpRole(emp.id!);
    setEditRoleFor(emp.id!);
    setRoleValue(existing?.role ?? 'receptionist');
    setRolePerms(existing?.permissions ?? ROLE_DEFAULT_PERMISSIONS['receptionist']);
    setView('roles');
  };

  const handleViewActivity = (emp: Employee) => { setSelected(emp); setView('activity'); };
  const handleViewShifts   = (emp: Employee) => { setSelected(emp); setShiftForm({ ...emptyShift, employeeId: emp.id! }); setView('shifts'); };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (view === 'add') {
      await addEmployee({ name: form.name, documentType: form.documentType, documentNumber: form.documentNumber, positionId: form.positionId, phone: form.phone, email: form.email, isActive: true, password: form.password });
    } else if (view === 'edit' && selected) {
      await updateEmployee(selected.id, { name: form.name, documentType: form.documentType, documentNumber: form.documentNumber, positionId: form.positionId, phone: form.phone, email: form.email });
    }
    setView('list');
    setForm(emptyForm);
    setSelected(null);
  };

  const confirmDelete = async () => {
    if (selected) { await deleteEmployee(selected.id); setView('list'); setSelected(null); }
  };

  const saveRole = () => {
    setRoles(prev => {
      const next = prev.filter(r => r.employeeId !== editRoleFor);
      return [...next, { employeeId: editRoleFor, role: roleValue, permissions: rolePerms, assignedAt: new Date().toISOString() }];
    });
    setView('list');
  };

  const togglePerm = (p: Permission) => {
    setRolePerms(prev => prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p]);
  };

  const applyRoleDefaults = (r: Role) => {
    setRoleValue(r);
    setRolePerms(ROLE_DEFAULT_PERMISSIONS[r]);
  };

  const addShift = () => {
    if (!shiftForm.employeeId || !shiftForm.day) return;
    setShifts(prev => [...prev, { id: Date.now().toString(), ...shiftForm }]);
    setShiftForm(prev => ({ ...prev, day: 'Lunes', startTime: '08:00', endTime: '16:00', notes: '' }));
  };

  const removeShift = (id: string) => setShifts(prev => prev.filter(s => s.id !== id));

  const toggleActive = async (emp: Employee) => {
    await updateEmployee(emp.id, { isActive: !emp.isActive });
  };

  // ─── Sub-views ────────────────────────────────────────────────────────────

  if (showDocumentType) return <DocumentTypeManagement onBack={() => setShowDocumentType(false)} />;
  if (showPosition)     return <PositionManagement     onBack={() => setShowPosition(false)} />;

  // ── Dashboard ──────────────────────────────────────────────────────────────
  if (view === 'dashboard') {
    const active = (employees as Employee[]).filter(e => e.isActive).length;
    return (
      <div className="p-8 max-w-6xl mx-auto space-y-8">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="flex items-center gap-2 text-green-400 hover:text-green-300 transition-colors">
            <ArrowLeft className="w-5 h-5" /> Volver
          </button>
          <div>
            <h1 className="text-3xl font-bold text-white">Panel de Empleados</h1>
            <p className="text-gray-400 text-sm mt-0.5">Gestiona tu equipo de trabajo</p>
          </div>
          <Users className="w-8 h-8 text-green-400 ml-auto" />
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard icon={<Users className="w-5 h-5 text-white"/>}  label="Total Empleados" value={(employees as Employee[]).length} />
          <StatCard icon={<CheckCircle className="w-5 h-5 text-green-400"/>} label="Activos" value={active} />
          <StatCard icon={<XCircle className="w-5 h-5 text-red-400"/>} label="Inactivos" value={(employees as Employee[]).length - active} />
          <StatCard icon={<Shield className="w-5 h-5 text-purple-400"/>} label="Con Rol Asignado" value={roles.length} />
        </div>

        {/* Nav cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <NavCard icon={<Users className="w-6 h-6 text-white"/>}    label="Gestión de Empleados" sub="Agregar, editar y eliminar empleados" onClick={() => setView('list')}     accent="bg-green-600" />
          <NavCard icon={<Shield className="w-6 h-6 text-white"/>}   label="Roles y Permisos"     sub="Asignar roles y controlar accesos"   onClick={() => setView('list')}     accent="bg-purple-600" />
          <NavCard icon={<Clock className="w-6 h-6 text-white"/>}    label="Turnos de Trabajo"    sub="Horarios y asignación de turnos"     onClick={() => setView('list')}     accent="bg-blue-600" />
          <NavCard icon={<Activity className="w-6 h-6 text-white"/>} label="Registro de Actividad" sub="Historial de acciones del equipo"   onClick={() => setView('list')}     accent="bg-amber-600" />
        </div>

        <button onClick={() => { setForm(emptyForm); setView('add'); }} className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white font-semibold py-3 rounded-xl transition-colors">
          <Plus className="w-5 h-5" /> Agregar Nuevo Empleado
        </button>
      </div>
    );
  }

  // ── Employee list ──────────────────────────────────────────────────────────
  if (view === 'list') {
    return (
      <div className="p-8 max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <button onClick={() => setView('dashboard')} className="flex items-center gap-2 text-green-400 hover:text-green-300 transition-colors">
            <ArrowLeft className="w-5 h-5" /> Volver
          </button>
          <h1 className="text-3xl font-bold text-white">Empleados</h1>
          <button onClick={() => { setForm(emptyForm); setView('add'); }} className="ml-auto flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
            <Plus className="w-4 h-4" /> Nuevo empleado
          </button>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400"/>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar por nombre o correo…"
            className="w-full pl-10 pr-4 py-2.5 bg-gray-800 border border-gray-600 rounded-lg text-white text-sm focus:ring-2 focus:ring-green-500 focus:border-transparent" />
        </div>

        {/* Table */}
        {filtered.length > 0 ? (
          <div className="bg-white/10 backdrop-blur-sm rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-800/50">
                  <tr>
                    {['Empleado', 'Documento', 'Cargo', 'Rol', 'Estado', 'Acciones'].map(h => (
                      <th key={h} className="px-5 py-3 text-left text-gray-300 font-medium text-sm">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-700/50">
                  {filtered.map(emp => {
                    const empRole = getEmpRole(emp.id!);
                    const rb = empRole ? getRoleBadge(empRole.role) : null;
                    return (
                      <tr key={emp.id} className="hover:bg-white/5 transition-colors">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-green-600/30 flex items-center justify-center text-green-400 font-bold text-sm">
                              {emp.name.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <p className="text-white font-medium text-sm">{emp.name}</p>
                              <p className="text-gray-400 text-xs">{emp.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4 text-gray-300 text-sm">{getDocTypeName(emp.documentType)} · {emp.documentNumber}</td>
                        <td className="px-5 py-4 text-gray-300 text-sm">{getPosName(emp.positionId)}</td>
                        <td className="px-5 py-4">
                          {rb ? (
                            <span className={`px-2 py-1 rounded-full text-xs font-medium border ${rb.color}`}>{rb.label}</span>
                          ) : (
                            <span className="text-gray-500 text-xs">Sin asignar</span>
                          )}
                        </td>
                        <td className="px-5 py-4">
                          <button onClick={() => toggleActive(emp)} className="flex items-center gap-1.5 group">
                            {emp.isActive
                              ? <><ToggleRight className="w-5 h-5 text-green-400"/><span className="text-green-400 text-xs">Activo</span></>
                              : <><ToggleLeft  className="w-5 h-5 text-gray-500"/><span className="text-gray-500 text-xs">Inactivo</span></>
                            }
                          </button>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <button onClick={() => handleEdit(emp)}         title="Editar"    className="p-1.5 bg-blue-600/20   text-blue-400   rounded hover:bg-blue-600/40   transition-colors"><Edit2    className="w-3.5 h-3.5"/></button>
                            <button onClick={() => handleViewRoles(emp)}    title="Roles"     className="p-1.5 bg-purple-600/20 text-purple-400 rounded hover:bg-purple-600/40 transition-colors"><Shield   className="w-3.5 h-3.5"/></button>
                            <button onClick={() => handleViewShifts(emp)}   title="Turnos"    className="p-1.5 bg-teal-600/20   text-teal-400   rounded hover:bg-teal-600/40   transition-colors"><Clock    className="w-3.5 h-3.5"/></button>
                            <button onClick={() => handleViewActivity(emp)} title="Actividad" className="p-1.5 bg-amber-600/20  text-amber-400  rounded hover:bg-amber-600/40  transition-colors"><Activity className="w-3.5 h-3.5"/></button>
                            <button onClick={() => handleDelete(emp)}       title="Eliminar"  className="p-1.5 bg-red-600/20    text-red-400    rounded hover:bg-red-600/40    transition-colors"><Trash2   className="w-3.5 h-3.5"/></button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-12 text-center">
            <Users className="w-14 h-14 text-gray-500 mx-auto mb-3"/>
            <h3 className="text-white font-bold text-lg mb-1">
              {search ? 'Sin resultados' : 'No hay empleados registrados'}
            </h3>
            <p className="text-gray-400 text-sm mb-5">
              {search ? 'Intenta con otro término de búsqueda' : 'Comienza agregando el primer empleado'}
            </p>
            {!search && (
              <button onClick={() => { setForm(emptyForm); setView('add'); }} className="bg-green-600 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-green-700 transition-colors">
                Agregar Empleado
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  // ── Add / Edit form ────────────────────────────────────────────────────────
  if (view === 'add' || view === 'edit') {
    return (
      <div className="p-8 max-w-4xl mx-auto">
        <div className="flex items-center gap-4 mb-8">
          <button onClick={() => setView('list')} className="flex items-center gap-2 text-green-400 hover:text-green-300 transition-colors">
            <ArrowLeft className="w-5 h-5" /> Volver
          </button>
          <h1 className="text-3xl font-bold text-white">{view === 'add' ? 'Agregar Empleado' : 'Editar Empleado'}</h1>
        </div>

        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-8">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Name */}
              <div className="md:col-span-2">
                <label className="block text-white font-medium mb-2">Nombre completo</label>
                <input type="text" required value={form.name} onChange={e => setF('name', e.target.value)}
                  className="w-full px-4 py-3 bg-gray-800 border border-gray-600 rounded-lg text-white focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  placeholder="Nombre completo del empleado" />
              </div>

              {/* Document type */}
              <div>
                <label className="block text-white font-medium mb-2">Tipo de Documento</label>
                <div className="flex gap-2">
                  <select required value={form.documentType} onChange={e => setF('documentType', e.target.value)}
                    className="flex-1 px-4 py-3 bg-gray-800 border border-gray-600 rounded-lg text-white focus:ring-2 focus:ring-green-500">
                    <option value="">Seleccionar tipo</option>
                    {documentTypes?.map((dt: any) => <option key={dt.id} value={dt.id}>{dt.code} - {dt.name}</option>)}
                  </select>
                  <button type="button" onClick={() => setShowDocumentType(true)} className="px-3 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"><Plus className="w-5 h-5"/></button>
                </div>
              </div>

              {/* Document number */}
              <div>
                <label className="block text-white font-medium mb-2">Número de Documento</label>
                <input type="text" required value={form.documentNumber} onChange={e => setF('documentNumber', e.target.value)}
                  className="w-full px-4 py-3 bg-gray-800 border border-gray-600 rounded-lg text-white focus:ring-2 focus:ring-green-500"
                  placeholder="1113592521" />
              </div>

              {/* Position */}
              <div>
                <label className="block text-white font-medium mb-2">Cargo</label>
                <div className="flex gap-2">
                  <select required value={form.positionId} onChange={e => setF('positionId', e.target.value)}
                    className="flex-1 px-4 py-3 bg-gray-800 border border-gray-600 rounded-lg text-white focus:ring-2 focus:ring-green-500">
                    <option value="">Seleccionar cargo</option>
                    {positions?.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                  <button type="button" onClick={() => setShowPosition(true)} className="px-3 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"><Plus className="w-5 h-5"/></button>
                </div>
              </div>

              {/* Phone */}
              <div>
                <label className="block text-white font-medium mb-2">Teléfono</label>
                <input type="tel" required value={form.phone} onChange={e => setF('phone', e.target.value)}
                  className="w-full px-4 py-3 bg-gray-800 border border-gray-600 rounded-lg text-white focus:ring-2 focus:ring-green-500"
                  placeholder="3168134245" />
              </div>

              {/* Email */}
              <div>
                <label className="block text-white font-medium mb-2">Correo Electrónico</label>
                <input type="email" required value={form.email} onChange={e => setF('email', e.target.value)}
                  className="w-full px-4 py-3 bg-gray-800 border border-gray-600 rounded-lg text-white focus:ring-2 focus:ring-green-500"
                  placeholder="empleado@elden.com" />
              </div>

              {/* Password (add only) */}
              {view === 'add' && (
                <div>
                  <label className="block text-white font-medium mb-2">Contraseña</label>
                  <input type="password" required value={form.password} onChange={e => setF('password', e.target.value)}
                    className="w-full px-4 py-3 bg-gray-800 border border-gray-600 rounded-lg text-white focus:ring-2 focus:ring-green-500"
                    placeholder="Contraseña de acceso" />
                </div>
              )}
            </div>

            <div className="flex gap-3 pt-4">
              <button type="submit" className="bg-green-600 text-white px-8 py-3 rounded-lg font-medium hover:bg-green-700 transition-colors">
                {view === 'add' ? 'Crear Empleado' : 'Guardar Cambios'}
              </button>
              <button type="button" onClick={() => setView('list')} className="bg-gray-700 text-white px-8 py-3 rounded-lg font-medium hover:bg-gray-600 transition-colors">
                Cancelar
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // ── Delete confirmation ────────────────────────────────────────────────────
  if (view === 'delete') {
    return (
      <div className="p-8 max-w-lg mx-auto">
        <button onClick={() => setView('list')} className="flex items-center gap-2 text-green-400 hover:text-green-300 transition-colors mb-8">
          <ArrowLeft className="w-5 h-5" /> Volver
        </button>
        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-10 text-center">
          <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-5">
            <AlertTriangle className="w-8 h-8 text-red-400"/>
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">¿Eliminar empleado?</h2>
          <p className="text-gray-300 mb-1">Esta acción eliminará permanentemente a</p>
          <p className="text-white font-bold text-lg mb-1">{selected?.name}</p>
          <p className="text-red-400 text-sm mb-8">Esta acción no se puede deshacer.</p>
          <div className="flex justify-center gap-3">
            <button onClick={confirmDelete} className="bg-red-600 text-white px-8 py-3 rounded-lg font-medium hover:bg-red-700 transition-colors">Eliminar</button>
            <button onClick={() => setView('list')} className="bg-gray-700 text-white px-8 py-3 rounded-lg font-medium hover:bg-gray-600 transition-colors">Cancelar</button>
          </div>
        </div>
      </div>
    );
  }

  // ── Roles & Permissions ────────────────────────────────────────────────────
  if (view === 'roles') {
    return (
      <div className="p-8 max-w-3xl mx-auto space-y-6">
        <div className="flex items-center gap-4">
          <button onClick={() => setView('list')} className="flex items-center gap-2 text-green-400 hover:text-green-300 transition-colors">
            <ArrowLeft className="w-5 h-5" /> Volver
          </button>
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2"><Shield className="w-6 h-6 text-purple-400"/> Roles y Permisos</h1>
            <p className="text-gray-400 text-sm">{selected?.name}</p>
          </div>
        </div>

        {/* Role selector */}
        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-6">
          <h2 className="text-white font-semibold mb-4 flex items-center gap-2"><Star className="w-4 h-4 text-amber-400"/> Seleccionar Rol</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {ROLES.map(r => (
              <button key={r.value} onClick={() => applyRoleDefaults(r.value)}
                className={`flex items-start gap-3 p-4 rounded-lg border transition-all text-left ${
                  roleValue === r.value ? 'border-green-500 bg-green-500/10' : 'border-gray-700 bg-gray-800/50 hover:border-gray-500'
                }`}
              >
                <div className={`mt-0.5 w-3 h-3 rounded-full border-2 flex-shrink-0 ${roleValue === r.value ? 'bg-green-400 border-green-400' : 'border-gray-500'}`}/>
                <div>
                  <span className={`text-sm font-semibold px-2 py-0.5 rounded-full border ${r.color}`}>{r.label}</span>
                  <p className="text-gray-400 text-xs mt-1">{r.description}</p>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Permissions */}
        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-6">
          <h2 className="text-white font-semibold mb-4 flex items-center gap-2"><UserCheck className="w-4 h-4 text-blue-400"/> Permisos Individuales</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {PERMISSIONS.map(p => (
              <label key={p.value} className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                rolePerms.includes(p.value) ? 'border-green-500/50 bg-green-500/10' : 'border-gray-700 bg-gray-800/50 hover:border-gray-500'
              }`}>
                <input type="checkbox" checked={rolePerms.includes(p.value)} onChange={() => togglePerm(p.value)} className="sr-only"/>
                <div className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${
                  rolePerms.includes(p.value) ? 'bg-green-500 border-green-500' : 'border-gray-500'
                }`}>
                  {rolePerms.includes(p.value) && <svg className="w-3 h-3 text-white" viewBox="0 0 12 12"><path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round"/></svg>}
                </div>
                <span className="text-sm mr-1">{p.icon}</span>
                <span className="text-gray-200 text-sm">{p.label}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="flex gap-3">
          <button onClick={saveRole} className="bg-purple-600 text-white px-8 py-3 rounded-lg font-medium hover:bg-purple-700 transition-colors">
            Guardar Rol
          </button>
          <button onClick={() => setView('list')} className="bg-gray-700 text-white px-8 py-3 rounded-lg font-medium hover:bg-gray-600 transition-colors">
            Cancelar
          </button>
        </div>
      </div>
    );
  }

  // ── Activity Log ───────────────────────────────────────────────────────────
  if (view === 'activity') {
    const logs: ActivityLog[] = DEMO_ACTIVITY.map((a, i) => ({ ...a, employeeId: selected?.id ?? '', id: `a${i}` }));
    return (
      <div className="p-8 max-w-3xl mx-auto space-y-6">
        <div className="flex items-center gap-4">
          <button onClick={() => setView('list')} className="flex items-center gap-2 text-green-400 hover:text-green-300 transition-colors">
            <ArrowLeft className="w-5 h-5" /> Volver
          </button>
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2"><Activity className="w-6 h-6 text-amber-400"/> Registro de Actividad</h1>
            <p className="text-gray-400 text-sm">{selected?.name}</p>
          </div>
        </div>

        {/* Legend */}
        <div className="flex gap-4 flex-wrap">
          {[['reservation','Reserva','text-green-400'],['payment','Pago','text-amber-400'],['client','Cliente','text-blue-400'],['system','Sistema','text-gray-400']].map(([cat, label, cls]) => (
            <span key={cat} className="flex items-center gap-1.5 text-sm">
              <span className={`w-2 h-2 rounded-full ${cls.replace('text-','bg-')}`}/>
              <span className="text-gray-400">{label}</span>
            </span>
          ))}
        </div>

        <div className="bg-white/10 backdrop-blur-sm rounded-xl overflow-hidden">
          {logs.length === 0 ? (
            <div className="p-10 text-center">
              <Eye className="w-12 h-12 text-gray-500 mx-auto mb-3"/>
              <p className="text-gray-400">No hay actividad registrada aún</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-700/50">
              {logs.map(log => (
                <div key={log.id} className="flex items-start gap-4 px-6 py-4 hover:bg-white/5 transition-colors">
                  <div className={`w-2 h-2 rounded-full mt-2 flex-shrink-0 ${catColor(log.category).replace('text-','bg-')}`}/>
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm font-medium">{log.action}</p>
                    <p className="text-gray-400 text-xs mt-0.5">{log.details}</p>
                  </div>
                  <span className="text-gray-500 text-xs flex-shrink-0 mt-0.5">{formatTs(log.timestamp)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <p className="text-gray-500 text-xs text-center">* Actividad de demostración. Integra con tu backend para datos reales.</p>
      </div>
    );
  }

  // ── Shifts ─────────────────────────────────────────────────────────────────
  if (view === 'shifts') {
    const empShifts = selected ? getEmpShifts(selected.id!) : [];
    return (
      <div className="p-8 max-w-3xl mx-auto space-y-6">
        <div className="flex items-center gap-4">
          <button onClick={() => setView('list')} className="flex items-center gap-2 text-green-400 hover:text-green-300 transition-colors">
            <ArrowLeft className="w-5 h-5" /> Volver
          </button>
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2"><Clock className="w-6 h-6 text-teal-400"/> Turnos de Trabajo</h1>
            <p className="text-gray-400 text-sm">{selected?.name}</p>
          </div>
        </div>

        {/* Add shift form */}
        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-6 space-y-4">
          <h2 className="text-white font-semibold flex items-center gap-2"><Calendar className="w-4 h-4 text-teal-400"/> Agregar Turno</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="text-gray-400 text-xs mb-1 block">Día</label>
              <select value={shiftForm.day} onChange={e => setSF('day', e.target.value)}
                className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white text-sm focus:ring-2 focus:ring-teal-500">
                {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="text-gray-400 text-xs mb-1 block">Inicio</label>
              <input type="time" value={shiftForm.startTime} onChange={e => setSF('startTime', e.target.value)}
                className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white text-sm focus:ring-2 focus:ring-teal-500"/>
            </div>
            <div>
              <label className="text-gray-400 text-xs mb-1 block">Fin</label>
              <input type="time" value={shiftForm.endTime} onChange={e => setSF('endTime', e.target.value)}
                className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white text-sm focus:ring-2 focus:ring-teal-500"/>
            </div>
            <div>
              <label className="text-gray-400 text-xs mb-1 block">Cancha (opc.)</label>
              <select value={shiftForm.fieldId ?? ''} onChange={e => setSF('fieldId', e.target.value)}
                className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white text-sm focus:ring-2 focus:ring-teal-500">
                <option value="">Todas</option>
                {fields?.map((f: any) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="text-gray-400 text-xs mb-1 block">Notas (opcional)</label>
            <input type="text" value={shiftForm.notes} onChange={e => setSF('notes', e.target.value)}
              placeholder="Observaciones del turno…"
              className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white text-sm focus:ring-2 focus:ring-teal-500"/>
          </div>
          <button onClick={addShift} className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-5 py-2.5 rounded-lg text-sm font-medium transition-colors">
            <Plus className="w-4 h-4"/> Agregar Turno
          </button>
        </div>

        {/* Weekly grid */}
        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-6">
          <h2 className="text-white font-semibold mb-4">Horario Semanal</h2>
          {empShifts.length === 0 ? (
            <div className="py-8 text-center">
              <Clock className="w-10 h-10 text-gray-500 mx-auto mb-2"/>
              <p className="text-gray-400 text-sm">No hay turnos asignados</p>
            </div>
          ) : (
            <div className="space-y-2">
              {DAYS.map(day => {
                const dayShifts = empShifts.filter(s => s.day === day);
                if (dayShifts.length === 0) return null;
                return (
                  <div key={day} className="flex items-start gap-3">
                    <span className="text-gray-400 text-sm w-24 flex-shrink-0 pt-1.5">{day}</span>
                    <div className="flex gap-2 flex-wrap flex-1">
                      {dayShifts.map(s => (
                        <div key={s.id} className="flex items-center gap-2 bg-teal-500/20 border border-teal-500/30 px-3 py-1.5 rounded-lg">
                          <Clock className="w-3 h-3 text-teal-400"/>
                          <span className="text-teal-300 text-sm">{s.startTime} – {s.endTime}</span>
                          {s.notes && <span className="text-gray-400 text-xs">· {s.notes}</span>}
                          <button onClick={() => removeShift(s.id)} className="ml-1 text-gray-500 hover:text-red-400 transition-colors">
                            <XCircle className="w-3.5 h-3.5"/>
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  return null;
};

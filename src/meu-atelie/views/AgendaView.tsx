import React, { useState } from 'react';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { AgendaTask, Order, ArtisanProfile } from '../types';
import {
  CalendarDays,
  Plus,
  Check,
  Clock,
  Package,
  Calendar as CalendarIcon,
  Filter,
  Trash2,
  X,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  CalendarRange,
  Eye,
  CheckCircle2,
  ListFilter,
  CheckCircle,
} from 'lucide-react';

interface AgendaViewProps {
  tasks: AgendaTask[];
  orders: Order[];
  profile?: ArtisanProfile | null;
  onCreateTask: (task: Partial<AgendaTask>) => Promise<void>;
  onToggleTask: (id: string) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
  onViewOrder: (id: string) => void;
  onUpdateProfile?: (profile: Partial<ArtisanProfile>) => Promise<void>;
}

const DEFAULT_TASK_CATEGORIES = [
  'Produção',
  'Compras',
  'Entrega',
  'Geral',
];

export const AgendaView: React.FC<AgendaViewProps> = ({
  tasks,
  orders,
  profile,
  onCreateTask,
  onToggleTask,
  onDeleteTask,
  onViewOrder,
  onUpdateProfile,
}) => {
  // Requirement 6: "O calendário deverá ficar exclusivamente dentro de MINHA AGENDA.
  // Criar um botão: CALENDÁRIO DE ENCOMENDAS. Somente quando a artesã clicar nesse botão, abrir o calendário completo."
  const [showFullCalendarModal, setShowFullCalendarModal] = useState(false);
  const [calendarViewMode, setCalendarViewMode] = useState<'month' | 'week' | 'day' | 'year'>('month');

  // Calendar year/month navigation
  const [calYear, setCalYear] = useState(2026);
  const [calMonth, setCalMonth] = useState(9); // 0-indexed: 9 = Outubro

  const [selectedCalendarDate, setSelectedCalendarDate] = useState('2026-10-12');
  const [showNewTaskModal, setShowNewTaskModal] = useState(false);
  const [taskToDelete, setTaskToDelete] = useState<AgendaTask | null>(null);

  // Status Filter: todas, pendentes, concluídas
  const [taskFilter, setTaskFilter] = useState<'all' | 'pending' | 'completed'>('all');

  // Form state
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('2026-10-12');
  const [time, setTime] = useState('10:00');
  const [category, setCategory] = useState<string>('Produção');
  const [notes, setNotes] = useState('');

  // Custom Category State
  const [isAddingNewCategory, setIsAddingNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  const customTaskCategories = profile?.customTaskCategories || [];
  const existingTasksCategories = tasks.map((t) => t.category).filter(Boolean);
  const allAvailableTaskCategories = Array.from(
    new Set([...DEFAULT_TASK_CATEGORIES, ...customTaskCategories, ...existingTasksCategories])
  );

  const handleConfirmNewCategory = async () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    setCategory(trimmed);
    setIsAddingNewCategory(false);
    setNewCategoryName('');

    if (onUpdateProfile && !allAvailableTaskCategories.includes(trimmed)) {
      const updated = [...(profile?.customTaskCategories || []), trimmed];
      await onUpdateProfile({ customTaskCategories: updated });
    }
  };

  const monthNames = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  // Today reference
  const todayStr = '2026-10-12';

  // Section 12: "O QUE PRECISO FAZER HOJE?"
  const todayTasks = tasks.filter((t) => t.date === todayStr);
  const todayOrders = orders.filter((o) => o.deliveryDate === todayStr && o.productionStatus !== 'Cancelado');

  const filteredTasks = tasks.filter((t) => {
    if (taskFilter === 'pending') return !t.completed;
    if (taskFilter === 'completed') return t.completed;
    return true;
  });

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    await onCreateTask({
      title,
      date,
      time,
      category,
      notes,
    });

    setTitle('');
    setNotes('');
    setIsAddingNewCategory(false);
    setNewCategoryName('');
    setShowNewTaskModal(false);
  };

  const handlePrevMonth = () => {
    if (calMonth === 0) {
      setCalMonth(11);
      setCalYear((prev) => prev - 1);
    } else {
      setCalMonth((prev) => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (calMonth === 11) {
      setCalMonth(0);
      setCalYear((prev) => prev + 1);
    } else {
      setCalMonth((prev) => prev + 1);
    }
  };

  // Build month grid for currently selected calYear / calMonth
  const firstDayOfWeek = new Date(calYear, calMonth, 1).getDay(); // 0 = Sun
  const totalDaysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

  const daysGrid = Array.from({ length: totalDaysInMonth }, (_, i) => {
    const day = i + 1;
    const mStr = calMonth + 1 < 10 ? `0${calMonth + 1}` : `${calMonth + 1}`;
    const dStr = day < 10 ? `0${day}` : `${day}`;
    const dateStr = `${calYear}-${mStr}-${dStr}`;

    const dayOrders = orders.filter((o) => o.deliveryDate === dateStr && o.productionStatus !== 'Cancelado');
    const dayTasks = tasks.filter((t) => t.date === dateStr);

    return {
      day,
      dateStr,
      orders: dayOrders,
      tasks: dayTasks,
    };
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#7219B6] bg-[#F2E5FF] px-2.5 py-0.5 rounded-full inline-block mb-1.5 border border-[#BA66F2]/30">
            Organize seu Dia
          </span>
          <h1 className="font-serif font-bold text-2xl sm:text-3xl text-[#310B48] tracking-tight">
            Minha Agenda do Ateliê
          </h1>
          <p className="text-xs sm:text-sm text-stone-600 mt-1">
            Organizador diário de compromissos de costura, compras de tecidos e entregas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Requirement 6: O botão CALENDÁRIO DE ENCOMENDAS */}
          <button
            onClick={() => setShowFullCalendarModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white hover:bg-[#F2E5FF]/60 text-[#310B48] border-2 border-[#BA66F2] font-bold text-xs sm:text-sm shadow-sm transition cursor-pointer"
          >
            <CalendarRange className="w-4 h-4 text-[#E615A8]" />
            <span>CALENDÁRIO DE ENCOMENDAS</span>
          </button>

          <button
            onClick={() => setShowNewTaskModal(true)}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#7219B6] to-[#E615A8] text-white text-xs sm:text-sm font-bold shadow-md hover:shadow-lg transition cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Nova Tarefa</span>
          </button>
        </div>
      </div>

      {/* Requirement 12: Seção O QUE PRECISO FAZER HOJE? */}
      <div className="bg-gradient-to-br from-[#F2E5FF]/80 via-white to-white rounded-3xl p-6 border-2 border-[#BA66F2]/40 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#BA66F2]/20">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#E615A8] text-white flex items-center justify-center font-black shadow-xs">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif font-bold text-lg text-[#310B48]">
                O QUE PRECISO FAZER HOJE?
              </h2>
              <p className="text-xs text-stone-500">
                Tarefas prioritárias e entregas programadas para hoje ({todayStr}).
              </p>
            </div>
          </div>

          <span className="text-xs font-bold text-[#7219B6] bg-white px-3 py-1 rounded-full border border-[#BA66F2]/30">
            {todayTasks.filter((t) => !t.completed).length + todayOrders.filter((o) => o.productionStatus !== 'Entregue').length} pendentes
          </span>
        </div>

        {todayTasks.length === 0 && todayOrders.length === 0 ? (
          <div className="py-8 text-center text-xs text-stone-500">
            Nenhuma tarefa cadastrada para hoje. Aproveite para planejar suas próximas peças!
          </div>
        ) : (
          <div className="space-y-2.5">
            {/* Orders for delivery today */}
            {todayOrders.map((ord) => (
              <div
                key={`ord-${ord.id}`}
                className="p-3.5 rounded-2xl bg-white border border-[#E615A8]/50 shadow-2xs flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-[#E615A8]/15 text-[#E615A8] flex items-center justify-center shrink-0 font-bold">
                    <Package className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-[#310B48]">
                        ENTREGA HOJE: {ord.clientName}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E615A8] text-white">
                        {ord.id}
                      </span>
                    </div>
                    <p className="text-[11px] text-stone-600">
                      {ord.items[0]?.name || 'Peça Artesanal'} &bull; Status: <strong>{ord.productionStatus}</strong>
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => onViewOrder(ord.id)}
                  className="px-3 py-1.5 rounded-xl bg-[#F2E5FF] hover:bg-[#E615A8] text-[#7219B6] hover:text-white text-xs font-bold transition cursor-pointer"
                >
                  Ver Pedido
                </button>
              </div>
            ))}

            {/* Daily tasks */}
            {todayTasks.map((task) => (
              <div
                key={task.id}
                className={`p-3.5 rounded-2xl border transition flex items-center justify-between gap-3 ${
                  task.completed
                    ? 'bg-emerald-50/50 border-emerald-200/70 shadow-2xs'
                    : 'bg-white border-stone-200 shadow-2xs hover:border-[#BA66F2]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    onClick={() => onToggleTask(task.id)}
                    className={`w-6 h-6 rounded-lg border flex items-center justify-center transition cursor-pointer shrink-0 ${
                      task.completed
                        ? 'bg-emerald-600 border-emerald-600 text-white shadow-2xs'
                        : 'border-stone-300 hover:border-[#E615A8] bg-white'
                    }`}
                    title={task.completed ? 'Reabrir tarefa' : 'Concluir tarefa'}
                  >
                    {task.completed && <Check className="w-4 h-4 stroke-[3]" />}
                  </button>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p
                        className={`text-xs font-bold ${
                          task.completed ? 'line-through text-stone-500' : 'text-stone-900'
                        }`}
                      >
                        {task.title}
                      </p>
                      {task.completed ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200/60">
                          Concluída
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200/60">
                          Pendente
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-stone-500 mt-0.5 flex-wrap">
                      <span>{task.time || 'Sem horário'}</span>
                      <span>&bull;</span>
                      <span className="font-semibold text-[#7219B6] bg-[#F2E5FF] px-1.5 py-0.5 rounded-md">
                        {task.category}
                      </span>
                      {task.notes && <span>&bull; &ldquo;{task.notes}&rdquo;</span>}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => setTaskToDelete(task)}
                    className="p-2 rounded-xl text-rose-600 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200/80 shadow-2xs transition cursor-pointer"
                    title="Excluir tarefa permanentemente"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Lista Geral de Tarefas e Compromissos Cadastrados */}
      <div className="bg-white rounded-3xl p-6 border border-stone-200/90 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-100">
          <div>
            <h3 className="font-serif font-bold text-lg text-[#310B48]">
              Todas as Tarefas do Ateliê
            </h3>
            <p className="text-xs text-stone-500">
              Compras de materiais, corte de tecidos, bordados, embalagens e produção.
            </p>
          </div>

          {/* Filter Tabs: Todas, Pendentes, Concluídas */}
          <div className="flex items-center p-1 bg-stone-100 rounded-xl text-xs font-semibold self-start sm:self-center">
            <button
              onClick={() => setTaskFilter('all')}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
                taskFilter === 'all'
                  ? 'bg-[#310B48] text-white shadow-2xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <span>Todas</span>
              <span className="text-[10px] opacity-75 font-normal">({tasks.length})</span>
            </button>
            <button
              onClick={() => setTaskFilter('pending')}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
                taskFilter === 'pending'
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <span>Pendentes</span>
              <span className="text-[10px] opacity-75 font-normal">
                ({tasks.filter((t) => !t.completed).length})
              </span>
            </button>
            <button
              onClick={() => setTaskFilter('completed')}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
                taskFilter === 'completed'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <span>Concluídas</span>
              <span className="text-[10px] opacity-75 font-normal">
                ({tasks.filter((t) => t.completed).length})
              </span>
            </button>
          </div>
        </div>

        {filteredTasks.length === 0 ? (
          <div className="py-12 text-center text-xs text-stone-400">
            {taskFilter === 'all'
              ? 'Nenhuma tarefa cadastrada.'
              : taskFilter === 'pending'
              ? 'Nenhuma tarefa pendente no momento. Parabéns!'
              : 'Nenhuma tarefa concluída ainda.'}
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredTasks.map((task) => (
              <div
                key={task.id}
                className={`p-3.5 rounded-2xl border transition flex items-center justify-between gap-3 ${
                  task.completed
                    ? 'bg-emerald-50/40 border-emerald-200/60 shadow-2xs'
                    : 'bg-white border-stone-200 hover:border-[#BA66F2] shadow-2xs'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    onClick={() => onToggleTask(task.id)}
                    className={`w-6 h-6 rounded-lg border flex items-center justify-center transition cursor-pointer shrink-0 ${
                      task.completed
                        ? 'bg-emerald-600 border-emerald-600 text-white shadow-2xs'
                        : 'border-stone-300 hover:border-[#E615A8] bg-white'
                    }`}
                    title={task.completed ? 'Reabrir tarefa' : 'Concluir tarefa'}
                  >
                    {task.completed && <Check className="w-4 h-4 stroke-[3]" />}
                  </button>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`text-xs font-semibold ${
                          task.completed ? 'line-through text-stone-500' : 'text-stone-900'
                        }`}
                      >
                        {task.title}
                      </span>
                      {task.completed ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200/60">
                          Concluída
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200/60">
                          Pendente
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-stone-500 mt-0.5 flex-wrap">
                      <span>Data: {task.date}</span>
                      <span>&bull;</span>
                      <span>{task.time || 'Livre'}</span>
                      <span>&bull;</span>
                      <span className="font-semibold text-[#7219B6] bg-[#F2E5FF] px-1.5 py-0.5 rounded-md">
                        {task.category}
                      </span>
                      {task.notes && <span>&bull; &ldquo;{task.notes}&rdquo;</span>}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => setTaskToDelete(task)}
                    className="p-2 rounded-xl text-rose-600 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200/80 shadow-2xs transition cursor-pointer"
                    title="Excluir tarefa permanentemente"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Requirement 6: MODAL COMPLETO "CALENDÁRIO DE ENCOMENDAS" */}
      {showFullCalendarModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-4xl w-full p-6 sm:p-8 shadow-2xl border border-stone-200 my-8 animate-in fade-in zoom-in-95 space-y-5">
            {/* Calendar Modal Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-stone-200">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#7219B6] bg-[#F2E5FF] px-2.5 py-0.5 rounded-full border border-[#BA66F2]/30">
                  Visualização Completa
                </span>
                <h3 className="font-serif font-bold text-xl sm:text-2xl text-[#310B48] mt-1">
                  Calendário de Encomendas & Produção
                </h3>
                <p className="text-xs text-stone-500">
                  Consulte encomendas anteriores, futuras, entregas e compromissos por dia, semana, mês e ano.
                </p>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center">
                {/* View Mode */}
                <div className="flex items-center p-1 bg-stone-100 rounded-xl text-xs font-semibold">
                  {(['month', 'week', 'day', 'year'] as const).map((mode) => (
                    <button
                      key={mode}
                      onClick={() => setCalendarViewMode(mode)}
                      className={`px-3 py-1 rounded-lg capitalize transition cursor-pointer ${
                        calendarViewMode === mode
                          ? 'bg-[#310B48] text-white shadow-2xs'
                          : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      {mode === 'month' ? 'Mês' : mode === 'week' ? 'Semana' : mode === 'day' ? 'Dia' : 'Ano'}
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => setShowFullCalendarModal(false)}
                  className="p-1.5 rounded-full text-stone-400 hover:bg-stone-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Navigation: Mês e Ano Selecionados */}
            <div className="flex items-center justify-between bg-[#F2E5FF]/40 p-4 rounded-2xl border border-[#BA66F2]/20">
              <div className="flex items-center gap-3">
                <button
                  onClick={handlePrevMonth}
                  className="p-2 rounded-xl bg-white border border-stone-200 hover:bg-stone-50 text-stone-700 cursor-pointer"
                  title="Mês Anterior"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <div className="font-serif font-extrabold text-lg sm:text-xl text-[#310B48]">
                  {monthNames[calMonth]} de {calYear}
                </div>

                <button
                  onClick={handleNextMonth}
                  className="p-2 rounded-xl bg-white border border-stone-200 hover:bg-stone-50 text-stone-700 cursor-pointer"
                  title="Próximo Mês"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Year Select shortcut */}
              <div className="flex items-center gap-2 text-xs">
                <span className="text-stone-500 font-medium hidden sm:inline">Ano:</span>
                <select
                  value={calYear}
                  onChange={(e) => setCalYear(Number(e.target.value))}
                  className="px-2.5 py-1.5 rounded-xl border border-stone-300 bg-white font-bold text-[#310B48]"
                >
                  {[2024, 2025, 2026, 2027, 2028].map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Weekday headers */}
            <div className="grid grid-cols-7 gap-1 text-center font-bold text-xs text-[#7219B6]">
              <span>Dom</span>
              <span>Seg</span>
              <span>Ter</span>
              <span>Qua</span>
              <span>Qui</span>
              <span>Sex</span>
              <span>Sáb</span>
            </div>

            {/* Calendar Days Grid */}
            <div className="grid grid-cols-7 gap-1.5">
              {/* Empty padding days */}
              {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                <div
                  key={`empty-${i}`}
                  className="h-20 sm:h-24 rounded-2xl bg-stone-50/50 border border-transparent"
                />
              ))}

              {daysGrid.map((cell) => {
                const isSelected = selectedCalendarDate === cell.dateStr;
                const isToday = cell.dateStr === todayStr;
                const totalItems = cell.orders.length + cell.tasks.length;

                return (
                  <div
                    key={cell.dateStr}
                    onClick={() => setSelectedCalendarDate(cell.dateStr)}
                    className={`h-20 sm:h-24 p-1.5 rounded-2xl border transition flex flex-col justify-between cursor-pointer ${
                      isSelected
                        ? 'border-[#E615A8] ring-2 ring-[#E615A8]/30 bg-[#F2E5FF]/50'
                        : isToday
                        ? 'bg-purple-50/70 border-[#BA66F2]'
                        : 'bg-white border-stone-200/80 hover:border-[#BA66F2]/50 hover:bg-stone-50/70'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center ${
                          isToday
                            ? 'bg-[#E615A8] text-white'
                            : isSelected
                            ? 'bg-[#310B48] text-white'
                            : 'text-stone-700'
                        }`}
                      >
                        {cell.day}
                      </span>

                      {totalItems > 0 && (
                        <span className="text-[10px] font-bold text-[#E615A8] bg-[#F2E5FF] px-1 rounded-full">
                          {totalItems}
                        </span>
                      )}
                    </div>

                    {/* Micro pills */}
                    <div className="space-y-0.5 overflow-hidden">
                      {cell.orders.map((o) => (
                        <div
                          key={o.id}
                          className="text-[9px] px-1 py-0.5 rounded truncate font-bold bg-[#E615A8]/15 text-[#E615A8] border border-[#E615A8]/30"
                          title={`Entrega: ${o.clientName}`}
                        >
                          📦 {o.clientName}
                        </div>
                      ))}
                      {cell.tasks.map((t) => (
                        <div
                          key={t.id}
                          className="text-[9px] px-1 py-0.5 rounded truncate font-medium bg-stone-100 text-stone-700"
                          title={t.title}
                        >
                          • {t.title}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Bottom Details of Selected Date */}
            <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-3">
              <h4 className="font-bold text-xs uppercase tracking-wider text-[#310B48]">
                Compromissos & Entregas em: {selectedCalendarDate}
              </h4>

              {(() => {
                const selectedDayOrders = orders.filter((o) => o.deliveryDate === selectedCalendarDate);
                const selectedDayTasks = tasks.filter((t) => t.date === selectedCalendarDate);

                if (selectedDayOrders.length === 0 && selectedDayTasks.length === 0) {
                  return (
                    <p className="text-xs text-stone-400 italic">
                      Nenhuma entrega ou compromisso nesta data.
                    </p>
                  );
                }

                return (
                  <div className="space-y-2">
                    {selectedDayOrders.map((ord) => (
                      <div
                        key={ord.id}
                        className="flex items-center justify-between bg-white p-3 rounded-xl border border-[#BA66F2]/30 text-xs shadow-2xs"
                      >
                        <div className="flex items-center gap-2">
                          <Package className="w-4 h-4 text-[#E615A8]" />
                          <div>
                            <span className="font-bold text-[#310B48]">{ord.id} - {ord.clientName}</span>
                            <span className="text-stone-500 block text-[11px]">{ord.items[0]?.name}</span>
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            setShowFullCalendarModal(false);
                            onViewOrder(ord.id);
                          }}
                          className="px-3 py-1 rounded-lg bg-[#310B48] text-white font-bold text-xs hover:bg-[#7219B6] cursor-pointer"
                        >
                          Abrir Detalhes
                        </button>
                      </div>
                    ))}

                    {selectedDayTasks.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between bg-white p-2.5 rounded-xl border border-stone-200 text-xs"
                      >
                        <span className="text-stone-800">{t.title} ({t.category})</span>
                        <span className="text-[11px] text-stone-500">{t.time}</span>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setShowFullCalendarModal(false)}
                className="px-5 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold cursor-pointer"
              >
                Fechar Calendário
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Nova Tarefa de Produção */}
      {showNewTaskModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 mb-4">
              <h3 className="font-serif font-bold text-lg text-[#310B48]">
                Nova Tarefa na Agenda
              </h3>
              <button
                onClick={() => setShowNewTaskModal(false)}
                className="p-1 rounded-full text-stone-400 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-stone-700 block mb-1">
                  Título da Tarefa *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex: Cortar tecidos de sarja / Comprar papel fotográfico"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#BA66F2]/30 focus:border-[#7219B6]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-stone-700 block mb-1">
                    Data da Tarefa *
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300"
                  />
                </div>
                <div>
                  <label className="font-semibold text-stone-700 block mb-1">
                    Horário
                  </label>
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-stone-700">
                    Categoria da Tarefa
                  </label>
                  {!isAddingNewCategory && (
                    <button
                      type="button"
                      onClick={() => setIsAddingNewCategory(true)}
                      className="text-[11px] font-bold text-[#7219B6] hover:text-[#E615A8] flex items-center gap-1 cursor-pointer transition"
                    >
                      <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Nova Categoria</span>
                    </button>
                  )}
                </div>

                {isAddingNewCategory ? (
                  <div className="space-y-1.5 p-2.5 rounded-xl bg-[#F2E5FF]/50 border border-[#BA66F2]/30 animate-in fade-in">
                    <p className="text-[11px] font-bold text-[#310B48]">
                      Cadastrar Nova Categoria de Tarefa:
                    </p>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={newCategoryName}
                        onChange={(e) => setNewCategoryName(e.target.value)}
                        placeholder="Ex: Bordado Computadorizado / Embalagens"
                        className="flex-1 px-3 py-1.5 bg-white border border-[#BA66F2]/40 rounded-lg text-xs font-semibold focus:ring-2 focus:ring-[#BA66F2]/30"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleConfirmNewCategory();
                          }
                        }}
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={handleConfirmNewCategory}
                        className="px-3 py-1.5 bg-gradient-to-r from-[#7219B6] to-[#E615A8] text-white text-xs font-bold rounded-lg cursor-pointer hover:opacity-95 shadow-2xs"
                      >
                        Salvar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddingNewCategory(false);
                          setNewCategoryName('');
                        }}
                        className="p-1.5 text-stone-400 hover:text-stone-600 rounded-lg cursor-pointer"
                        title="Cancelar"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <select
                    value={category}
                    onChange={(e) => {
                      if (e.target.value === '__NEW__') {
                        setIsAddingNewCategory(true);
                      } else {
                        setCategory(e.target.value);
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 font-semibold text-xs"
                  >
                    {allAvailableTaskCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                    <option value="__NEW__">➕ Criar / Adicionar Nova Categoria...</option>
                  </select>
                )}
              </div>

              <div>
                <label className="font-semibold text-stone-700 block mb-1">
                  Observações
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Anotações para a tarefa..."
                  className="w-full px-3 py-2 rounded-xl border border-stone-300"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setShowNewTaskModal(false)}
                  className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#7219B6] to-[#E615A8] text-white font-bold shadow-xs cursor-pointer"
                >
                  Salvar Tarefa
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Seguro de Confirmação de Exclusão de Tarefa */}
      <ConfirmDeleteModal
        isOpen={!!taskToDelete}
        title="Excluir Tarefa"
        message="Deseja remover esta tarefa da sua agenda do ateliê?"
        itemName={taskToDelete?.title}
        confirmLabel="Sim, Excluir Tarefa"
        onClose={() => setTaskToDelete(null)}
        onConfirm={async () => {
          if (taskToDelete) {
            await onDeleteTask(taskToDelete.id);
            setTaskToDelete(null);
          }
        }}
      />
    </div>
  );
};

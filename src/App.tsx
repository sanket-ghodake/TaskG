import { useState, useEffect, useMemo, useRef } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import type { Task } from './types';
import { storage } from './lib/storage';
import { Timeline } from './components/Timeline';
import { TaskItem } from './components/TaskItem';
import { AnalysisDashboard } from './components/AnalysisDashboard';
import { Button } from './components/ui/Button';
import { formatDate, cn } from './lib/utils';
import {
  Moon, Sun, BarChart2, CheckSquare, Plus,
  Calendar as CalendarIcon, Download, Upload,
  Info, Github
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  format, startOfWeek, endOfWeek, eachDayOfInterval,
  startOfMonth, endOfMonth, getWeek, isSameDay
} from 'date-fns';

function App() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<'day' | 'week' | 'month'>('day');
  const [activeTab, setActiveTab] = useState<'tasks' | 'analysis'>('tasks');
  const [theme, setTheme] = useState<'light' | 'dark'>('light'); // default to light
  const [newTaskText, setNewTaskText] = useState('');
  const [expandedStatsDate, setExpandedStatsDate] = useState<Date | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const dateInputRef = useRef<HTMLInputElement>(null);

  // Initial load
  useEffect(() => {
    const init = async () => {
      const savedTheme = await storage.getSetting<'light' | 'dark'>('theme');
      if (savedTheme) {
        setTheme(savedTheme);
      } else {
        const systemPref = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        setTheme(systemPref);
      }

      const storedTasks = await storage.getTasks();
      setTasks(storedTasks);
    };
    init();
  }, []);

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(theme);
    // Removed slow transition on root to fix laginess
    storage.setSetting('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  };

  const handleAddTask = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!newTaskText.trim()) return;

    const newTask: Task = {
      id: crypto.randomUUID(),
      text: newTaskText.trim(),
      status: 'pending',
      createdAt: Date.now(),
      scheduledAt: formatDate(selectedDate),
    };

    await storage.saveTask(newTask);
    setTasks([...tasks, newTask]);
    setNewTaskText('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      if (e.shiftKey) {
        // allow newline
      } else {
        e.preventDefault();
        handleAddTask();
      }
    }
  };

  const handleUpdateTask = async (id: string, updates: Partial<Task>) => {
    const updatedTasks = tasks.map(t => t.id === id ? { ...t, ...updates } : t);
    setTasks(updatedTasks);
    const task = updatedTasks.find(t => t.id === id);
    if (task) await storage.saveTask(task);
  };

  const handleDeleteTask = async (id: string) => {
    await storage.deleteTask(id);
    setTasks(tasks.filter(t => t.id !== id));
  };


  // Grouping logic for "Day" mode - includes late completed tasks in backlog
  const { currentTasks, backlogGroups, lateCompletedOnThisDate } = useMemo(() => {
    const dateStr = formatDate(selectedDate);
    if (viewMode !== 'day') return { currentTasks: [], backlogGroups: {}, lateCompletedOnThisDate: [] };

    const current: Task[] = [];
    const backlog: Record<string, Task[]> = {};
    const lateCompleted: Task[] = [];

    tasks.forEach(t => {
      if (t.scheduledAt === dateStr) {
        // Task scheduled for this date
        current.push(t);
      } else if (t.scheduledAt < dateStr) {
        // Past task - show as backlog if pending, or if it was completed late
        if (t.status === 'pending') {
          if (!backlog[t.scheduledAt]) {
            backlog[t.scheduledAt] = [];
          }
          backlog[t.scheduledAt].push(t);
        } else if (t.isLateCompletion && t.completedOnDate === dateStr) {
          // This task was completed late ON this specific date - show it
          lateCompleted.push(t);
        }
      }
    });

    return { currentTasks: current, backlogGroups: backlog, lateCompletedOnThisDate: lateCompleted };
  }, [tasks, selectedDate, viewMode]);

  // Week/Month Filtering Logic
  const { filteredIntervalTasks, periodDays } = useMemo(() => {
    if (viewMode === 'day') return { filteredIntervalTasks: [], periodDays: [] };

    let start, end;
    if (viewMode === 'week') {
      start = startOfWeek(selectedDate);
      end = endOfWeek(selectedDate);
    } else {
      start = startOfMonth(selectedDate);
      end = endOfMonth(selectedDate);
    }

    const days = eachDayOfInterval({ start, end });
    const dayStrings = days.map(d => formatDate(d));

    // If user clicked a specific day in the stats view
    let filtered = tasks.filter(t => dayStrings.includes(t.scheduledAt));
    if (expandedStatsDate) {
      const statsDateStr = formatDate(expandedStatsDate);
      filtered = filtered.filter(t => t.scheduledAt === statsDateStr);
    }

    return { filteredIntervalTasks: filtered, periodDays: days };
  }, [tasks, selectedDate, viewMode, expandedStatsDate]);

  const sortTasks = (list: Task[]) => {
    const order = { pending: 0, completed: 1, cancelled: 2 };
    return [...list].sort((a, b) => order[a.status] - order[b.status]);
  };

  const headerDateLabel = useMemo(() => {
    if (viewMode === 'day') return format(selectedDate, 'MMMM yyyy');
    if (viewMode === 'week') return `${format(selectedDate, 'MMMM')} W${getWeek(selectedDate)}, ${format(selectedDate, 'yyyy')}`;
    return format(selectedDate, 'yyyy');
  }, [selectedDate, viewMode]);

  // Use Effect to reset expanded stats when date changes significantly
  useEffect(() => {
    setExpandedStatsDate(null);
  }, [selectedDate, viewMode]);

  // CSV Export/Import
  const handleExport = () => {
    const headers = ['id', 'text', 'status', 'createdAt', 'updatedAt', 'completedAt', 'scheduledAt'];
    const csvContent = [
      headers.join(','),
      ...tasks.map(t => headers.map(h => {
        const val = t[h as keyof Task];
        return typeof val === 'string' && val.includes(',') ? `"${val}"` : val ?? '';
      }).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `todo_app_backup_${format(new Date(), 'yyyy-MM-dd')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const text = event.target?.result as string;
        const [headerLine, ...lines] = text.split('\n');
        const headers = headerLine.split(',').map(h => h.trim().replace(/"/g, ''));

        const newTasks: Task[] = [];

        lines.forEach(line => {
          if (!line.trim()) return;
          // Basic CSV parsing handling quotes
          const values = line.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/).map(v => v.trim().replace(/^"|"$/g, ''));
          const task: any = {};

          headers.forEach((h, i) => {
            if (['createdAt', 'updatedAt', 'completedAt'].includes(h)) {
              task[h] = values[i] ? Number(values[i]) : undefined;
            } else {
              task[h] = values[i];
            }
          });

          if (task.id && task.text) {
            newTasks.push(task as Task);
          }
        });

        if (newTasks.length > 0) {
          if (confirm(`Importing ${newTasks.length} tasks. This will merge with existing tasks. Continue?`)) {
            for (const t of newTasks) {
              await storage.saveTask(t);
            }
            const allTasks = await storage.getTasks();
            setTasks(allTasks);
            alert('Import successful!');
          }
        }
      } catch (err) {
        alert('Failed to parse CSV. Please ensure format is correct.');
      }
    };
    reader.readAsText(file);
    e.target.value = ''; // Reset input
  };

  const handleJumpDate = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.value) {
      setSelectedDate(new Date(e.target.value));
    }
  };

  return (
    // Removed transition-colors duration-300 from root to improve perceived performance
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-50 glass border-b px-4 md:px-6 py-4">
        <div className="max-w-5xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center justify-between w-full md:w-auto">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 rounded-2xl flex items-center justify-center bg-primary text-white shadow-lg">
                <CheckSquare size={24} strokeWidth={2.5} />
              </div>
              <h1 className="text-xl font-black italic tracking-tighter">TaskG</h1>
            </div>

            {/* Mobile Controls */}
            <div className="flex items-center gap-2 md:hidden">
              <div className="flex items-center gap-1 bg-secondary/50 p-1 rounded-xl">
                <button onClick={handleExport} className="p-2 rounded-lg" title="Export">
                  <Download size={18} />
                </button>
                <button onClick={() => fileInputRef.current?.click()} className="p-2 rounded-lg" title="Import">
                  <Upload size={18} />
                </button>
              </div>
              <a
                href="https://github.com/sanket-ghodake/TaskG"
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 flex items-center justify-center rounded-xl bg-secondary/50 text-muted-foreground"
                title="GitHub"
              >
                <Github size={18} />
              </a>
              <button
                onClick={toggleTheme}
                className="w-10 h-10 flex items-center justify-center rounded-xl bg-secondary/50"
              >
                {theme === 'light' ? <Sun size={20} className="text-orange-500" /> : <Moon size={20} className="text-primary" />}
              </button>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className="flex items-center justify-center gap-1 bg-secondary/50 p-1 rounded-2xl w-full md:w-auto">
            <button
              onClick={() => setActiveTab('tasks')}
              className={cn(
                "flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all",
                activeTab === 'tasks' ? "bg-background shadow-lg text-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <CalendarIcon size={16} />
              Schedule
            </button>
            <button
              onClick={() => setActiveTab('analysis')}
              className={cn(
                "flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all",
                activeTab === 'analysis' ? "bg-background shadow-lg text-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <BarChart2 size={16} />
              Insights
            </button>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            {/* CSV Import/Export */}
            <div className="flex items-center gap-1 bg-secondary/50 p-1 rounded-xl">
              <button onClick={handleExport} className="p-2 hover:bg-background rounded-lg text-muted-foreground hover:text-primary transition-all" title="Export CSV">
                <Download size={18} />
              </button>
              <button onClick={() => fileInputRef.current?.click()} className="p-2 hover:bg-background rounded-lg text-muted-foreground hover:text-primary transition-all" title="Import CSV">
                <Upload size={18} />
              </button>
              <input ref={fileInputRef} type="file" accept=".csv" className="hidden" onChange={handleImport} />
            </div>

            {/* GitHub Link */}
            <a
              href="https://github.com/sanket-ghodake/TaskG"
              target="_blank"
              rel="noopener noreferrer"
              className="w-10 h-10 flex items-center justify-center rounded-xl bg-secondary/50 hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground"
              title="View on GitHub"
            >
              <Github size={20} />
            </a>

            <button
              onClick={toggleTheme}
              className="w-10 h-10 flex items-center justify-center rounded-xl bg-secondary/50 hover:bg-secondary transition-colors"
              title={`Current: ${theme}`}
            >
              {theme === 'light' ? <Sun size={20} className="text-orange-500" /> : <Moon size={20} className="text-primary" />}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto pb-20 p-4 md:p-6">
        <AnimatePresence mode="wait">
          {activeTab === 'tasks' ? (
            <motion.div
              key="tasks"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="mt-4 md:mt-8"
            >
              <div className="mb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="text-2xl md:text-3xl font-black tracking-tight">{headerDateLabel}</h2>
                  <p className="text-sm font-medium text-muted-foreground">
                    {viewMode === 'day' ? format(selectedDate, 'EEEE, do') : `Showing tasks for the selected ${viewMode}`}
                  </p>
                </div>
                <div className="flex flex-row items-center justify-between md:flex-col md:items-end gap-3">
                  <div className="flex gap-1 bg-secondary/30 p-1 rounded-xl">
                    {(['day', 'week', 'month'] as const).map(mode => (
                      <button
                        key={mode}
                        onClick={() => setViewMode(mode)}
                        className={cn(
                          "text-[10px] font-black uppercase tracking-widest px-3 md:px-4 py-2 rounded-lg transition-all",
                          viewMode === mode ? "bg-primary text-primary-foreground shadow-lg scale-105" : "text-muted-foreground hover:bg-secondary/50"
                        )}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>

                  {/* Jump to Date */}
                  <div className="relative">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => dateInputRef.current?.showPicker()}
                      className="text-xs h-8 rounded-lg font-bold border-2 gap-2 px-2 md:px-3"
                    >
                      <CalendarIcon size={14} />
                      <span className="hidden md:inline">Jump to Date</span>
                    </Button>
                    <input
                      ref={dateInputRef}
                      type="date"
                      className="absolute inset-0 opacity-0 cursor-pointer pointer-events-none"
                      onChange={handleJumpDate}
                    />
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedDate(new Date())}
                    className="text-xs h-8 rounded-lg font-bold text-muted-foreground hover:text-primary px-2 md:px-3"
                  >
                    <span className="md:hidden">Today</span>
                    <span className="hidden md:inline">Return to Today</span>
                  </Button>
                </div>
              </div>

              <Timeline
                selectedDate={selectedDate}
                onDateChange={setSelectedDate}
                viewMode={viewMode}
                tasks={tasks}
              />

              {viewMode !== 'day' && (
                <motion.div
                  initial={{ opacity: 0, height: 0, y: -20 }}
                  animate={{ opacity: 1, height: 'auto', y: 0 }}
                  exit={{ opacity: 0, height: 0, y: -20 }}
                  className="relative overflow-hidden"
                >
                  {/* Connector Line */}
                  <div className="absolute left-1/2 -translate-x-1/2 -top-4 w-0.5 h-8 bg-gradient-to-b from-transparent via-primary/50 to-secondary/50" />

                  <div className="mt-4 mb-8 p-6 bg-secondary/30 rounded-[32px] border border-secondary/40 backdrop-blur-sm relative">
                    <div className="flex items-center gap-2 mb-4 pl-1 text-muted-foreground">
                      <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                      <h3 className="text-xs font-bold uppercase tracking-widest">
                        {viewMode === 'week' ? 'Weekly Flow' : 'Monthly Flow'}
                      </h3>
                    </div>

                    <div className="flex gap-3 overflow-x-auto pb-4 pt-2 no-scrollbar px-1 snap-x">
                      {periodDays.map((date) => {
                        const dStr = formatDate(date);
                        const dTasks = tasks.filter(t => t.scheduledAt === dStr);
                        const total = dTasks.length;
                        const completed = dTasks.filter(t => t.status === 'completed').length;
                        const percentage = total > 0 ? (completed / total) * 100 : 0;
                        const isSelected = expandedStatsDate && isSameDay(date, expandedStatsDate);

                        return (
                          <button
                            key={dStr}
                            onClick={() => setExpandedStatsDate(isSelected ? null : date)}
                            className={cn(
                              "snap-center flex-shrink-0 relative w-14 h-28 rounded-full border-2 flex flex-col items-center justify-end overflow-hidden transition-all duration-300 group",
                              "bg-slate-100 dark:bg-slate-800",
                              isSelected
                                ? "border-cyan-400 ring-4 ring-cyan-400/20 scale-105 z-10 shadow-xl"
                                : "border-slate-300 dark:border-slate-600 hover:border-cyan-400/50"
                            )}
                          >
                            {/* Water Animation Container */}
                            <div
                              className="absolute bottom-0 left-0 right-0 transition-all duration-700 ease-in-out overflow-hidden"
                              style={{ height: `${percentage}%` }}
                            >
                              {/* Water Body with Wave Animation */}
                              <div className={cn(
                                "absolute inset-0",
                                "bg-gradient-to-t from-cyan-500 to-cyan-400"
                              )} />

                              {/* Animated Wave Top */}
                              <div
                                className="absolute -top-1 left-0 right-0 h-3"
                                style={{
                                  background: 'linear-gradient(180deg, transparent, rgba(6,182,212,0.8))',
                                  animation: 'wave 2s ease-in-out infinite'
                                }}
                              />

                              {/* Surface Shimmer */}
                              <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-transparent via-white/40 to-transparent animate-pulse" />

                              {/* Bubbles effect */}
                              {percentage > 0 && (
                                <>
                                  <div className="absolute bottom-1 left-2 w-1 h-1 bg-white/30 rounded-full animate-bounce" style={{ animationDuration: '1.5s' }} />
                                  <div className="absolute bottom-2 right-3 w-0.5 h-0.5 bg-white/40 rounded-full animate-bounce" style={{ animationDuration: '2s', animationDelay: '0.3s' }} />
                                  <div className="absolute bottom-1 left-1/2 w-0.5 h-0.5 bg-white/30 rounded-full animate-bounce" style={{ animationDuration: '1.8s', animationDelay: '0.5s' }} />
                                </>
                              )}
                            </div>

                            <div className="z-10 mb-3 flex flex-col items-center gap-0.5">
                              <span className={cn(
                                "text-xs font-black transition-colors",
                                percentage > 50 ? "text-white drop-shadow-md" : "text-slate-700 dark:text-slate-200"
                              )}>{format(date, 'd')}</span>
                              <span className={cn(
                                "text-[9px] uppercase font-bold tracking-wider",
                                percentage > 50 ? "text-cyan-100" : "text-slate-500 dark:text-slate-400"
                              )}>{format(date, 'EEE')}</span>
                            </div>

                            {total > 0 && percentage === 100 && (
                              <div className="absolute top-2 right-1/2 translate-x-1/2">
                                <div className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)] animate-pulse" />
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <AnimatePresence>
                      {expandedStatsDate && (
                        <motion.div
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          className="bg-cyan-500/10 border border-cyan-500/20 rounded-xl p-3 text-center"
                        >
                          <p className="text-xs font-medium text-cyan-700 dark:text-cyan-300">
                            Filtering: <span className="font-bold">{format(expandedStatsDate, 'EEEE, MMMM do')}</span>
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </motion.div>
              )}

              <div className="mt-8 md:mt-12 max-w-2xl mx-auto">
                <form onSubmit={handleAddTask} className="relative mb-8 md:mb-10 group">
                  <div className="absolute -inset-1 bg-gradient-to-r from-primary/20 to-secondary/20 rounded-3xl blur opacity-25 group-focus-within:opacity-100 transition duration-1000"></div>
                  {/* Textarea for multiline */}
                  <textarea
                    value={newTaskText}
                    onChange={(e) => setNewTaskText(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={`Add task... (Shift+Enter for new line)`}
                    className="relative w-full h-14 md:h-16 py-3 md:py-4 pl-4 md:pl-6 pr-14 text-sm md:text-base bg-background border-2 border-slate-200 dark:border-slate-700 hover:border-primary/30 focus:border-primary rounded-2xl shadow-sm transition-all outline-none resize-none placeholder:text-muted-foreground/40 placeholder:text-xs md:placeholder:text-sm"
                  />
                  <button
                    type="submit"
                    className="absolute right-2 top-1/2 -translate-y-1/2 h-10 w-10 flex items-center justify-center bg-primary text-primary-foreground rounded-xl shadow-lg shadow-primary/20 hover:scale-110 active:scale-95 transition-all"
                  >
                    <Plus size={22} strokeWidth={3} />
                  </button>
                </form>

                <div className="space-y-8">
                  {/* Main Tasks List */}
                  {viewMode === 'day' ? (
                    <>
                      {currentTasks.length > 0 && (
                        <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-4">
                          Today's Tasks
                        </h3>
                      )}
                      {currentTasks.length === 0 && Object.keys(backlogGroups).length === 0 && lateCompletedOnThisDate.length === 0 && (
                        <div className="text-center py-16 md:py-24 opacity-20 select-none grayscale">
                          <CheckSquare size={60} className="mx-auto mb-6 md:w-20 md:h-20" strokeWidth={1} />
                          <p className="text-xl md:text-2xl font-black tracking-tighter">NOTHING PLANNED</p>
                        </div>
                      )}
                      {/* Task List */}
                      <div className="space-y-4">
                        {sortTasks(currentTasks).map(task => (
                          <TaskItem
                            key={task.id}
                            task={task}
                            onUpdate={(u) => handleUpdateTask(task.id, u)}
                            onDelete={() => handleDeleteTask(task.id)}
                            currentViewDate={formatDate(selectedDate)}
                          />
                        ))}
                      </div>

                      {/* Late Completed Tasks - completed on this date but scheduled earlier */}
                      {lateCompletedOnThisDate.length > 0 && (
                        <div className="relative pl-6 border-l-2 border-amber-400/40 ml-3 mt-6">
                          <h3 className="text-xs font-bold uppercase tracking-widest text-amber-600 dark:text-amber-400 mb-4 flex items-center gap-2">
                            <span>Completed Today (Late)</span>
                            <span className="bg-amber-100 dark:bg-amber-900/30 px-2 py-0.5 rounded text-[10px]">Caught Up</span>
                          </h3>
                          <div className="space-y-4">
                            {lateCompletedOnThisDate.map(task => (
                              <TaskItem
                                key={task.id}
                                task={task}
                                onUpdate={(u) => handleUpdateTask(task.id, u)}
                                onDelete={() => handleDeleteTask(task.id)}
                                showDate={true}
                                currentViewDate={formatDate(selectedDate)}
                              />
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Backlog Sections */}
                      {Object.entries(backlogGroups).sort().map(([date, bTasks]) => (
                        <div key={date} className="relative pl-6 border-l-2 border-rose-300/40 dark:border-rose-700/40 ml-3">
                          <h3 className="text-xs font-bold uppercase tracking-widest text-rose-500 dark:text-rose-400 mb-4 flex items-center gap-2">
                            <span>From {format(new Date(date), 'MMM do')}</span>
                            <span className="bg-rose-100 dark:bg-rose-900/30 px-2 py-0.5 rounded text-[10px]">Backlog</span>
                          </h3>
                          <div className="space-y-4">
                            {sortTasks(bTasks).map(task => (
                              <TaskItem
                                key={task.id}
                                task={task}
                                onUpdate={(u) => handleUpdateTask(task.id, u)}
                                onDelete={() => handleDeleteTask(task.id)}
                                currentViewDate={formatDate(selectedDate)}
                              />
                            ))}
                          </div>
                        </div>
                      ))}
                    </>
                  ) : (
                    // Week/Month View List
                    <div className="space-y-4">
                      {expandedStatsDate && (
                        <div className="flex items-center justify-between mb-4 pb-2 border-b">
                          <h3 className="text-sm font-bold flex items-center gap-2">
                            <Info size={16} className="text-primary" />
                            Tasks for {format(expandedStatsDate, 'EEEE, MMM do')}
                          </h3>
                          <Button variant="ghost" size="sm" onClick={() => setExpandedStatsDate(null)} className="h-6 text-xs text-muted-foreground hover:text-foreground">
                            Clear Filter
                          </Button>
                        </div>
                      )}
                      {sortTasks(filteredIntervalTasks).map(task => (
                        <TaskItem
                          key={task.id}
                          task={task}
                          onUpdate={(u) => handleUpdateTask(task.id, u)}
                          onDelete={() => handleDeleteTask(task.id)}
                          showDate={true}
                        />
                      ))}
                      {filteredIntervalTasks.length === 0 && (
                        <div className="text-center py-12 opacity-40">
                          <p className="text-sm font-medium">No tasks found for this period.</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="analysis"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
            >
              <AnalysisDashboard tasks={tasks} />
            </motion.div>
          )}
        </AnimatePresence>
      </main>
      <Analytics />
      <SpeedInsights />
    </div>
  );
}

export default App;

import type { Task } from '../types';
import { cn } from '../lib/utils';
import { Check, X, RotateCcw, Trash2, Edit2, Clock, CalendarDays, AlertCircle } from 'lucide-react';
import { useState } from 'react';
import { format, isBefore, isAfter, startOfDay, parseISO } from 'date-fns';

interface TaskItemProps {
    task: Task;
    onUpdate: (updates: Partial<Task>) => void;
    onDelete: () => void;
    showDate?: boolean;
    currentViewDate?: string; // The date currently being viewed (for backlog context) - kept for future use
}

export const TaskItem = ({ task, onUpdate, onDelete, showDate = false }: TaskItemProps) => {
    const [isEditing, setIsEditing] = useState(false);
    const [editText, setEditText] = useState(task.text);

    const today = format(startOfDay(new Date()), 'yyyy-MM-dd');
    const scheduledDate = task.scheduledAt;
    const isFutureTask = isAfter(parseISO(scheduledDate), startOfDay(new Date()));
    const isPastTask = isBefore(parseISO(scheduledDate), startOfDay(new Date()));

    // Check if this task was completed late (after its scheduled date)
    const isLateCompletion = task.isLateCompletion || (task.completedOnDate && task.completedOnDate > task.scheduledAt);


    const handleToggle = () => {
        // Prevent completing future tasks
        if (isFutureTask && task.status !== 'completed') {
            alert(`You cannot complete future tasks. This task is scheduled for ${format(parseISO(scheduledDate), 'MMM do, yyyy')}.`);
            return;
        }

        const newStatus = task.status === 'completed' ? 'pending' : 'completed';
        const updates: Partial<Task> = {
            status: newStatus,
            updatedAt: Date.now()
        };

        if (newStatus === 'completed') {
            updates.completedAt = Date.now();
            updates.completedOnDate = today;
            // Mark as late completion if completing after scheduled date
            updates.isLateCompletion = isPastTask;
        } else {
            updates.completedAt = undefined;
            updates.completedOnDate = undefined;
            updates.isLateCompletion = undefined;
        }

        onUpdate(updates);
    };

    const handleCancel = () => {
        // Allow cancelling future tasks
        const updates: Partial<Task> = {
            status: task.status === 'cancelled' ? 'pending' : 'cancelled',
            updatedAt: Date.now()
        };

        if (task.status !== 'cancelled') {
            updates.completedOnDate = today;
        }

        onUpdate(updates);
    };

    const handleEditSubmit = (e?: React.FormEvent) => {
        e?.preventDefault();
        if (editText.trim()) {
            onUpdate({ text: editText.trim(), updatedAt: Date.now() });
            setIsEditing(false);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            if (e.shiftKey) {
                // allow default newline
            } else {
                e.preventDefault();
                handleEditSubmit();
            }
        }
    };

    // Determine card styling based on status and late completion
    const getCardStyle = () => {
        if (task.status === 'completed') {
            if (isLateCompletion) {
                // Late completion - amber/warning color
                return "bg-amber-50 dark:bg-amber-950/20 border-amber-300 dark:border-amber-700/50";
            }
            return "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-700/50";
        }
        if (task.status === 'cancelled') {
            return "bg-rose-50/50 dark:bg-rose-950/10 border-rose-200 dark:border-rose-800/30 opacity-70";
        }
        if (isFutureTask) {
            return "bg-sky-50/50 dark:bg-sky-950/10 border-sky-200 dark:border-sky-800/30";
        }
        return "bg-white dark:bg-slate-800/50 border-slate-200 dark:border-slate-700/50 hover:border-primary/30 shadow-sm";
    };

    return (
        <div className="flex items-start gap-2 md:gap-3 w-full">
            {/* Left Action: Complete */}
            <button
                onClick={handleToggle}
                disabled={isFutureTask && task.status !== 'completed'}
                className={cn(
                    "mt-3 w-7 h-7 md:w-8 md:h-8 flex-shrink-0 rounded-full border-2 flex items-center justify-center transition-all bg-background shadow-sm z-10",
                    task.status === 'completed'
                        ? isLateCompletion
                            ? "border-amber-500 text-amber-500 bg-amber-50 dark:bg-amber-950/20"
                            : "border-emerald-500 text-emerald-500 bg-emerald-50 dark:bg-emerald-950/20"
                        : isFutureTask
                            ? "border-slate-200 dark:border-slate-600 text-slate-300 dark:text-slate-600 cursor-not-allowed"
                            : "border-slate-300 dark:border-slate-600 hover:border-emerald-500/50 hover:text-emerald-500 hover:scale-105"
                )}
                title={
                    isFutureTask && task.status !== 'completed'
                        ? `Cannot complete until ${format(parseISO(scheduledDate), 'MMM do')}`
                        : task.status === 'completed' ? "Mark as Pending" : "Mark as Completed"
                }
            >
                {task.status === 'completed' && <Check size={16} strokeWidth={3} />}
                {isFutureTask && task.status !== 'completed' && <Clock size={14} className="opacity-40" />}
            </button>

            {/* Main Content Box */}
            <div className={cn(
                "flex-1 min-w-0 relative group rounded-2xl p-3 md:p-4 transition-all duration-300 border",
                getCardStyle()
            )}>
                {/* Status Indicators */}
                <div className="flex flex-wrap items-center gap-2 md:gap-3 text-[9px] md:text-[10px] text-muted-foreground mb-1.5 font-mono uppercase tracking-wider">
                    {/* Scheduled Date Badge */}
                    {showDate && (
                        <span className="flex items-center gap-1 bg-primary/10 text-primary px-1.5 py-0.5 rounded font-bold">
                            <CalendarDays size={10} />
                            {format(parseISO(task.scheduledAt), 'MMM d')}
                        </span>
                    )}

                    {/* Late Completion Indicator */}
                    {isLateCompletion && task.status === 'completed' && (
                        <span className="flex items-center gap-1 bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 px-1.5 py-0.5 rounded font-bold">
                            <AlertCircle size={10} />
                            Late
                        </span>
                    )}

                    {/* Future Task Indicator */}
                    {isFutureTask && task.status === 'pending' && (
                        <span className="flex items-center gap-1 bg-sky-100 dark:bg-sky-900/30 text-sky-600 dark:text-sky-400 px-1.5 py-0.5 rounded font-bold">
                            <Clock size={10} />
                            Future
                        </span>
                    )}

                    {/* Time Info */}
                    <span className="flex items-center gap-1 opacity-60">
                        Created: {format(task.createdAt, 'HH:mm')}
                    </span>

                    {task.completedAt && task.status === 'completed' && (
                        <span className="flex items-center gap-1 opacity-60">
                            <Check size={9} />
                            Done: {task.completedOnDate ? format(parseISO(task.completedOnDate), 'MMM d') : ''} {format(task.completedAt, 'HH:mm')}
                        </span>
                    )}

                    {task.updatedAt && task.status === 'cancelled' && (
                        <span className="flex items-center gap-1 opacity-60">
                            <X size={9} />
                            Cancelled: {format(task.updatedAt, 'HH:mm')}
                        </span>
                    )}
                </div>

                {/* Text Content */}
                <div className="w-full overflow-hidden">
                    {isEditing ? (
                        <div className="relative">
                            <textarea
                                autoFocus
                                className="w-full bg-transparent outline-none border-b-2 border-primary/20 focus:border-primary resize-none min-h-[40px] text-sm md:text-base"
                                value={editText}
                                onChange={(e) => setEditText(e.target.value)}
                                onBlur={() => handleEditSubmit()}
                                onKeyDown={handleKeyDown}
                                rows={Math.min(editText.split('\n').length + 1, 6)}
                            />
                            <p className="text-[9px] text-muted-foreground mt-1">
                                Shift+Enter for new line, Enter to save
                            </p>
                        </div>
                    ) : (
                        <div
                            className={cn(
                                "text-sm md:text-base whitespace-pre-wrap break-words leading-relaxed cursor-text",
                                task.status === 'completed' && "text-muted-foreground",
                                task.status === 'cancelled' && "text-muted-foreground line-through decoration-rose-400/50"
                            )}
                            onDoubleClick={() => setIsEditing(true)}
                        >
                            {task.text}
                        </div>
                    )}
                </div>

                {/* Hover Actions */}
                <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                        onClick={() => setIsEditing(true)}
                        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-muted-foreground transition-colors"
                        title="Edit Task"
                    >
                        <Edit2 size={14} />
                    </button>
                    <button
                        onClick={onDelete}
                        className="p-1.5 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-900/30 text-rose-500/70 hover:text-rose-500 transition-colors"
                        title="Delete Task"
                    >
                        <Trash2 size={14} />
                    </button>
                </div>
            </div>

            {/* Right Action: Cancel */}
            <button
                onClick={handleCancel}
                className={cn(
                    "mt-3 w-7 h-7 md:w-8 md:h-8 flex-shrink-0 rounded-full border-2 flex items-center justify-center transition-all bg-background shadow-sm hover:scale-105 z-10",
                    task.status === 'cancelled'
                        ? "border-rose-500 text-rose-500 bg-rose-50 dark:bg-rose-950/20"
                        : "border-slate-300 dark:border-slate-600 hover:border-rose-500/50 hover:text-rose-500"
                )}
                title={task.status === 'cancelled' ? "Restore Task" : "Cancel Task"}
            >
                {task.status === 'cancelled' ? <RotateCcw size={14} /> : <X size={14} />}
            </button>
        </div>
    );
};

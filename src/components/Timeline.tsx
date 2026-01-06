import {
    format, addDays, subDays, startOfDay, isSameDay,
    startOfWeek, endOfWeek, eachDayOfInterval,
    startOfMonth, endOfMonth,
    getWeek, subWeeks, addWeeks, subMonths, addMonths
} from 'date-fns';
import { cn } from '../lib/utils';
import { useRef, useEffect, useMemo } from 'react';
import type { Task } from '../types';

interface TimelineProps {
    selectedDate: Date;
    onDateChange: (date: Date) => void;
    viewMode: 'day' | 'week' | 'month';
    tasks: Task[];
}

// Helper to get color class based on percentage
const getProgressColorClass = (percentage: number, total: number, pending: number, cancelled: number) => {
    if (total === 0) return "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/30";

    if (percentage === 100) {
        return "border-emerald-400 dark:border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20";
    } else if (percentage >= 75) {
        return "border-teal-400 dark:border-teal-500 bg-teal-50 dark:bg-teal-900/20";
    } else if (percentage >= 50) {
        return "border-cyan-400 dark:border-cyan-500 bg-cyan-50 dark:bg-cyan-900/20";
    } else if (percentage >= 25) {
        return "border-amber-400 dark:border-amber-500 bg-amber-50 dark:bg-amber-900/20";
    } else if (percentage > 0) {
        return "border-orange-400 dark:border-orange-500 bg-orange-50 dark:bg-orange-900/20";
    } else {
        // 0% - check if all cancelled or all pending
        if (cancelled > 0 && pending === 0) {
            return "border-rose-300 dark:border-rose-600 bg-rose-50 dark:bg-rose-900/20";
        }
        return "border-orange-300 dark:border-orange-500 bg-orange-50 dark:bg-orange-900/20";
    }
};

export const Timeline = ({ selectedDate, onDateChange, viewMode, tasks }: TimelineProps) => {
    const scrollRef = useRef<HTMLDivElement>(null);

    const items = useMemo(() => {
        if (viewMode === 'day') {
            return Array.from({ length: 180 }, (_, i) => addDays(subDays(startOfDay(new Date()), 90), i));
        } else if (viewMode === 'week') {
            return Array.from({ length: 52 }, (_, i) => startOfWeek(addWeeks(subWeeks(startOfDay(new Date()), 26), i)));
        } else {
            return Array.from({ length: 24 }, (_, i) => startOfMonth(addMonths(subMonths(startOfDay(new Date()), 12), i)));
        }
    }, [viewMode]);

    useEffect(() => {
        if (scrollRef.current) {
            const selectedElement = scrollRef.current.querySelector('[data-selected="true"]');
            if (selectedElement) {
                selectedElement.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
            }
        }
    }, [selectedDate, viewMode]);

    const getCompletionData = (date: Date, mode: 'day' | 'week' | 'month') => {
        let intervalTasks: Task[] = [];
        if (mode === 'day') {
            const dateStr = format(date, 'yyyy-MM-dd');
            intervalTasks = tasks.filter(t => t.scheduledAt === dateStr);
        } else if (mode === 'week') {
            const start = startOfWeek(date);
            const end = endOfWeek(date);
            const daysInWeek = eachDayOfInterval({ start, end });
            const dayStrings = daysInWeek.map(d => format(d, 'yyyy-MM-dd'));
            intervalTasks = tasks.filter(t => dayStrings.includes(t.scheduledAt));
        } else {
            const start = startOfMonth(date);
            const end = endOfMonth(date);
            const daysInMonth = eachDayOfInterval({ start, end });
            const dayStrings = daysInMonth.map(d => format(d, 'yyyy-MM-dd'));
            intervalTasks = tasks.filter(t => dayStrings.includes(t.scheduledAt));
        }

        const total = intervalTasks.length;
        const completed = intervalTasks.filter(t => t.status === 'completed').length;
        const pending = intervalTasks.filter(t => t.status === 'pending').length;
        const cancelled = intervalTasks.filter(t => t.status === 'cancelled').length;
        const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

        return { total, completed, pending, cancelled, percentage, tasks: intervalTasks };
    };

    return (
        <div className="relative">
            <div
                ref={scrollRef}
                className="flex gap-4 overflow-x-auto py-6 px-6 no-scrollbar snap-x"
            >
                {items.map((item) => {
                    const data = getCompletionData(item, viewMode);
                    let isSelected = false;
                    let label = '';
                    let subLabel = '';

                    const statusColorClass = getProgressColorClass(data.percentage, data.total, data.pending, data.cancelled);

                    if (viewMode === 'day') {
                        isSelected = isSameDay(item, selectedDate);
                        label = format(item, 'd');
                        subLabel = format(item, 'EEE');
                    } else if (viewMode === 'week') {
                        isSelected = getWeek(item) === getWeek(selectedDate) && item.getFullYear() === selectedDate.getFullYear();
                        label = `W${getWeek(item)}`;
                        subLabel = `${format(startOfWeek(item), 'MMM d')}`;
                    } else {
                        isSelected = item.getMonth() === selectedDate.getMonth() && item.getFullYear() === selectedDate.getFullYear();
                        label = format(item, 'MMM');
                        subLabel = format(item, 'yyyy');
                    }

                    return (
                        <button
                            key={item.toISOString()}
                            data-selected={isSelected}
                            onClick={() => onDateChange(item)}
                            className={cn(
                                "flex flex-col items-center justify-center transition-all duration-300 snap-center relative border-2",
                                viewMode === 'day' ? "min-w-[72px] h-24 rounded-3xl" : "min-w-[100px] h-32 rounded-[32px]",
                                isSelected
                                    ? "bg-primary text-primary-foreground shadow-2xl shadow-primary/40 scale-105 z-10 border-primary"
                                    : cn(
                                        "hover:scale-102 text-foreground",
                                        statusColorClass
                                    )
                            )}
                        >
                            <span className="text-[10px] font-bold uppercase tracking-wider opacity-70 mb-1">
                                {subLabel}
                            </span>
                            <span className={cn("font-bold", viewMode === 'day' ? "text-2xl" : "text-3xl")}>
                                {label}
                            </span>

                            {/* Today indicator */}
                            {viewMode === 'day' && isSameDay(item, new Date()) && !isSelected && (
                                <div className="absolute top-3 right-3 w-2 h-2 rounded-full bg-primary animate-pulse" />
                            )}

                            {/* Progress indicator dot */}
                            {data.total > 0 && !isSelected && (
                                <div className="absolute bottom-2 w-full flex justify-center">
                                    <div className={cn("w-2 h-2 rounded-full transition-colors",
                                        data.percentage === 100 ? "bg-emerald-500" :
                                            data.percentage >= 50 ? "bg-cyan-500" :
                                                data.percentage > 0 ? "bg-amber-500" : "bg-orange-400"
                                    )} />
                                </div>
                            )}

                            {/* Progress ring for week/month */}
                            {viewMode !== 'day' && (
                                <div className="mt-3 relative w-10 h-10 flex items-center justify-center">
                                    <svg className="w-full h-full -rotate-90" viewBox="0 0 40 40">
                                        <circle
                                            cx="20" cy="20" r="16"
                                            className="fill-none stroke-current opacity-20"
                                            strokeWidth="4"
                                        />
                                        <circle
                                            cx="20" cy="20" r="16"
                                            className={cn(
                                                "fill-none transition-all duration-700",
                                                data.percentage === 100 ? "stroke-emerald-500" :
                                                    data.percentage >= 50 ? "stroke-cyan-500" :
                                                        data.percentage > 0 ? "stroke-amber-500" : "stroke-orange-400"
                                            )}
                                            strokeWidth="4"
                                            strokeDasharray={100}
                                            strokeDashoffset={100 - data.percentage}
                                            strokeLinecap="round"
                                        />
                                    </svg>
                                    <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold">
                                        {data.percentage}%
                                    </span>
                                </div>
                            )}
                        </button>
                    );
                })}
            </div>
            <div className="absolute left-0 top-0 bottom-0 w-16 bg-gradient-to-r from-background to-transparent pointer-events-none z-20" />
            <div className="absolute right-0 top-0 bottom-0 w-16 bg-gradient-to-l from-background to-transparent pointer-events-none z-20" />
        </div>
    );
};

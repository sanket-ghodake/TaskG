import { useMemo, useState, useEffect, useRef } from 'react';
import type { Task } from '../types';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    LineChart, Line
} from 'recharts';
import {
    format, subDays, startOfDay, subMonths, eachDayOfInterval,
    eachMonthOfInterval
} from 'date-fns';
import { cn } from '../lib/utils';

interface AnalysisProps {
    tasks: Task[];
}

type ChartView = 'week' | 'month' | 'year';

export const AnalysisDashboard = ({ tasks }: AnalysisProps) => {
    const [chartView, setChartView] = useState<ChartView>('week');
    const [chartReady, setChartReady] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    // Delay chart render to avoid dimension issues
    useEffect(() => {
        const timer = setTimeout(() => setChartReady(true), 100);
        return () => clearTimeout(timer);
    }, []);

    const stats = useMemo(() => {
        let rangeData = [];
        const today = startOfDay(new Date());

        if (chartView === 'week') {
            const last7Days = Array.from({ length: 7 }, (_, i) => subDays(today, 6 - i));
            rangeData = last7Days.map(date => ({
                date,
                label: format(date, 'EEE'),
                fullDate: format(date, 'yyyy-MM-dd')
            }));
        } else if (chartView === 'month') {
            const start = subDays(today, 30);
            rangeData = eachDayOfInterval({ start, end: today }).map(date => ({
                date,
                label: format(date, 'd'),
                fullDate: format(date, 'yyyy-MM-dd')
            }));
        } else {
            const start = subMonths(today, 11);
            rangeData = eachMonthOfInterval({ start, end: today }).map(date => ({
                date,
                label: format(date, 'MMM'),
                fullDate: format(date, 'yyyy-MM')
            }));
        }

        const data = rangeData.map(({ label, fullDate }) => {
            let periodTasks = [];
            if (chartView === 'year') {
                periodTasks = tasks.filter(t => t.scheduledAt.startsWith(fullDate));
            } else {
                periodTasks = tasks.filter(t => t.scheduledAt === fullDate);
            }

            const completed = periodTasks.filter(t => t.status === 'completed').length;
            const total = periodTasks.length;

            // Backlog: Count all tasks scheduled on or before this date that are STILL pending
            // OR were completed AFTER this date (they were pending on this date)
            const backlog = chartView === 'year'
                ? 0
                : tasks.filter(t => {
                    // Task was scheduled on or before this date
                    if (t.scheduledAt > fullDate) return false;

                    // If task is still pending, it's backlog
                    if (t.status === 'pending') return true;

                    // If task was completed, check if it was completed AFTER this date
                    // (meaning on this date it was still pending)
                    if (t.status === 'completed' && t.completedOnDate && t.completedOnDate > fullDate) {
                        return true;
                    }

                    return false;
                }).length;

            return {
                name: label,
                completed,
                total,
                backlog,
                pending: periodTasks.filter(t => t.status === 'pending').length,
                rate: total > 0 ? Math.round((completed / total) * 100) : 0
            };
        });

        const totalCompleted = tasks.filter(t => t.status === 'completed').length;
        const totalPotential = tasks.filter(t => t.status !== 'cancelled').length;
        const overallRate = totalPotential > 0 ? Math.round((totalCompleted / totalPotential) * 100) : 0;

        const backlogTrend = data.slice(-7).map(d => d.backlog);
        const isIncreasing = backlogTrend[backlogTrend.length - 1] > backlogTrend[0];

        return {
            data,
            overallRate,
            totalCompleted,
            isIncreasing
        };
    }, [tasks, chartView]);

    return (
        <div className="space-y-8 p-4 md:p-6 overflow-x-hidden" ref={containerRef}>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
                <div className="p-5 md:p-6 rounded-2xl md:rounded-3xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800/30">
                    <p className="text-xs md:text-sm font-medium text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">Overall Completion</p>
                    <h3 className="text-3xl md:text-4xl font-bold mt-2 text-emerald-700 dark:text-emerald-300">{stats.overallRate}%</h3>
                </div>
                <div className="p-5 md:p-6 rounded-2xl md:rounded-3xl bg-cyan-50 dark:bg-cyan-900/20 border border-cyan-200 dark:border-cyan-800/30">
                    <p className="text-xs md:text-sm font-medium text-cyan-600 dark:text-cyan-400 uppercase tracking-wider">Total Tasks Done</p>
                    <h3 className="text-3xl md:text-4xl font-bold mt-2 text-cyan-700 dark:text-cyan-300">{stats.totalCompleted}</h3>
                </div>
                <div className="p-5 md:p-6 rounded-2xl md:rounded-3xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50">
                    <p className="text-xs md:text-sm font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Status</p>
                    <h3 className={cn(
                        "text-xl md:text-2xl font-bold mt-2",
                        stats.isIncreasing ? "text-amber-500" : "text-emerald-500"
                    )}>
                        {stats.isIncreasing ? "⚠️ High Backlog" : "✅ On Track"}
                    </h3>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 md:gap-8">
                <div className="p-4 md:p-6 rounded-2xl md:rounded-3xl bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 flex flex-col" style={{ height: 350 }}>
                    <div className="flex items-center justify-between mb-4 md:mb-6">
                        <h4 className="text-base md:text-lg font-semibold">Activity</h4>
                        <div className="flex gap-1 bg-slate-100 dark:bg-slate-700/50 p-1 rounded-lg">
                            {(['week', 'month', 'year'] as const).map((view) => (
                                <button
                                    key={view}
                                    onClick={() => setChartView(view)}
                                    className={cn(
                                        "px-2 md:px-3 py-1 text-[10px] md:text-xs rounded-md transition-all capitalize",
                                        chartView === view
                                            ? "bg-white dark:bg-slate-600 shadow-sm text-foreground font-bold"
                                            : "text-muted-foreground hover:text-foreground"
                                    )}
                                >
                                    {view}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="flex-1 w-full" style={{ minHeight: 200 }}>
                        {chartReady && (
                            <ResponsiveContainer width="100%" height="100%" minHeight={200}>
                                <BarChart data={stats.data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(0,0,0,0.05)" />
                                    <XAxis
                                        dataKey="name"
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fontSize: 10 }}
                                        interval={chartView === 'month' ? 2 : 0}
                                    />
                                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                                    <Tooltip
                                        contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }}
                                        cursor={{ fill: 'rgba(0,0,0,0.02)' }}
                                    />
                                    <Bar dataKey="completed" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        )}
                    </div>
                </div>

                <div className="p-4 md:p-6 rounded-2xl md:rounded-3xl bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 flex flex-col" style={{ height: 350 }}>
                    <h4 className="text-base md:text-lg font-semibold mb-4 md:mb-6">Backlog Trend</h4>
                    <div className="flex-1 w-full" style={{ minHeight: 200 }}>
                        {chartReady && (
                            <ResponsiveContainer width="100%" height="100%" minHeight={200}>
                                <LineChart data={stats.data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(0,0,0,0.05)" />
                                    <XAxis
                                        dataKey="name"
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fontSize: 10 }}
                                        interval={chartView === 'month' ? 2 : 0}
                                    />
                                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                                    <Tooltip
                                        contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }}
                                    />
                                    <Line
                                        type="monotone"
                                        dataKey="backlog"
                                        stroke="#f59e0b"
                                        strokeWidth={3}
                                        dot={chartView !== 'month' ? { r: 4, fill: '#f59e0b' } : false}
                                    />
                                </LineChart>
                            </ResponsiveContainer>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

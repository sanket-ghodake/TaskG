export type TaskStatus = 'pending' | 'completed' | 'cancelled';

export interface Task {
    id: string;
    text: string;
    status: TaskStatus;
    createdAt: number; // timestamp - when task was actually created
    updatedAt?: number; // timestamp - last modification
    completedAt?: number; // timestamp - when marked complete
    scheduledAt: string; // ISO Date string (YYYY-MM-DD) - the intended date for the task
    completedOnDate?: string; // ISO Date string (YYYY-MM-DD) - the date when task was actually completed
    isLateCompletion?: boolean; // true if task was completed after its scheduled date
}

export interface AppSettings {
    theme: 'light' | 'dark';
}

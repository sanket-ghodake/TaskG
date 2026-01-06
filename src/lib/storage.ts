import { openDB, type IDBPDatabase } from 'idb';
import type { Task } from '../types';

const DB_NAME = 'todo-app-db';
const DB_VERSION = 2; // Bump version to trigger upgrade/migration logic if needed

interface TodoDB {
    tasks: {
        key: string;
        value: Task;
        indexes: { 'scheduledAt': string };
    };
    settings: {
        key: string;
        value: any;
    };
}

let dbPromise: Promise<IDBPDatabase<TodoDB>>;

export const getDB = () => {
    if (!dbPromise) {
        dbPromise = openDB<TodoDB>(DB_NAME, DB_VERSION, {
            upgrade(db, oldVersion, _newVersion, transaction) {
                if (oldVersion < 1) {
                    // Initial creation
                    const taskStore = db.createObjectStore('tasks', { keyPath: 'id' });
                    taskStore.createIndex('scheduledAt', 'scheduledAt');
                    db.createObjectStore('settings');
                }

                // If upgrading from v1 to v2
                if (oldVersion < 2) {
                    if (db.objectStoreNames.contains('profiles')) {
                        db.deleteObjectStore('profiles');
                    }

                    // For 'tasks', access via the versionchange transaction
                    if (db.objectStoreNames.contains('tasks')) {
                        const store = transaction.objectStore('tasks');
                        if (!store.indexNames.contains('scheduledAt')) {
                            store.createIndex('scheduledAt', 'scheduledAt');
                        }
                        if (store.indexNames.contains('profileId')) {
                            store.deleteIndex('profileId');
                        }
                    }
                }
            },
        });
    }
    return dbPromise;
};

export const storage = {
    // Tasks
    async getTasks(): Promise<Task[]> {
        const db = await getDB();
        return db.getAll('tasks');
    },
    async saveTask(task: Task) {
        const db = await getDB();
        await db.put('tasks', task);
    },
    async deleteTask(id: string) {
        const db = await getDB();
        await db.delete('tasks', id);
    },
    async clearAllTasks() {
        const db = await getDB();
        await db.clear('tasks');
    },

    // Settings
    async getSetting<T>(key: string): Promise<T | undefined> {
        const db = await getDB();
        return db.get('settings', key);
    },
    async setSetting(key: string, value: any) {
        const db = await getDB();
        await db.put('settings', value, key);
    },
};

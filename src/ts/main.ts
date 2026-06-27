export {}

enum TaskStatus {
    ToDo = "todo",
    InProgress = "in-progress",
    Completed = "completed"
}

interface ValidationConfig {
    title: { minLength: number; maxLength: number };
    description: { maxLength: number };
}

interface Task {
    id: string;
    title: string;
    description: string;
    status: TaskStatus;
    priority: string;
    dueDate: string;
    createdAt: string;
}

class LocalStorageManager {
    constructor(private storageKey: string) {}

    save(data: any): void {
        try {
            localStorage.setItem(this.storageKey, JSON.stringify(data));
        } catch (e) {
            console.error("Failed to save to localStorage:", e);
        }
    }

    load<T>(): T | null {
        try {
            const item = localStorage.getItem(this.storageKey);
            return item ? JSON.parse(item) : null;
        } catch (e) {
            console.error("Failed to load from localStorage:", e);
            return null;
        }
    }
}

const STORAGE_KEY = "kanban-tasks";

const COLUMNS = [
    { id: TaskStatus.ToDo, title: "To Do", icon: "fa-solid fa-clipboard-list" },
    { id: TaskStatus.InProgress, title: "In Progress", icon: "fa-solid fa-spinner" },
    { id: TaskStatus.Completed, title: "Completed", icon: "fa-solid fa-circle-check" }
];

const CONFIG = {
    MINUTE: 60000,
    HOUR: 3600000,
    DAY: 86400000,
    WEEK_DAYS: 7,
    DUE_SOON_DAYS: 2,
    NOTIFICATION_DURATION: 3000,
    FADE_OUT_DURATION: 300
} as const;

const validation: ValidationConfig = {
    title: { minLength: 3, maxLength: 100 },
    description: { maxLength: 500 }
};

function getElement<T extends HTMLElement>(id: string): T {
    const el = document.getElementById(id);
    if (!el) throw new Error(`Element with id '${id}' not found`);
    return el as T;
}

class KanbanApp {
    private tasks: Task[] = [];
    private editingTaskId: string | null = null;
    private storage = new LocalStorageManager(STORAGE_KEY);

    private formElement = getElement<HTMLFormElement>("task-form");
    private titleInput = getElement<HTMLInputElement>("task-title");
    private descriptionInput = getElement<HTMLTextAreaElement>("task-description");
    private dueDateInput = getElement<HTMLInputElement>("task-due-date");
    private prioritySelect = getElement<HTMLSelectElement>("task-priority");
    private columnsContainer = getElement<HTMLElement>("columns-container");
    private modalOverlay = getElement<HTMLElement>("modal-overlay");
    private addTaskBtn = getElement<HTMLButtonElement>("add-task-btn");
    private closeModalBtn = getElement<HTMLButtonElement>("close-modal-btn");
    private cancelBtn = getElement<HTMLButtonElement>("cancel-btn");
    private charCount = getElement<HTMLElement>("char-count");
    private modalTitle = getElement<HTMLElement>("modal-title");
    private modalIcon = getElement<HTMLElement>("modal-icon");
    private submitBtn = getElement<HTMLButtonElement>("submit-btn");
    private submitBtnText = getElement<HTMLElement>("submit-btn-text");
    private titleError = getElement<HTMLElement>("title-error");
    private dateError = getElement<HTMLElement>("date-error");
    private descriptionError = getElement<HTMLElement>("description-error");

    constructor() {
        this.loadTasks();
        this.bindEvents();
        this.render();
    }

    private loadTasks() {
        this.tasks = this.storage.load<Task[]>() ?? [];
    }

    private saveTasks() {
        this.storage.save(this.tasks);
    }

    private generateId(): string {
        return `task-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    }

    private addTask(data: Omit<Task, "id" | "status" | "createdAt">) {
        const task: Task = {
            id: this.generateId(),
            title: data.title.trim(),
            description: data.description.trim(),
            status: TaskStatus.ToDo,
            priority: data.priority,
            dueDate: data.dueDate,
            createdAt: new Date().toISOString()
        };
        this.tasks.push(task);
        this.saveTasks();
        this.render();
    }

    private updateTaskStatus(id: string, status: TaskStatus) {
        const task = this.tasks.find(t => t.id === id);
        if (task) {
            task.status = status;
            this.saveTasks();
            this.render();
        }
    }

    private deleteTask(id: string) {
        this.tasks = this.tasks.filter(t => t.id !== id);
        this.saveTasks();
        this.render();
    }

    private updateTask(id: string, data: Omit<Task, "id" | "status" | "createdAt">) {
        const task = this.tasks.find(t => t.id === id);
        if (task) {
            task.title = data.title.trim();
            task.description = data.description.trim();
            task.priority = data.priority;
            task.dueDate = data.dueDate;
            this.saveTasks();
            this.render();
        }
    }

    private getTaskById(id: string): Task | undefined {
        return this.tasks.find(t => t.id === id);
    }

    private getTasksByStatus(status: TaskStatus): Task[] {
        return this.tasks.filter(t => t.status === status);
    }

    private bindEvents() {
        this.addTaskBtn.addEventListener("click", () => this.openModal());
        this.closeModalBtn.addEventListener("click", () => this.closeModal());
        this.cancelBtn.addEventListener("click", () => this.closeModal());

        this.modalOverlay.addEventListener("click", (e) => {
            if (e.target === this.modalOverlay) this.closeModal();
        });

        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape" && !this.modalOverlay.classList.contains("hidden")) {
                this.closeModal();
            }
        });

        this.descriptionInput.addEventListener("input", () => {
            const len = this.descriptionInput.value.length;
            this.charCount.textContent = `${len}/500`;
            if (len > 500) {
                this.charCount.classList.add("text-red-500");
                this.charCount.classList.remove("text-slate-400");
            } else {
                this.charCount.classList.remove("text-red-500");
                this.charCount.classList.add("text-slate-400");
            }
        });

        this.titleInput.addEventListener("input", () => this.clearFieldError(this.titleInput, this.titleError));
        this.dueDateInput.addEventListener("input", () => this.clearFieldError(this.dueDateInput, this.dateError));

        this.formElement.addEventListener("submit", (e) => {
            e.preventDefault();
            this.handleFormSubmit();
        });

        this.columnsContainer.addEventListener("click", (e) => {
            const target = e.target as HTMLElement;
            if (target.classList.contains("status-btn")) {
                const taskId = target.dataset.taskId;
                const status = target.dataset.status as TaskStatus;
                if (taskId && status) this.updateTaskStatus(taskId, status);
            }
            if (target.classList.contains("delete-btn")) {
                const taskId = target.dataset.taskId;
                if (taskId) this.deleteTask(taskId);
            }
            if (target.classList.contains("edit-btn")) {
                const taskId = target.dataset.taskId;
                if (taskId) this.openEditModal(taskId);
            }
        });
    }

    private openModal() {
        this.editingTaskId = null;
        this.setModalMode("add");
        this.modalOverlay.classList.remove("hidden");
        this.modalOverlay.classList.add("flex");
        document.body.style.overflow = "hidden";
        this.titleInput.focus();
    }

    private openEditModal(id: string) {
        const task = this.getTaskById(id);
        if (task) {
            this.editingTaskId = id;
            this.setModalMode("edit");
            this.titleInput.value = task.title;
            this.descriptionInput.value = task.description;
            this.dueDateInput.value = task.dueDate;
            this.prioritySelect.value = task.priority;
            this.charCount.textContent = `${task.description.length}/${validation.description.maxLength}`;
            this.modalOverlay.classList.remove("hidden");
            this.modalOverlay.classList.add("flex");
            document.body.style.overflow = "hidden";
            this.titleInput.focus();
        }
    }

    private setModalMode(mode: "add" | "edit") {
        if (mode === "add") {
            this.modalTitle.textContent = "Create New Task";
            this.modalIcon.className = "fa-solid fa-plus-circle text-indigo-500";
            this.submitBtnText.textContent = "Add Task";
            this.submitBtn.querySelector("i")?.classList.replace("fa-save", "fa-plus");
        } else {
            this.modalTitle.textContent = "Edit Task";
            this.modalIcon.className = "fa-solid fa-pen-to-square text-indigo-500";
            this.submitBtnText.textContent = "Save Changes";
            this.submitBtn.querySelector("i")?.classList.replace("fa-plus", "fa-save");
        }
    }

    private closeModal() {
        this.editingTaskId = null;
        this.modalOverlay.classList.add("hidden");
        this.modalOverlay.classList.remove("flex");
        document.body.style.overflow = "";
        this.formElement.reset();
        this.charCount.textContent = `0/${validation.description.maxLength}`;
        this.clearAllErrors();
    }

    private validateForm(): boolean {
        let isValid = true;
        this.clearAllErrors();

        const title = this.titleInput.value.trim();
        if (!title) {
            this.showFieldError(this.titleInput, this.titleError, "Task title is required");
            isValid = false;
        } else if (title.length < validation.title.minLength) {
            this.showFieldError(this.titleInput, this.titleError, `Title must be at least ${validation.title.minLength} characters`);
            isValid = false;
        } else if (title.length > validation.title.maxLength) {
            this.showFieldError(this.titleInput, this.titleError, `Title must be less than ${validation.title.maxLength} characters`);
            isValid = false;
        }

        const dueDate = this.dueDateInput.value;
        if (dueDate) {
            const date = new Date(dueDate);
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            if (date < today) {
                this.showFieldError(this.dueDateInput, this.dateError, "Due date cannot be in the past");
                isValid = false;
            }
        }

        if (this.descriptionInput.value.length > validation.description.maxLength) {
            this.showFieldError(this.descriptionInput, this.descriptionError, `Description must be less than ${validation.description.maxLength} characters`);
            isValid = false;
        }

        return isValid;
    }

    private showFieldError(input: HTMLInputElement | HTMLTextAreaElement, errorEl: HTMLElement, message: string) {
        input.classList.add("border-red-500", "focus:ring-red-500", "focus:border-red-500");
        input.classList.remove("border-slate-300", "focus:ring-indigo-500", "focus:border-indigo-500");
        errorEl.textContent = message;
        errorEl.classList.remove("hidden");
    }

    private clearFieldError(input: HTMLInputElement | HTMLTextAreaElement, errorEl: HTMLElement) {
        input.classList.remove("border-red-500", "focus:ring-red-500", "focus:border-red-500");
        input.classList.add("border-slate-300", "focus:ring-indigo-500", "focus:border-indigo-500");
        errorEl.classList.add("hidden");
    }

    private clearAllErrors() {
        this.clearFieldError(this.titleInput, this.titleError);
        this.clearFieldError(this.dueDateInput, this.dateError);
        this.clearFieldError(this.descriptionInput, this.descriptionError);
    }

    private handleFormSubmit() {
        if (!this.validateForm()) return;

        const data = {
            title: this.titleInput.value,
            description: this.descriptionInput.value,
            dueDate: this.dueDateInput.value,
            priority: this.prioritySelect.value
        };

        if (this.editingTaskId) {
            this.updateTask(this.editingTaskId, data);
            this.closeModal();
            this.showNotification("Task updated successfully!", "success");
        } else {
            this.addTask(data);
            this.closeModal();
            this.showNotification("Task added successfully!", "success");
        }
    }

    private render() {
        this.columnsContainer.innerHTML = "";
        COLUMNS.forEach(col => {
            const columnEl = this.createColumnElement(col);
            this.columnsContainer.appendChild(columnEl);
        });
    }

    private createColumnElement(col: { id: TaskStatus; title: string; icon: string }) {
        const colEl = document.createElement("div");
        colEl.className = "bg-white/60 backdrop-blur-sm rounded-2xl p-5 flex flex-col min-h-[500px] border border-slate-200/50 shadow-sm";
        colEl.dataset.status = col.id;

        const tasksInCol = this.getTasksByStatus(col.id);

        const style = {
            [TaskStatus.ToDo]: { icon: "text-slate-500", bg: "bg-slate-100" },
            [TaskStatus.InProgress]: { icon: "text-amber-500", bg: "bg-amber-50" },
            [TaskStatus.Completed]: { icon: "text-emerald-500", bg: "bg-emerald-50" }
        }[col.id];

        colEl.innerHTML = `
            <div class="flex items-center gap-3 mb-5">
                <div class="w-10 h-10 ${style.bg} rounded-xl flex items-center justify-center">
                    <i class="${col.icon} ${style.icon} text-lg"></i>
                </div>
                <div class="flex-1">
                    <h2 class="font-semibold text-slate-800">${col.title}</h2>
                    <p class="text-xs text-slate-400">${tasksInCol.length} ${tasksInCol.length === 1 ? "task" : "tasks"}</p>
                </div>
            </div>
            <div class="flex-1 flex flex-col gap-4 overflow-y-auto pr-1 -mr-1" id="tasks-${col.id}">
                ${tasksInCol.length === 0 ? `
                    <div class="flex flex-col items-center justify-center py-12 text-slate-400">
                        <i class="fa-regular fa-folder-open text-4xl mb-3 opacity-50"></i>
                        <p class="text-sm">No tasks yet</p>
                        <p class="text-xs mt-1">Click + to add one</p>
                    </div>` : tasksInCol.map(task => this.createTaskCardHTML(task)).join("")}
            </div>
        `;
        return colEl;
    }

    private createTaskCardHTML(task: Task): string {
        const dueDateStr = task.dueDate ? new Date(task.dueDate).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "";
        const isOverdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== TaskStatus.Completed;
        const isDueSoon = task.dueDate && !isOverdue && this.isDueSoon(task.dueDate) && task.status !== TaskStatus.Completed;
        const isCompleted = task.status === TaskStatus.Completed;

        const priorityStyles = {
            high: { bg: "bg-red-50", text: "text-red-600", dot: "bg-red-500", label: "High Priority" },
            medium: { bg: "bg-amber-50", text: "text-amber-600", dot: "bg-amber-500", label: "Medium" },
            low: { bg: "bg-blue-50", text: "text-blue-600", dot: "bg-blue-500", label: "Low" }
        };

        const prio = (task.priority || "medium") as keyof typeof priorityStyles;
        const p = priorityStyles[prio];
        const timeAgo = this.getTimeAgo(task.createdAt);
        const taskNum = this.getTaskNumber(task.id);

        const statusDot = {
            [TaskStatus.ToDo]: "bg-slate-300",
            [TaskStatus.InProgress]: "bg-amber-400",
            [TaskStatus.Completed]: "bg-emerald-500"
        }[task.status];

        return `
            <div class="group bg-white rounded-xl p-4 shadow-sm border border-slate-100 hover:shadow-md hover:border-slate-200 transition-all duration-200 ${isOverdue ? "ring-2 ring-red-100 border-red-200" : ""} ${isCompleted ? "opacity-75" : ""}" data-task-id="${task.id}">
                <div class="flex items-center justify-between mb-3">
                    <div class="flex items-center gap-2">
                        <span class="w-2 h-2 rounded-full ${statusDot}"></span>
                        <span class="text-[10px] font-medium text-slate-400 uppercase tracking-wider">#${taskNum}</span>
                    </div>
                    <div class="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button class="edit-btn text-slate-400 hover:text-indigo-500 hover:bg-indigo-50 w-7 h-7 rounded-lg flex items-center justify-center transition-colors" data-task-id="${task.id}" title="Edit task">
                            <i class="fa-solid fa-pen text-xs pointer-events-none"></i>
                        </button>
                        <button class="delete-btn text-slate-400 hover:text-red-500 hover:bg-red-50 w-7 h-7 rounded-lg flex items-center justify-center transition-colors" data-task-id="${task.id}" title="Delete task">
                            <i class="fa-solid fa-trash-can text-xs pointer-events-none"></i>
                        </button>
                    </div>
                </div>

                <h3 class="font-semibold text-slate-800 mb-2 leading-snug ${isCompleted ? "line-through text-slate-500" : ""}">
                    ${this.escapeHtml(task.title)}
                </h3>

                ${task.description ? `
                <p class="text-slate-500 text-sm mb-4 leading-relaxed line-clamp-2">
                    ${this.escapeHtml(task.description)}
                </p>` : ""}

                <div class="flex flex-wrap items-center gap-2 mb-4">
                    <span class="${p.bg} ${p.text} text-[10px] font-semibold px-2 py-1 rounded-full flex items-center gap-1.5 uppercase tracking-wide">
                        <span class="w-1.5 h-1.5 rounded-full ${p.dot}"></span>
                        ${p.label}
                    </span>
                    
                    ${isOverdue ? `
                    <span class="bg-red-100 text-red-600 text-[10px] font-semibold px-2 py-1 rounded-full uppercase tracking-wide flex items-center gap-1">
                        <i class="fa-solid fa-triangle-exclamation"></i>
                        Overdue
                    </span>` : ""}
                    
                    ${isDueSoon ? `
                    <span class="bg-orange-100 text-orange-600 text-[10px] font-semibold px-2 py-1 rounded-full uppercase tracking-wide">
                        Due Soon
                    </span>` : ""}
                    
                    ${isCompleted ? `
                    <span class="bg-emerald-100 text-emerald-600 text-[10px] font-semibold px-2 py-1 rounded-full uppercase tracking-wide flex items-center gap-1">
                        <i class="fa-solid fa-check"></i>
                        Done
                    </span>` : ""}
                </div>

                <div class="flex items-center gap-3 text-xs text-slate-400 pb-3 mb-3 border-b border-slate-100">
                    ${dueDateStr ? `
                    <div class="flex items-center gap-1.5 ${isOverdue ? "text-red-500" : isDueSoon ? "text-orange-500" : ""}">
                        <i class="fa-regular fa-calendar"></i>
                        <span>${dueDateStr}</span>
                    </div>` : ""}
                    <div class="flex items-center gap-1.5" title="Created ${new Date(task.createdAt).toLocaleString()}">
                        <i class="fa-regular fa-clock"></i>
                        <span>${timeAgo}</span>
                    </div>
                </div>
                
                <div class="flex flex-wrap gap-2">
                    ${this.getStatusButtonsHTML(task)}
                </div>
            </div>
        `;
    }

    private isDueSoon(dueDate: string): boolean {
        const due = new Date(dueDate);
        const now = new Date();
        const diff = Math.ceil((due.getTime() - now.getTime()) / CONFIG.DAY);
        return diff >= 0 && diff <= CONFIG.DUE_SOON_DAYS;
    }

    private getTaskNumber(id: string): string {
        const index = this.tasks.findIndex(t => t.id === id);
        return String(index + 1).padStart(3, "0");
    }

    private getTimeAgo(dateStr: string): string {
        const date = new Date(dateStr);
        const now = Date.now();
        const diff = now - date.getTime();

        const minutes = Math.floor(diff / CONFIG.MINUTE);
        const hours = Math.floor(diff / CONFIG.HOUR);
        const days = Math.floor(diff / CONFIG.DAY);

        if (minutes < 1) return "Just now";
        if (minutes < 60) return `${minutes}m ago`;
        if (hours < 24) return `${hours}h ago`;
        if (days < CONFIG.WEEK_DAYS) return `${days}d ago`;
        return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    }

    private getStatusButtonsHTML(task: Task): string {
        const btnClass = "text-[11px] px-3 py-2 rounded-lg font-semibold transition-all duration-200 flex items-center gap-1.5 hover:scale-105 active:scale-95";

        let html = "";

        if (task.status !== TaskStatus.ToDo) {
            html += `<button class="status-btn ${btnClass} bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-700" data-task-id="${task.id}" data-status="${TaskStatus.ToDo}">
                <i class="fa-solid fa-arrow-rotate-left pointer-events-none"></i> <span class="pointer-events-none">To Do</span>
            </button>`;
        }
        if (task.status !== TaskStatus.InProgress) {
            html += `<button class="status-btn ${btnClass} bg-amber-100 text-amber-700 hover:bg-amber-200" data-task-id="${task.id}" data-status="${TaskStatus.InProgress}">
                <i class="fa-solid fa-play pointer-events-none"></i> <span class="pointer-events-none">Start</span>
            </button>`;
        }
        if (task.status !== TaskStatus.Completed) {
            html += `<button class="status-btn ${btnClass} bg-emerald-100 text-emerald-700 hover:bg-emerald-200" data-task-id="${task.id}" data-status="${TaskStatus.Completed}">
                <i class="fa-solid fa-check pointer-events-none"></i> <span class="pointer-events-none">Complete</span>
            </button>`;
        }

        return html;
    }

    private escapeHtml(text: string): string {
        const div = document.createElement("div");
        div.textContent = text;
        return div.innerHTML;
    }

    private showNotification(message: string, type: string) {
        document.querySelector(".notification")?.remove();

        const notif = document.createElement("div");
        notif.className = `notification ${type}`;
        notif.textContent = message;
        document.body.appendChild(notif);

        setTimeout(() => {
            notif.classList.add("fade-out");
            setTimeout(() => notif.remove(), CONFIG.FADE_OUT_DURATION);
        }, CONFIG.NOTIFICATION_DURATION);
    }
}

document.addEventListener("DOMContentLoaded", () => {
    new KanbanApp();
});
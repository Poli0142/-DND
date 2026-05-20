// ---------- Модель данных ----------
let tasks = [];      // каждый объект: { id, title, desc, status }
let currentFilter = "all";

// цвета для левой границы (просто визуал)
const borderColors = {
    todo: "#5f9db2",
    inprogress: "#e6a157",
    review: "#9b6b9e",
    done: "#68b98f"
};

// DOM элементы
const tasksContainers = {
    todo: document.getElementById("tasks-todo"),
    inprogress: document.getElementById("tasks-inprogress"),
    review: document.getElementById("tasks-review"),
    done: document.getElementById("tasks-done")
};
const countSpans = {
    todo: document.getElementById("count-todo"),
    inprogress: document.getElementById("count-inprogress"),
    review: document.getElementById("count-review"),
    done: document.getElementById("count-done")
};
const globalCounterSpan = document.getElementById("globalCounter");
const notificationDiv = document.getElementById("notificationMsg");

// вспомогательные функции уведомлений
function showMessage(text, isError = false) {
    notificationDiv.innerHTML = isError ? `⚠️ ${text}` : `✅ ${text}`;
    setTimeout(() => {
        if (notificationDiv.innerHTML.includes(text)) {
            notificationDiv.innerHTML = "✨ Перетаскивай задачи между колонками, все изменения сохранятся автоматически.";
        }
    }, 2500);
}

// сохранение в localStorage
function saveToLocal() {
    localStorage.setItem("kanban_tasks", JSON.stringify(tasks));
}

// загрузка из localStorage
function loadFromLocal() {
    const stored = localStorage.getItem("kanban_tasks");
    if (stored) {
        try {
            tasks = JSON.parse(stored);
        } catch(e) { tasks = []; }
    }
    if (!tasks.length) {
        // демо-задачи для примера (учеба / личные / командная)
        tasks = [
            { id: Date.now()+1, title: "Подготовиться к экзамену по математике", desc: "Повторить интегралы, 5 задач", status: "todo" },
            { id: Date.now()+2, title: "Домашнее задание: frontend проект", desc: "Сверстать карточки задач", status: "inprogress" },
            { id: Date.now()+3, title: "Обсудить командный проект", desc: "Созвон в 18:00", status: "todo" },
            { id: Date.now()+4, title: "Закончить презентацию этапа", desc: "Добавить слайды про DnD", status: "review" },
            { id: Date.now()+5, title: "Купить материалы для поделки", desc: "Личное планирование", status: "done" },
            { id: Date.now()+6, title: "Прочитать статью про drag-and-drop", desc: "понять dataTransfer", status: "inprogress" }
        ];
        saveToLocal();
    }
}

// отрисовка доски с учётом фильтра
function renderBoard() {
    // очищаем все контейнеры
    for (let status in tasksContainers) {
        tasksContainers[status].innerHTML = "";
    }
    
    // отображаем задачи по колонкам с учетом фильтра
    const statuses = ["todo", "inprogress", "review", "done"];
    statuses.forEach(status => {
        let tasksToRender = tasks.filter(t => t.status === status);
        if (currentFilter !== "all") {
            tasksToRender = tasksToRender.filter(t => t.status === currentFilter);
        }
        const container = tasksContainers[status];
        if (!container) return;
        if (tasksToRender.length === 0) {
            const emptyDiv = document.createElement("div");
            emptyDiv.className = "empty-msg";
            emptyDiv.innerText = "📭 Нет задач";
            container.appendChild(emptyDiv);
        } else {
            tasksToRender.forEach(task => {
                const card = createTaskCard(task);
                container.appendChild(card);
            });
        }
    });
    
    // обновляем счетчики в колонках (общее количество в каждой колонке без фильтра)
    for (let st of statuses) {
        const count = tasks.filter(t => t.status === st).length;
        if (countSpans[st]) countSpans[st].innerText = count;
    }
    // глобальный счетчик
    globalCounterSpan.innerText = `📊 Всего задач: ${tasks.length}`;
}

// создание DOM карточки с обработчиками
function createTaskCard(task) {
    const card = document.createElement("div");
    card.className = "task-card";
    card.setAttribute("data-id", task.id);
    card.setAttribute("draggable", "true");
    card.style.borderLeftColor = borderColors[task.status] || "#999";
    
    const titleSpan = document.createElement("div");
    titleSpan.className = "task-title";
    titleSpan.innerText = task.title;
    const descSpan = document.createElement("div");
    descSpan.className = "task-desc";
    descSpan.innerText = task.desc || "—";
    
    const actions = document.createElement("div");
    actions.className = "card-actions";
    const editBtn = document.createElement("button");
    editBtn.innerText = "✏️ Ред.";
    editBtn.className = "edit-btn";
    const delBtn = document.createElement("button");
    delBtn.innerText = "🗑️ Удалить";
    delBtn.className = "delete-btn";
    
    editBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        editTask(task.id);
    });
    delBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        deleteTaskById(task.id);
    });
    actions.appendChild(editBtn);
    actions.appendChild(delBtn);
    
    card.appendChild(titleSpan);
    card.appendChild(descSpan);
    card.appendChild(actions);
    
    // drag-and-drop события для карточки
    card.addEventListener("dragstart", handleDragStart);
    card.addEventListener("dragend", handleDragEnd);
    return card;
}

// Переменные для перетаскивания
let draggedItemId = null;

function handleDragStart(e) {
    const card = e.target.closest(".task-card");
    if (!card) return;
    draggedItemId = parseInt(card.getAttribute("data-id"));
    e.dataTransfer.setData("text/plain", draggedItemId);
    e.dataTransfer.effectAllowed = "move";
    card.classList.add("dragging");
    // чтобы визуально было понятно
    e.target.style.opacity = "0.5";
}

function handleDragEnd(e) {
    const card = e.target.closest(".task-card");
    if (card) {
        card.classList.remove("dragging");
        e.target.style.opacity = "";
    }
    // убираем подсветку со всех колонок
    document.querySelectorAll(".column").forEach(col => {
        col.classList.remove("drag-over");
    });
    draggedItemId = null;
}

// настройка зон для drop (колонки)
function setupDropZones() {
    const columns = document.querySelectorAll(".column");
    columns.forEach(column => {
        column.addEventListener("dragover", (e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
            if (!column.classList.contains("drag-over")) {
                column.classList.add("drag-over");
            }
        });
        column.addEventListener("dragleave", () => {
            column.classList.remove("drag-over");
        });
        column.addEventListener("drop", (e) => {
            e.preventDefault();
            column.classList.remove("drag-over");
            const targetColumn = column.closest(".column");
            if (!targetColumn) return;
            const newStatus = targetColumn.getAttribute("data-status");
            if (!newStatus || draggedItemId === null) return;
            // находим задачу
            const taskIndex = tasks.findIndex(t => t.id === draggedItemId);
            if (taskIndex === -1) return;
            const oldStatus = tasks[taskIndex].status;
            if (oldStatus === newStatus) {
                showMessage(`Задача уже в этой колонке`, false);
                return;
            }
            // обновляем статус
            tasks[taskIndex].status = newStatus;
            saveToLocal();
            renderBoard();
            showMessage(`Задача "${tasks[taskIndex].title}" перемещена в ${getStatusName(newStatus)}`, false);
            draggedItemId = null;
        });
    });
}

function getStatusName(status) {
    const map = { todo: "Нужно сделать", inprogress: "В процессе", review: "На проверке", done: "Готово" };
    return map[status] || status;
}

// добавление задачи
function addTask() {
    const titleInput = document.getElementById("taskTitle");
    const descInput = document.getElementById("taskDesc");
    const statusSelect = document.getElementById("taskStatus");
    const title = titleInput.value.trim();
    if (!title) {
        showMessage("Введите название задачи!", true);
        return;
    }
    const newTask = {
        id: Date.now(),
        title: title,
        desc: descInput.value.trim() || "",
        status: statusSelect.value
    };
    tasks.push(newTask);
    saveToLocal();
    renderBoard();
    titleInput.value = "";
    descInput.value = "";
    showMessage(`Задача "${title}" добавлена!`);
}

function deleteTaskById(id) {
    const task = tasks.find(t => t.id === id);
    if (!task) return;
    const confirmDel = confirm(`Удалить задачу "${task.title}"?`);
    if (!confirmDel) return;
    tasks = tasks.filter(t => t.id !== id);
    saveToLocal();
    renderBoard();
    showMessage(`Задача удалена`);
}

function editTask(id) {
    const task = tasks.find(t => t.id === id);
    if (!task) return;
    const newTitle = prompt("Изменить название:", task.title);
    if (newTitle === null) return;
    const newDesc = prompt("Изменить описание:", task.desc);
    if (newTitle !== null && newTitle.trim() !== "") {
        task.title = newTitle.trim();
    }
    if (newDesc !== null) task.desc = newDesc.trim();
    saveToLocal();
    renderBoard();
    showMessage(`Задача обновлена`);
}

// фильтры
function initFilters() {
    const filterBtns = document.querySelectorAll(".filter-btn");
    filterBtns.forEach(btn => {
        btn.addEventListener("click", () => {
            const filterValue = btn.getAttribute("data-filter");
            if (!filterValue) return;
            currentFilter = filterValue;
            filterBtns.forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            renderBoard();
            showMessage(`Фильтр: ${btn.innerText}`);
        });
    });
}

// инициализация всего
function init() {
    loadFromLocal();
    renderBoard();
    setupDropZones();
    initFilters();
    document.getElementById("addTaskBtn").addEventListener("click", addTask);
    // дополнительно разрешить Enter в поле заголовка
    const titleField = document.getElementById("taskTitle");
    titleField.addEventListener("keypress", (e) => {
        if (e.key === "Enter") addTask();
    });
    showMessage("Доска готова! Добавляй задачи и перетаскивай мышкой ✨");
}

// запуск приложения
init();
import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "./api.js";

const filters = [
  { value: "all", label: "All tasks" },
  { value: "pending", label: "In progress" },
  { value: "completed", label: "Completed" },
];

function Icon({ name, size = 18 }) {
  const paths = {
    plus: <path d="M12 5v14m-7-7h14" />,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" /></>,
    trash: <><path d="M3 6h18" /><path d="M8 6V4h8v2m3 0-1 14H6L5 6" /><path d="M10 11v5m4-5v5" /></>,
    close: <path d="m18 6-12 12M6 6l12 12" />,
    spark: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" /><path d="m19 14 1 2.5 2.5 1-2.5 1L19 21l-1-2.5-2.5-1 2.5-1L19 14Z" /></>,
  };

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

function App() {
  const [tasks, setTasks] = useState([]);
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [editingTask, setEditingTask] = useState(null);
  const [apiOnline, setApiOnline] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [busyTaskId, setBusyTaskId] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadTasks = useCallback(async () => {
    const data = await api.getTasks();
    setTasks(data);
  }, []);

  useEffect(() => {
    let active = true;

    api.health()
      .then(() => active && setApiOnline(true))
      .catch(() => active && setApiOnline(false));

    api.getTasks()
      .then((data) => {
        if (active) {
          setTasks(data);
          setApiOnline(true);
        }
      })
      .catch((requestError) => {
        if (active) {
          setApiOnline(false);
          setError(`Could not load tasks: ${requestError.message}`);
        }
      })
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(""), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const completedCount = tasks.filter((task) => task.completed).length;
  const pendingCount = tasks.length - completedCount;
  const visibleTasks = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return tasks.filter((task) => {
      const matchesFilter =
        filter === "all" ||
        (filter === "completed" && task.completed) ||
        (filter === "pending" && !task.completed);
      const matchesQuery =
        !normalizedQuery ||
        task.title.toLowerCase().includes(normalizedQuery) ||
        (task.description || "").toLowerCase().includes(normalizedQuery);
      return matchesFilter && matchesQuery;
    });
  }, [filter, query, tasks]);

  async function handleCreate(event) {
    event.preventDefault();
    if (!title.trim()) return;

    setSaving(true);
    setError("");
    try {
      await api.createTask({
        title: title.trim(),
        description: description.trim() || null,
      });
      setTitle("");
      setDescription("");
      await loadTasks();
      setToast("Task added to your list");
    } catch (requestError) {
      setError(`Could not add task: ${requestError.message}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(task) {
    setBusyTaskId(task.id);
    setError("");
    try {
      await api.updateTask(task.id, { completed: !task.completed });
      await loadTasks();
      setToast(task.completed ? "Task moved back to in progress" : "Task completed");
    } catch (requestError) {
      setError(`Could not update task: ${requestError.message}`);
    } finally {
      setBusyTaskId(null);
    }
  }

  async function handleEdit(event) {
    event.preventDefault();
    if (!editingTask?.title.trim()) return;

    setSaving(true);
    setError("");
    try {
      await api.updateTask(editingTask.id, {
        title: editingTask.title.trim(),
        description: editingTask.description.trim() || null,
      });
      await loadTasks();
      setEditingTask(null);
      setToast("Your changes have been saved");
    } catch (requestError) {
      setError(`Could not save changes: ${requestError.message}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(task) {
    if (!window.confirm(`Delete "${task.title}"? This can't be undone.`)) return;

    setBusyTaskId(task.id);
    setError("");
    try {
      await api.deleteTask(task.id);
      await loadTasks();
      setToast("Task deleted");
    } catch (requestError) {
      setError(`Could not delete task: ${requestError.message}`);
    } finally {
      setBusyTaskId(null);
    }
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="TaskFlow home">
          <span className="brand-mark"><Icon name="check" size={20} /></span>
          <span>taskflow<span className="brand-period">.</span></span>
        </a>
        <div className={`connection ${apiOnline === true ? "is-online" : ""} ${apiOnline === false ? "is-offline" : ""}`}>
          <span className="connection-dot" />
          <span>{apiOnline === null ? "Connecting" : apiOnline ? "All systems normal" : "API unavailable"}</span>
        </div>
      </header>

      <section className="welcome">
        <div className="welcome-copy">
          <div className="eyebrow"><Icon name="spark" size={15} /> YOUR PERSONAL WORKSPACE</div>
          <h1>Make room for <span>great work.</span></h1>
          <p>One step at a time. Keep your day moving forward.</p>
        </div>
        <div className="date-chip">
          <span className="date-chip-label">TODAY</span>
          <span>{new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(new Date())}</span>
        </div>
      </section>

      <section className="stats-grid" aria-label="Task summary">
        <article className="stat-card stat-total">
          <span className="stat-icon"><Icon name="spark" /></span>
          <span className="stat-label">Total tasks</span>
          <strong>{tasks.length}</strong>
          <span className="stat-note">everything on your plate</span>
        </article>
        <article className="stat-card stat-pending">
          <span className="stat-icon"><span className="pending-icon" /></span>
          <span className="stat-label">In progress</span>
          <strong>{pendingCount}</strong>
          <span className="stat-note">ready for your focus</span>
        </article>
        <article className="stat-card stat-completed">
          <span className="stat-icon"><Icon name="check" /></span>
          <span className="stat-label">Completed</span>
          <strong>{completedCount}</strong>
          <span className="stat-note">look at you go</span>
        </article>
      </section>

      <section className="workspace">
        <div className="workspace-heading">
          <div>
            <span className="section-kicker">YOUR WORKSPACE</span>
            <h2>Tasks <span className="task-count">{tasks.length}</span></h2>
          </div>
        </div>

        <form className="create-form" onSubmit={handleCreate}>
          <div className="create-fields">
            <label className="sr-only" htmlFor="task-title">Task title</label>
            <input
              id="task-title"
              type="text"
              placeholder="What needs your attention?"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={255}
              required
            />
            <label className="sr-only" htmlFor="task-description">Task notes (optional)</label>
            <input
              id="task-description"
              type="text"
              placeholder="Add a note (optional)"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </div>
          <button className="primary-button" type="submit" disabled={saving || !title.trim()}>
            <Icon name="plus" size={17} /> Add task
          </button>
        </form>

        {error && (
          <div className="error-banner" role="alert">
            <span>{error}</span>
            <button type="button" onClick={() => setError("")} aria-label="Dismiss error"><Icon name="close" size={16} /></button>
          </div>
        )}

        <div className="task-toolbar">
          <div className="filter-tabs" role="tablist" aria-label="Filter tasks">
            {filters.map((item) => (
              <button
                type="button"
                role="tab"
                aria-selected={filter === item.value}
                className={filter === item.value ? "filter-tab active" : "filter-tab"}
                key={item.value}
                onClick={() => setFilter(item.value)}
              >
                {item.label}
                {item.value === "pending" && <span className="tab-count">{pendingCount}</span>}
              </button>
            ))}
          </div>
          <label className="search-field">
            <Icon name="search" size={17} />
            <span className="sr-only">Search tasks</span>
            <input
              type="search"
              placeholder="Find a task..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            {query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search"><Icon name="close" size={15} /></button>}
          </label>
        </div>

        <div className="task-list" aria-live="polite">
          {loading ? (
            <div className="list-message"><span className="spinner" /> Loading your tasks...</div>
          ) : visibleTasks.length ? (
            visibleTasks.map((task) => (
              <article className={`task-row ${task.completed ? "is-complete" : ""}`} key={task.id}>
                <button
                  type="button"
                  className="task-check"
                  aria-label={task.completed ? `Mark ${task.title} as in progress` : `Mark ${task.title} as completed`}
                  aria-pressed={task.completed}
                  disabled={busyTaskId === task.id}
                  onClick={() => handleToggle(task)}
                >
                  {task.completed && <Icon name="check" size={15} />}
                </button>
                <div className="task-content">
                  <h3>{task.title}</h3>
                  {task.description && <p>{task.description}</p>}
                </div>
                <span className={`task-status ${task.completed ? "status-done" : "status-active"}`}>
                  <span />{task.completed ? "Done" : "In progress"}
                </span>
                <div className="task-actions">
                  <button type="button" aria-label={`Edit ${task.title}`} title="Edit task" onClick={() => setEditingTask({ ...task, description: task.description || "" })}>
                    <Icon name="edit" size={16} />
                  </button>
                  <button type="button" aria-label={`Delete ${task.title}`} title="Delete task" disabled={busyTaskId === task.id} onClick={() => handleDelete(task)}>
                    <Icon name="trash" size={16} />
                  </button>
                </div>
              </article>
            ))
          ) : (
            <div className="empty-state">
              <span className="empty-icon"><Icon name="check" size={24} /></span>
              <h3>{tasks.length === 0 ? "A fresh start." : "Nothing to see here."}</h3>
              <p>{tasks.length === 0 ? "Add your first task above and get the ball rolling." : "Try another filter or search for something else."}</p>
            </div>
          )}
        </div>
      </section>

      <footer className="footer">
        <span>Small steps add up to big things.</span>
        <span>Made for focus <span className="footer-heart">♥</span></span>
      </footer>

      {editingTask && (
        <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setEditingTask(null)}>
          <form className="edit-modal" onSubmit={handleEdit} role="dialog" aria-modal="true" aria-labelledby="edit-heading">
            <div className="modal-heading">
              <div><span className="section-kicker">MAKE IT yours</span><h2 id="edit-heading">Edit task</h2></div>
              <button type="button" className="modal-close" onClick={() => setEditingTask(null)} aria-label="Close dialog"><Icon name="close" /></button>
            </div>
            <label htmlFor="edit-title">Task name</label>
            <input
              id="edit-title"
              type="text"
              value={editingTask.title}
              onChange={(event) => setEditingTask({ ...editingTask, title: event.target.value })}
              maxLength={255}
              required
              autoFocus
            />
            <label htmlFor="edit-description">Notes <span>(optional)</span></label>
            <textarea
              id="edit-description"
              value={editingTask.description}
              onChange={(event) => setEditingTask({ ...editingTask, description: event.target.value })}
              rows={3}
            />
            <div className="modal-actions">
              <button type="button" className="secondary-button" onClick={() => setEditingTask(null)}>Cancel</button>
              <button type="submit" className="primary-button" disabled={saving || !editingTask.title.trim()}>{saving ? "Saving..." : "Save changes"}</button>
            </div>
          </form>
        </div>
      )}

      {toast && <div className="toast" role="status">{toast}</div>}
    </main>
  );
}

export default App;

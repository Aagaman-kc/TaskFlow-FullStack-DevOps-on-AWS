from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from fastapi.middleware.cors import CORSMiddleware

from backend.database import get_connection, create_table

@asynccontextmanager
async def startup_logic(app: FastAPI):
    create_table()
    yield
    print("Shutting down!")

app = FastAPI(
    title="Task Management API",
    lifespan=startup_logic
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

class TaskCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=2000)


class TaskUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    completed: bool | None = None

@app.get("/health")
def health():
    return {"status":"healthy"}

@app.post("/tasks")
def create_task(task: TaskCreate):
    conn = get_connection()
    cur = conn.cursor()
    cur.execute(
        """
        INSERT INTO tasks (title, description)
        VALUES (%s, %s)
        RETURNING id, title, description, completed;
        """,
        (task.title, task.description)
    )
    result = cur.fetchone()
    conn.commit()
    cur.close()
    conn.close()

    return {
        "id": result[0],
        "title": result[1],
        "description": result[2],
        "completed": result[3]
    }


# 1. GET ALL
@app.get("/tasks")
def get_tasks():
    conn = get_connection()
    cur = conn.cursor()

    cur.execute("SELECT id, title, description, completed FROM tasks ORDER BY id;")
    rows = cur.fetchall()

    cur.close()
    conn.close()

    tasks = []
    for row in rows:
        tasks.append({
            "id": row[0],
            "title": row[1],
            "description": row[2],
            "completed": row[3]
        })
    return tasks


# 2. GET ONE
@app.get("/tasks/{task_id}")
def get_task(task_id: int):
    conn = get_connection()
    cur = conn.cursor()

    cur.execute(
        "SELECT id, title, description, completed FROM tasks WHERE id = %s;",
        (task_id,)
    )
    row = cur.fetchone()

    cur.close()
    conn.close()

    if row is None:
        raise HTTPException(status_code=404, detail="Task not found")

    return {
        "id": row[0],
        "title": row[1],
        "description": row[2],
        "completed": row[3]
    }


# 3. UPDATE
@app.put("/tasks/{task_id}")
def update_task(task_id: int, task: TaskUpdate):
    conn = get_connection()
    cur = conn.cursor()

    # Fetch existing task first so omitted fields keep their old values
    cur.execute("SELECT title, description, completed FROM tasks WHERE id = %s;", (task_id,))
    existing = cur.fetchone()

    if existing is None:
        cur.close()
        conn.close()
        raise HTTPException(status_code=404, detail="Task not found")

    title = task.title if task.title is not None else existing[0]
    description = task.description if task.description is not None else existing[1]
    completed = task.completed if task.completed is not None else existing[2]

    cur.execute(
        """
        UPDATE tasks
        SET title = %s, description = %s, completed = %s
        WHERE id = %s
        RETURNING id, title, description, completed;
        """,
        (title, description, completed, task_id)
    )
    row = cur.fetchone()

    conn.commit()
    cur.close()
    conn.close()

    return {
        "id": row[0],
        "title": row[1],
        "description": row[2],
        "completed": row[3]
    }


# 4. DELETE
@app.delete("/tasks/{task_id}")
def delete_task(task_id: int):
    conn = get_connection()
    cur = conn.cursor()

    cur.execute("DELETE FROM tasks WHERE id = %s RETURNING id;", (task_id,))
    row = cur.fetchone()

    conn.commit()
    cur.close()
    conn.close()

    if row is None:
        raise HTTPException(status_code=404, detail="Task not found")

    return {"message": "Task deleted successfully"}
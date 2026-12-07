def test_health(client):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "healthy"}


def test_create_valid_task(client):
    res = client.post(
        "/tasks",
        json={"title": "Write pytest suite", "description": "Add CRUD tests"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["title"] == "Write pytest suite"
    assert data["description"] == "Add CRUD tests"
    assert data["completed"] is False
    assert "id" in data


def test_create_missing_title_returns_422(client):
    res = client.post("/tasks", json={"description": "Missing title"})
    assert res.status_code == 422


def test_create_empty_title_returns_422(client):
    res = client.post("/tasks", json={"title": ""})
    assert res.status_code == 422


def test_list_tasks_empty(client):
    res = client.get("/tasks")
    assert res.status_code == 200
    assert res.json() == []


def test_list_tasks_populated(client):
    client.post("/tasks", json={"title": "Task A"})
    client.post("/tasks", json={"title": "Task B"})
    res = client.get("/tasks")
    assert res.status_code == 200
    assert len(res.json()) == 2


def test_get_existing_task(client):
    created = client.post("/tasks", json={"title": "Single task"}).json()
    res = client.get(f"/tasks/{created['id']}")
    assert res.status_code == 200
    assert res.json()["id"] == created["id"]


def test_get_missing_task_returns_404(client):
    res = client.get("/tasks/999999")
    assert res.status_code == 404


def test_update_existing_task(client):
    created = client.post("/tasks", json={"title": "Before update"}).json()
    res = client.put(
        f"/tasks/{created['id']}",
        json={"title": "After update", "completed": True},
    )
    assert res.status_code == 200
    assert res.json()["title"] == "After update"
    assert res.json()["completed"] is True


def test_update_missing_task_returns_404(client):
    res = client.put("/tasks/999999", json={"title": "Nope"})
    assert res.status_code == 404


def test_delete_existing_task(client):
    created = client.post("/tasks", json={"title": "Delete me"}).json()
    res = client.delete(f"/tasks/{created['id']}")
    assert res.status_code == 200
    assert client.get(f"/tasks/{created['id']}").status_code == 404


def test_delete_missing_task_returns_404(client):
    res = client.delete("/tasks/999999")
    assert res.status_code == 404
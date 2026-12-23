export function publicUser(row) {
  return {
    id: row.id,
    username: row.username,
    created_at: row.created_at,
  };
}

export function publicCourse(row) {
  return {
    id: row.id,
    name: row.name,
    teacher: row.teacher || '',
    term: row.term || '',
    created_at: row.created_at,
    task_count: row.task_count ?? 0,
    todo_count: row.todo_count ?? 0,
  };
}

export function publicTask(row) {
  return {
    id: row.id,
    course_id: row.course_id ?? null,
    course_name: row.course_name ?? null,
    title: row.title,
    type: row.type,
    due_at: row.due_at,
    note: row.note || '',
    status: row.status,
    completed_at: row.completed_at ?? null,
    created_at: row.created_at,
  };
}

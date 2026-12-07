import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { PagedResult, toQueryParams } from '../api/paging';
import { CreateTaskRequest, CrmTask, TaskSearch } from '../api/task-types';

/** Fachada de /api/tasks. La usan la ficha del cliente, el panel "Para hoy" y la sección Tareas. */
@Injectable({ providedIn: 'root' })
export class TasksApi {
  private readonly http = inject(HttpClient);

  list(search: TaskSearch): Observable<PagedResult<CrmTask>> {
    return this.http.get<PagedResult<CrmTask>>('/api/tasks', { params: toQueryParams(search) });
  }

  create(request: CreateTaskRequest): Observable<CrmTask> {
    return this.http.post<CrmTask>('/api/tasks', request);
  }

  complete(id: number): Observable<CrmTask> {
    return this.http.post<CrmTask>(`/api/tasks/${id}/complete`, null);
  }
}

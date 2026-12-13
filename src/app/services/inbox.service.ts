import { Injectable, OnDestroy } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, Subject } from 'rxjs';

export interface PatientRequestItem {
  id: string;
  patient_id: string;
  message_text: string | null;
  medications: string[] | null;
  department: string;
  status: string;
}

export interface PatientRequest {
  id: string;
  patient_id: string;
  department: string;
  status: string;
  created_at: string;
  updated_at: string;
  items: PatientRequestItem[];
}

export interface IngestItem {
  id?: string;
  patient_id: string;
  department: string;
  status: string;
  message_text: string | null;
  medications: string[] | null;
}

@Injectable({ providedIn: 'root' })
export class InboxService implements OnDestroy {
  private readonly apiUrl = 'http://localhost:8000/api/v1';
  private readonly wsUrl  = 'ws://localhost:8000/ws/requests';
  private readonly refreshSubject = new Subject<void>();
  private ws?: WebSocket;

  readonly refresh$ = this.refreshSubject.asObservable();

  constructor(private readonly http: HttpClient) {
    this.connectWS();
  }

  private connectWS(): void {
    this.ws = new WebSocket(this.wsUrl);
    this.ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data['type'] === 'refresh') this.refreshSubject.next();
      } catch { /* ignore malformed frames */ }
    };
    this.ws.onclose = () => setTimeout(() => this.connectWS(), 3000);
    this.ws.onerror = () => this.ws?.close();
  }

  getRequests(department?: string, status = 'Open'): Observable<PatientRequest[]> {
    let params = new HttpParams().set('status', status);
    if (department) params = params.set('department', department);
    return this.http.get<PatientRequest[]>(`${this.apiUrl}/requests`, { params });
  }

  ingest(items: IngestItem[]): Observable<{ processed: number }> {
    return this.http.post<{ processed: number }>(`${this.apiUrl}/ingest`, { items });
  }

  ngOnDestroy(): void {
    this.ws?.close();
    this.refreshSubject.complete();
  }
}

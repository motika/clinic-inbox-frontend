import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { InboxService, PatientRequestItem, PatientRequest } from '../services/inbox.service';

interface ItemForm {
  id?: string;           // present only when editing an existing item
  patient_id: string;
  department: string;
  status: string;
  message_text: string;
  medications: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css'],
})
export class DashboardComponent implements OnInit, OnDestroy {
  readonly departments = ['Dermatology', 'Radiology', 'Primary'];
  selectedDepartment = 'Dermatology';
  requests: PatientRequest[] = [];
  loading = false;
  error: string | null = null;
  successMsg: string | null = null;

  // ingest / edit form modal
  showForm = false;
  submitting = false;
  editingId: string | null = null;
  form: ItemForm = this.emptyForm();

  // items viewer modal
  viewingRequest: PatientRequest | null = null;

  private refreshSub?: Subscription;

  constructor(private readonly inboxService: InboxService) {}

  ngOnInit(): void {
    this.load();
    this.refreshSub = this.inboxService.refresh$.subscribe(() => this.load());
  }

  ngOnDestroy(): void { this.refreshSub?.unsubscribe(); }

  onDepartmentChange(): void { this.load(); }

  load(): void {
    this.loading = true;
    this.error = null;
    this.inboxService.getRequests(this.selectedDepartment).subscribe({
      next: (data) => {
        // keep viewing modal in sync if open
        if (this.viewingRequest) {
          this.viewingRequest = data.find(r => r.id === this.viewingRequest!.id) ?? null;
        }
        this.requests = data;
        this.loading = false;
      },
      error: () => { this.error = 'Could not reach the API. Is the backend running?'; this.loading = false; },
    });
  }

  // ── Items viewer ────────────────────────────────────────────
  openViewer(req: PatientRequest): void {
    this.viewingRequest = req;
  }

  closeViewer(): void {
    this.viewingRequest = null;
  }

  // ── Ingest / Edit form ──────────────────────────────────────
  openNew(): void {
    this.form = this.emptyForm();
    this.editingId = null;
    this.showForm = true;
  }

  openEdit(item: PatientRequestItem): void {
    this.form = {
      id: item.id,
      patient_id: item.patient_id,
      department: item.department,
      status: item.status,
      message_text: item.message_text ?? '',
      medications: item.medications ? item.medications.join(', ') : '',
    };
    this.editingId = item.id;
    this.viewingRequest = null; // close viewer first
    this.showForm = true;
  }

  closeForm(): void {
    this.showForm = false;
    this.editingId = null;
    this.form = this.emptyForm();
  }

  submitItem(): void {
    if (!this.form.patient_id.trim()) return;
    this.submitting = true;
    this.error = null;
    this.successMsg = null;

    const meds = this.form.medications
      ? this.form.medications.split(',').map(m => m.trim()).filter(Boolean)
      : null;

    const item = {
      ...(this.form.id ? { id: this.form.id } : {}),
      patient_id: this.form.patient_id.trim(),
      department: this.form.department,
      status: this.form.status,
      message_text: this.form.message_text || null,
      medications: meds?.length ? meds : null,
    };

    this.inboxService.ingest([item]).subscribe({
      next: () => {
        this.submitting = false;
        this.successMsg = this.editingId ? `Item "${this.editingId}" updated successfully.` : 'Item ingested successfully.';
        this.closeForm();
        setTimeout(() => this.successMsg = null, 4000);
      },
      error: () => {
        this.submitting = false;
        this.error = 'Request failed. Check the console.';
      },
    });
  }

  openCount(req: PatientRequest): number {
    return req.items.filter(i => i.status === 'Open').length;
  }

  private emptyForm(): ItemForm {
    return { patient_id: '', department: 'Dermatology', status: 'Open', message_text: '', medications: '' };
  }
}

import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, tap } from 'rxjs';

export interface HelperResponse {
  msg?: string;
  excptn?: string;
  status?: boolean;
  [key: string]: unknown;
}

export interface ApiErrorResponse {
  statusCode?: number;
  title?: string;
  message?: string;
  traceId?: string;
  detail?: string;
  errors?: Record<string, string[]>;
}

export interface LoginResponse extends HelperResponse {
  username: string;
  user_id: number;
  role_id: number;
  user_status: string;
  active: number;
  admin: boolean;
  can_approve: boolean;
  canApproveTare: string;
  currentPlant: string;
  company_name: string;
  loginStatus: string;
  token: string;
  tokenExpiresAt: string | null;
}

export interface UserSession {
  username: string;
  user_id: number;
  role_id: number;
  currentPlant: string;
  company_name: string;
  admin: boolean;
  can_approve: boolean;
  canApproveTare: string;
  token: string;
  tokenExpiresAt: string | null;
  lastActivityAt: string;
}

export interface AtcRequest {
  atc: string;
  user_id: number;
}

export interface DoATCSwapRequest extends AtcRequest {
  newATC: string;
  trip_id: string;
  reason: string;
  TrxSwapPicking: boolean;
}

export interface DoUpdateDriverRequest extends AtcRequest {
  driver: string;
}

export interface AddDriverManuallyRequest {
  driver_no: number;
  first_name: string;
  last_name: string;
  plant: string;
  third_party: boolean;
  user_id: number;
}

export interface DoUpdateDestinationRequest extends AtcRequest {
  destination: string;
}

export interface DoUpdateReceiverRequest extends AtcRequest {
  receiver: string;
}

export interface DoUpdateTripRequest {
  trip: string;
  user_id: number;
}

export interface AddOnlineTripRequest extends DoUpdateTripRequest {
  atc: string;
}

export interface DoChangeATCGradeRequest extends AtcRequest {
  grade: string;
}

export interface ApprovalRequest {
  id: number;
  requestType: string;
  requestTitle: string;
  atc: string;
  currentValue: string;
  requestedValue: string;
  tripId: string;
  reason: string;
  requestedBy: string;
  requestedOn: string | null;
  status: string;
}

export interface ApprovalActionRequest {
  requestId: number;
  user_id: number;
  comment: string;
}

export interface RecentActivity {
  time: string | null;
  activity: string;
  reference: string;
  plant: string;
  user: string;
  status: string;
}

export interface ReportDataResponse<T = Record<string, unknown>> {
  data: T[];
}

export interface GateReportFilter {
  fromDate: string;
  toDate: string;
  trxType?: string;
  product?: string;
  truckStatus?: string;
}

export interface MaterialReportFilter {
  fromDate: string;
  toDate: string;
  product?: string;
}

export interface TripDetailsReportFilter {
  fromDate: string;
  toDate: string;
  trxType: string;
  driver?: string;
  truckStatus?: string;
  Vehicle?: string;
  createdBy?: string;
}

export interface PostingErrorsReportFilter {
  fromDate: string;
  toDate: string;
}

@Injectable({ providedIn: 'root' })
export class DdsApiService {
  private readonly sessionKey = 'dds-helper-session';
  private readonly baseUrl = '/api';
  private readonly sessionSubject = new BehaviorSubject<UserSession | null>(this.readSession());
  readonly session$ = this.sessionSubject.asObservable();

  constructor(private readonly http: HttpClient) {}

  get session(): UserSession | null {
    return this.sessionSubject.value;
  }

  login(username: string, password: string): Observable<LoginResponse | null> {
    return this.http.post<LoginResponse>(`${this.baseUrl}/Auth/Login`, { username, password }).pipe(
      tap((response) => {
        if (response?.status) {
          this.saveSession({
            username: response.username,
            user_id: response.user_id,
            role_id: response.role_id,
            currentPlant: response.currentPlant,
            company_name: response.company_name,
            admin: response.admin,
            can_approve: response.can_approve,
            canApproveTare: response.canApproveTare,
            token: response.token,
            tokenExpiresAt: response.tokenExpiresAt,
            lastActivityAt: new Date().toISOString()
          });
        }
      })
    );
  }

  logout(): Observable<LoginResponse> {
    const user_id = this.session?.user_id ?? 0;
    return this.http.post<LoginResponse>(`${this.baseUrl}/Auth/LoginOff`, { user_id }).pipe(tap(() => this.clearSession()));
  }

  clearSession(): void {
    localStorage.removeItem(this.sessionKey);
    this.sessionSubject.next(null);
  }

  updateSessionActivity(activityDate = new Date()): void {
    const session = this.readSession();
    if (!session) {
      return;
    }

    localStorage.setItem(this.sessionKey, JSON.stringify({ ...session, lastActivityAt: activityDate.toISOString() }));
  }

  getLastActivityAt(): Date | null {
    const session = this.readSession();
    if (!session?.lastActivityAt) {
      return null;
    }

    const activityDate = new Date(session.lastActivityAt);
    return Number.isNaN(activityDate.getTime()) ? null : activityDate;
  }

  doATCSwap(payload: DoATCSwapRequest): Observable<HelperResponse> {
    return this.http.post<HelperResponse>(`${this.baseUrl}/ATCSwap/DoATCSwap`, payload);
  }

  doChangeATCGrade(payload: DoChangeATCGradeRequest): Observable<HelperResponse> {
    return this.http.post<HelperResponse>(`${this.baseUrl}/ATCGrade/DoChangeATCGrade`, payload);
  }

  doUpdateDriver(payload: DoUpdateDriverRequest): Observable<HelperResponse> {
    return this.http.post<HelperResponse>(`${this.baseUrl}/TripMaintenance/DoUpdateDriver`, payload);
  }

  addDriverManually(payload: AddDriverManuallyRequest): Observable<HelperResponse> {
    return this.http.post<HelperResponse>(`${this.baseUrl}/TripMaintenance/AddDriverManually`, payload);
  }

  doUpdateDestination(payload: DoUpdateDestinationRequest): Observable<HelperResponse> {
    return this.http.post<HelperResponse>(`${this.baseUrl}/TripMaintenance/DoUpdateDestination`, payload);
  }

  doUpdateTrip(payload: DoUpdateTripRequest): Observable<HelperResponse> {
    return this.http.post<HelperResponse>(`${this.baseUrl}/TripMaintenance/DoUpdateTrip`, payload);
  }

  addOnlineTrip(payload: AddOnlineTripRequest): Observable<HelperResponse> {
    return this.http.post<HelperResponse>(`${this.baseUrl}/TripMaintenance/AddOnlineTrip`, payload);
  }

  doUpdateReceiver(payload: DoUpdateReceiverRequest): Observable<HelperResponse> {
    return this.http.post<HelperResponse>(`${this.baseUrl}/Receiver/DoUpdateReceiver`, payload);
  }

  doFetchATCDetails(payload: AtcRequest): Observable<HelperResponse> {
    return this.http.post<HelperResponse>(`${this.baseUrl}/ATCDetails/DoFetchATCDetails`, payload);
  }

  doFetchATCDetailsGate(payload: AtcRequest): Observable<HelperResponse> {
    return this.http.post<HelperResponse>(`${this.baseUrl}/ATCDetails/DoFetchATCDetailsGate`, payload);
  }

  doFetchATcForArchiveDetails(payload: AtcRequest): Observable<HelperResponse> {
    return this.http.post<HelperResponse>(`${this.baseUrl}/ATCDetails/DoFetchATcForArchiveDetails`, payload);
  }

  doFetchATcForTareChangeDetails(payload: AtcRequest): Observable<HelperResponse> {
    return this.http.post<HelperResponse>(`${this.baseUrl}/ATCDetails/DoFetchATcForTareChangeDetails`, payload);
  }

  doFetchATCDetailsForQuantityUpdate(payload: AtcRequest): Observable<HelperResponse> {
    return this.http.post<HelperResponse>(`${this.baseUrl}/ATCDetails/DoFetchATCDetailsForQuantityUpdate`, payload);
  }

  doFetchATcForGrossModif(payload: AtcRequest): Observable<HelperResponse> {
    return this.http.post<HelperResponse>(`${this.baseUrl}/ATCDetails/DoFetchATcForGrossModif`, payload);
  }

  doUpdateOfflineTripTForRepush(payload: AtcRequest): Observable<HelperResponse> {
    return this.http.post<HelperResponse>(`${this.baseUrl}/PostingErrors/DoUpdateOfflineTripTForRepush`, payload);
  }

  doUpdateMolasses(payload: AtcRequest): Observable<HelperResponse> {
    return this.http.post<HelperResponse>(`${this.baseUrl}/PostingErrors/DoUpdateMolasses`, payload);
  }

  doRemoveTripIDForCTES(payload: AtcRequest): Observable<HelperResponse> {
    return this.http.post<HelperResponse>(`${this.baseUrl}/PostingErrors/DoRemoveTripIDForCTES`, payload);
  }

  getPendingApprovals(userId: number): Observable<ApprovalRequest[]> {
    return this.http.get<ApprovalRequest[]>(`${this.baseUrl}/Approvals/Pending/${userId}`);
  }

  approveRequest(payload: ApprovalActionRequest): Observable<HelperResponse> {
    return this.http.post<HelperResponse>(`${this.baseUrl}/Approvals/Approve`, payload);
  }

  declineRequest(payload: ApprovalActionRequest): Observable<HelperResponse> {
    return this.http.post<HelperResponse>(`${this.baseUrl}/Approvals/Decline`, payload);
  }

  getRecentActivities(count = 10): Observable<RecentActivity[]> {
    return this.http.get<RecentActivity[]>(`${this.baseUrl}/Activity/Recent`, { params: { count } });
  }

  getReportDataFilter(params: GateReportFilter): Observable<ReportDataResponse> {
    return this.http.get<ReportDataResponse>(`${this.baseUrl}/Reports/GetReportDataFilter`, { params: this.compactParams(params) });
  }

  getMaterialReport(params: MaterialReportFilter): Observable<ReportDataResponse> {
    return this.http.get<ReportDataResponse>(`${this.baseUrl}/Reports/GetMaterialReport`, { params: this.compactParams(params) });
  }

  getTripDetailsReportDataFilter(params: TripDetailsReportFilter): Observable<ReportDataResponse> {
    return this.http.get<ReportDataResponse>(`${this.baseUrl}/Reports/GetTripDetailsReportDataFilter`, { params: this.compactParams(params) });
  }

  getReportPostingErrors(params: PostingErrorsReportFilter): Observable<ReportDataResponse> {
    return this.http.get<ReportDataResponse>(`${this.baseUrl}/Reports/GetReportPostingErrors`, { params: this.compactParams(params) });
  }

  getReportSTOPostingErrors(params: PostingErrorsReportFilter): Observable<ReportDataResponse> {
    return this.http.get<ReportDataResponse>(`${this.baseUrl}/Reports/GetReportSTOPostingErrors`, { params: this.compactParams(params) });
  }

  getErrorMessage(error: unknown): string {
    if (!(error instanceof HttpErrorResponse)) {
      if (error instanceof Error) {
        return this.normalizeClientErrorMessage(error.message);
      }

      if (error && typeof error === 'object' && 'message' in error) {
        return this.normalizeClientErrorMessage(String((error as { message?: unknown }).message ?? ''));
      }

      return 'DDS Helper could not complete this action. Please refresh the page and try again.';
    }

    if (error.status === 0) {
      return 'DDS Helper is currently unable to connect to the server. Please try again shortly or contact support if the issue continues.';
    }

    const payload = error.error as ApiErrorResponse | string | null;

    if (typeof payload === 'string' && payload.trim()) {
      return payload;
    }

    if (payload && typeof payload === 'object') {
      const validationErrors = this.flattenValidationErrors(payload.errors);
      if (validationErrors) {
        return validationErrors;
      }

      if (payload.message) {
        return this.withTraceId(payload.message, payload.traceId);
      }

      if (payload.title) {
        return this.withTraceId(payload.title, payload.traceId);
      }
    }

    return `Request failed with status ${error.status}. Please try again.`;
  }

  private saveSession(session: UserSession): void {
    localStorage.setItem(this.sessionKey, JSON.stringify(session));
    this.sessionSubject.next(session);
  }

  private readSession(): UserSession | null {
    const value = localStorage.getItem(this.sessionKey);
    if (!value) {
      return null;
    }

    try {
      return JSON.parse(value) as UserSession;
    } catch {
      localStorage.removeItem(this.sessionKey);
      return null;
    }
  }

  private flattenValidationErrors(errors: Record<string, string[]> | undefined): string {
    if (!errors) {
      return '';
    }

    return Object.values(errors)
      .flat()
      .filter(Boolean)
      .join(' ');
  }

  private withTraceId(message: string, traceId: string | undefined): string {
    return traceId ? `${message} Trace ID: ${traceId}` : message;
  }

  private compactParams(params: object): Record<string, string> {
    return Object.entries(params).reduce<Record<string, string>>((query, [key, value]) => {
      if (value !== null && value !== undefined && value !== '') {
        query[key] = String(value);
      }

      return query;
    }, {});
  }

  private normalizeClientErrorMessage(message: string): string {
    const normalized = message.trim();
    const lowerMessage = normalized.toLowerCase();

    if (!normalized) {
      return 'DDS Helper could not complete this action. Please refresh the page and try again.';
    }

    if (lowerMessage.includes('failed to fetch') || lowerMessage.includes('network') || lowerMessage.includes('load failed')) {
      return 'DDS Helper is currently unable to connect to the server. Please confirm the backend is running, then try again.';
    }

    return `DDS Helper encountered a page error: ${normalized}`;
  }
}

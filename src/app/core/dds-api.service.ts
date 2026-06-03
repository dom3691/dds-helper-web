import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, tap } from 'rxjs';

export interface HelperResponse {
  msg?: string;
  excptn?: string;
  status?: boolean;
  [key: string]: unknown;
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
}

export interface UserSession {
  username: string;
  user_id: number;
  role_id: number;
  currentPlant: string;
  company_name: string;
  admin: boolean;
  can_approve: boolean;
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

  login(username: string, password: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.baseUrl}/Auth/Login`, { username, password }).pipe(
      tap((response) => {
        if (response.status) {
          this.saveSession({
            username: response.username,
            user_id: response.user_id,
            role_id: response.role_id,
            currentPlant: response.currentPlant,
            company_name: response.company_name,
            admin: response.admin,
            can_approve: response.can_approve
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

  doATCSwap(payload: DoATCSwapRequest): Observable<HelperResponse> {
    return this.http.post<HelperResponse>(`${this.baseUrl}/ATCSwap/DoATCSwap`, payload);
  }

  doChangeATCGrade(payload: DoChangeATCGradeRequest): Observable<HelperResponse> {
    return this.http.post<HelperResponse>(`${this.baseUrl}/ATCGrade/DoChangeATCGrade`, payload);
  }

  doUpdateDriver(payload: DoUpdateDriverRequest): Observable<HelperResponse> {
    return this.http.post<HelperResponse>(`${this.baseUrl}/TripMaintenance/DoUpdateDriver`, payload);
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
}

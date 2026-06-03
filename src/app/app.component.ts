import { CommonModule } from '@angular/common';
import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable, finalize } from 'rxjs';
import { DdsApiService, HelperResponse, UserSession } from './core/dds-api.service';

type OperationTab =
  | 'swap'
  | 'driver'
  | 'destination'
  | 'online'
  | 'receiver'
  | 'trip'
  | 'grade'
  | 'repush'
  | 'molasses'
  | 'removeTrip'
  | 'fetch'
  | 'gate'
  | 'archive'
  | 'tare'
  | 'quantity'
  | 'gross';

interface NavItem {
  label: string;
  icon: string;
}

interface KpiCard {
  title: string;
  value: string | null;
  delta: string | null;
  tone: 'navy' | 'red' | 'accent' | 'blue';
  icon: string;
}

interface ApprovalItem {
  title: string;
  code: string;
  meta: string;
  priority: string;
  tone: string;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent {
  readonly operationTabs: Array<{ id: OperationTab; label: string }> = [
    { id: 'swap', label: 'ATC Swap' },
    { id: 'driver', label: 'Update Driver' },
    { id: 'destination', label: 'Update Destination' },
    { id: 'online', label: 'Add Online Trip' },
    { id: 'receiver', label: 'Update Receiver' },
    { id: 'trip', label: 'Update Trip' },
    { id: 'grade', label: 'Change Grade' },
    { id: 'repush', label: 'Repush Offline' },
    { id: 'molasses', label: 'Update Molasses' },
    { id: 'removeTrip', label: 'Remove CTES Trip' },
    { id: 'fetch', label: 'Fetch ATC' },
    { id: 'gate', label: 'Gate Details' },
    { id: 'archive', label: 'Archive Details' },
    { id: 'tare', label: 'Tare Change' },
    { id: 'quantity', label: 'Quantity Update' },
    { id: 'gross', label: 'Gross Modify' }
  ];

  readonly navItems: NavItem[] = [
    { label: 'Dashboard', icon: 'home' },
    { label: 'ATC Operations', icon: 'truck' },
    { label: 'Trip Maintenance', icon: 'road' },
    { label: 'Posting Errors', icon: 'warning' },
    { label: 'Gate Access', icon: 'gate' },
    { label: 'Approvals', icon: 'check' },
    { label: 'Reports', icon: 'chart' },
    { label: 'Users', icon: 'users' }
  ];

  readonly kpis: KpiCard[] = [
    { title: 'Pending Swap Requests', value: null, delta: null, tone: 'navy', icon: 'swap' },
    { title: 'Posting Errors', value: null, delta: null, tone: 'red', icon: 'alert' },
    { title: 'Gate Queue', value: null, delta: null, tone: 'accent', icon: 'truck' },
    { title: 'Active Trips', value: null, delta: null, tone: 'blue', icon: 'road' },
    { title: 'Weighed Out Today', value: null, delta: null, tone: 'navy', icon: 'scale' }
  ];

  readonly approvals: ApprovalItem[] = [];
  readonly activity: string[][] = [];
  readonly glance: string[][] = [];
  readonly currentYear = new Date().getFullYear();

  activeTab = signal<OperationTab>('swap');
  toast = signal('');
  toastIsError = signal(false);
  loginToast = signal('');
  isSubmitting = signal(false);
  isLoggingIn = signal(false);
  session = signal<UserSession | null>(null);
  notificationCount = signal<number | null>(null);

  loginForm = {
    username: '',
    password: ''
  };

  form = {
    user_id: 0,
    atc: '',
    newATC: '',
    trip_id: '',
    reason: '',
    vehicle: '',
    driver: '',
    destination: '',
    receiver: '',
    grade: '',
    TrxSwapPicking: false
  };

  activeTitle = computed(() => {
    const titles: Record<OperationTab, string> = {
      swap: 'Validate Swap',
      driver: 'Update Driver',
      destination: 'Update Destination',
      online: 'Add Online Trip',
      receiver: 'Update Receiver',
      trip: 'Update Trip',
      grade: 'Change ATC Grade',
      repush: 'Repush Offline Trip',
      molasses: 'Update Molasses',
      removeTrip: 'Remove CTES Trip',
      fetch: 'Fetch ATC Details',
      gate: 'Fetch Gate Details',
      archive: 'Fetch Archive Details',
      tare: 'Fetch Tare Details',
      quantity: 'Fetch Quantity Details',
      gross: 'Fetch Gross Details'
    };
    return titles[this.activeTab()];
  });

  userInitials = computed(() => {
    const username = this.session()?.username?.trim();
    if (!username) {
      return '--';
    }

    return username
      .split(/\s+/)
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  });

  plantName = computed(() => this.session()?.currentPlant || 'No plant selected');
  profileName = computed(() => this.session()?.username || 'Not signed in');
  profileDetail = computed(() => this.session()?.company_name || 'Login required');

  constructor(private readonly api: DdsApiService) {
    this.session.set(this.api.session);
    if (this.api.session?.user_id) {
      this.form.user_id = this.api.session.user_id;
    }

    this.api.session$.subscribe((session) => {
      this.session.set(session);
      this.form.user_id = session?.user_id ?? 0;
    });
  }

  setTab(tab: OperationTab): void {
    this.activeTab.set(tab);
    this.toast.set('');
    this.toastIsError.set(false);
  }

  login(): void {
    this.loginToast.set('');
    this.isLoggingIn.set(true);

    this.api.login(this.loginForm.username, this.loginForm.password).pipe(finalize(() => this.isLoggingIn.set(false))).subscribe({
      next: (response) => {
        if (!response.status) {
          this.loginToast.set(response.msg || response.excptn || 'Login failed.');
          return;
        }

        this.loginToast.set('');
        this.toastIsError.set(false);
        this.toast.set(`Welcome ${response.username || this.loginForm.username}.`);
      },
      error: (error) => this.loginToast.set(this.api.getErrorMessage(error))
    });
  }

  logout(): void {
    this.api.logout().subscribe({
      next: () => {
        this.toastIsError.set(false);
        this.toast.set('You have been logged out.');
      },
      error: (error) => {
        this.api.clearSession();
        this.toastIsError.set(true);
        this.toast.set(this.api.getErrorMessage(error));
      }
    });
  }

  submitOperation(): void {
    if (!this.session()) {
      this.toast.set('Please log in before running an operation.');
      this.toastIsError.set(true);
      return;
    }

    this.isSubmitting.set(true);
    this.buildRequest().pipe(finalize(() => this.isSubmitting.set(false))).subscribe({
      next: (response: HelperResponse) => {
        this.toastIsError.set(!response.status);
        this.toast.set(response.msg || response.excptn || (response.status ? 'Operation completed successfully.' : 'Operation failed.'));
      },
      error: (error) => {
        this.toastIsError.set(true);
        this.toast.set(this.api.getErrorMessage(error));
      }
    });
  }

  resetForm(): void {
    this.form = {
      user_id: this.session()?.user_id ?? 0,
      atc: '',
      newATC: '',
      trip_id: '',
      reason: '',
      vehicle: '',
      driver: '',
      destination: '',
      receiver: '',
      grade: '',
      TrxSwapPicking: false
    };
    this.toast.set('');
    this.toastIsError.set(false);
  }

  requiresAtc(): boolean {
    return this.activeTab() !== 'trip';
  }

  showTripId(): boolean {
    return ['swap', 'online', 'trip'].includes(this.activeTab());
  }

  private buildRequest(): Observable<HelperResponse> {
    const base = { atc: this.form.atc, user_id: this.form.user_id };

    switch (this.activeTab()) {
      case 'swap':
        return this.api.doATCSwap({
          ...base,
          newATC: this.form.newATC,
          trip_id: this.form.trip_id,
          reason: this.form.reason,
          TrxSwapPicking: this.form.TrxSwapPicking
        });
      case 'driver':
        return this.api.doUpdateDriver({ ...base, driver: this.form.driver });
      case 'destination':
        return this.api.doUpdateDestination({ ...base, destination: this.form.destination });
      case 'online':
        return this.api.addOnlineTrip({ ...base, trip: this.form.trip_id });
      case 'receiver':
        return this.api.doUpdateReceiver({ ...base, receiver: this.form.receiver });
      case 'trip':
        return this.api.doUpdateTrip({ trip: this.form.trip_id, user_id: this.form.user_id });
      case 'grade':
        return this.api.doChangeATCGrade({ ...base, grade: this.form.grade });
      case 'repush':
        return this.api.doUpdateOfflineTripTForRepush(base);
      case 'molasses':
        return this.api.doUpdateMolasses(base);
      case 'removeTrip':
        return this.api.doRemoveTripIDForCTES(base);
      case 'gate':
        return this.api.doFetchATCDetailsGate(base);
      case 'archive':
        return this.api.doFetchATcForArchiveDetails(base);
      case 'tare':
        return this.api.doFetchATcForTareChangeDetails(base);
      case 'quantity':
        return this.api.doFetchATCDetailsForQuantityUpdate(base);
      case 'gross':
        return this.api.doFetchATcForGrossModif(base);
      case 'fetch':
      default:
        return this.api.doFetchATCDetails(base);
    }
  }
}

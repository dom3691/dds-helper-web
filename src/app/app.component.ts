import { CommonModule } from '@angular/common';
import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable, finalize } from 'rxjs';
import { ApprovalRequest, DdsApiService, HelperResponse, RecentActivity, UserSession } from './core/dds-api.service';

type OperationTab =
  | 'swap'
  | 'manualDriver'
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

type WorkspaceSection = 'operations' | 'approvals';
type ConfirmationKind = 'operation' | 'approval';

interface ConfirmationDialog {
  kind: ConfirmationKind;
  title: string;
  message: string;
  confirmText: string;
  tone: 'navy' | 'danger';
  approval?: ApprovalRequest;
  approve?: boolean;
  comment?: string;
}

interface NavItem {
  label: string;
  icon: string;
  section: WorkspaceSection;
  checkerOnly?: boolean;
}

interface KpiCard {
  title: string;
  value: string | null;
  delta: string | null;
  tone: 'navy' | 'red' | 'accent' | 'blue';
  icon: string;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent {
  readonly operationTabs: Array<{ id: OperationTab; label: string; roles?: number[]; checkerOnly?: boolean }> = [
    { id: 'swap', label: 'ATC Swap', roles: [1, 4] },
    { id: 'manualDriver', label: 'Add Driver Manually', roles: [1, 3, 4] },
    { id: 'driver', label: 'Update Driver', roles: [1, 3, 4] },
    { id: 'destination', label: 'Update Destination', roles: [1, 3, 4] },
    { id: 'online', label: 'Add Online Trip', roles: [1, 3, 4] },
    { id: 'receiver', label: 'Update Receiver', roles: [1, 3, 4] },
    { id: 'trip', label: 'Update Trip', roles: [1, 3, 4] },
    { id: 'grade', label: 'Change ATC Grade', roles: [1, 3, 4] },
    { id: 'repush', label: 'Repush Offline', roles: [1, 3, 4] },
    { id: 'molasses', label: 'Update Molasses', roles: [1, 3, 4] },
    { id: 'removeTrip', label: 'Remove CTES Trip', roles: [1, 3, 4] },
    { id: 'fetch', label: 'Fetch ATC', roles: [1, 3, 4] },
    { id: 'gate', label: 'Gate Details', roles: [1, 4, 3009, 3010] },
    { id: 'archive', label: 'Archive Details', roles: [1, 4] },
    { id: 'tare', label: 'Tare Change', roles: [1, 4, 3008], checkerOnly: true },
    { id: 'quantity', label: 'Quantity Update', roles: [1, 4] },
    { id: 'gross', label: 'Gross Modify', roles: [1, 4, 3008], checkerOnly: true }
  ];

  readonly navItems: NavItem[] = [
    { label: 'Operations', icon: 'home', section: 'operations' },
    { label: 'Approvals', icon: 'check', section: 'approvals', checkerOnly: true }
  ];

  readonly glance: string[][] = [];
  readonly currentYear = new Date().getFullYear();

  activeSection = signal<WorkspaceSection>('operations');
  activeTab = signal<OperationTab>('swap');
  toast = signal('');
  toastIsError = signal(false);
  loginToast = signal('');
  isSubmitting = signal(false);
  isLoggingIn = signal(false);
  isLoadingApprovals = signal(false);
  activeApprovalId = signal<number | null>(null);
  confirmation = signal<ConfirmationDialog | null>(null);
  session = signal<UserSession | null>(null);
  notificationCount = signal<number | null>(null);
  pendingApprovals = signal<ApprovalRequest[]>([]);
  recentActivities = signal<RecentActivity[]>([]);
  activityCount = signal(5);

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
    driver_no: null as number | null,
    first_name: '',
    last_name: '',
    plant: '',
    third_party: false,
    driver: '',
    destination: '',
    receiver: '',
    grade: '',
    TrxSwapPicking: false
  };

  activeTitle = computed(() => {
    const titles: Record<OperationTab, string> = {
      swap: 'Validate Swap',
      manualDriver: 'Add Driver',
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
  canApprove = computed(() => this.session()?.can_approve || this.session()?.canApproveTare === 'cat');
  visibleNavItems = computed(() => this.navItems.filter((item) => !item.checkerOnly || this.canApprove()));
  pendingSwapCount = computed(() => this.pendingApprovals().filter((item) => item.requestType === 'ATC SWAP REQUEST').length);
  kpis = computed<KpiCard[]>(() => [
    { title: 'Pending Swap Requests', value: this.pendingSwapCount().toString(), delta: null, tone: 'navy', icon: 'swap' },
    { title: 'Posting Errors', value: null, delta: null, tone: 'red', icon: 'alert' },
    { title: 'Gate Queue', value: null, delta: null, tone: 'accent', icon: 'truck' },
    { title: 'Active Trips', value: null, delta: null, tone: 'blue', icon: 'road' },
    { title: 'Weighed Out Today', value: null, delta: null, tone: 'navy', icon: 'scale' }
  ]);
  visibleOperationTabs = computed(() => {
    const session = this.session();
    if (!session) {
      return [];
    }

    return this.operationTabs.filter((tab) => {
      const roleAllowed = !tab.roles || tab.roles.includes(session.role_id);
      const checkerAllowed = !tab.checkerOnly || this.canApprove();
      return roleAllowed && checkerAllowed;
    });
  });

  constructor(private readonly api: DdsApiService) {
    this.session.set(this.api.session);
    if (this.api.session?.user_id) {
      this.form.user_id = this.api.session.user_id;
      this.form.plant = this.api.session.currentPlant ?? '';
      this.loadApprovals();
      this.loadRecentActivities();
    }

    this.api.session$.subscribe((session) => {
      this.session.set(session);
      this.form.user_id = session?.user_id ?? 0;
      this.form.plant = this.form.plant || session?.currentPlant || '';
      this.ensureVisibleTab();
      if (session?.user_id) {
        this.loadApprovals();
        this.loadRecentActivities();
      } else {
        this.pendingApprovals.set([]);
        this.recentActivities.set([]);
        this.activeSection.set('operations');
      }
    });
  }

  setSection(section: WorkspaceSection): void {
    this.activeSection.set(section);
    this.toast.set('');
    this.toastIsError.set(false);

    if (section === 'approvals') {
      this.loadApprovals();
    }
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
        this.loadApprovals();
        this.loadRecentActivities();
      },
      error: (error) => this.loginToast.set(this.api.getErrorMessage(error))
    });
  }

  logout(): void {
    this.confirmation.set(null);
    this.api.logout().subscribe({
      next: () => {
        this.toastIsError.set(false);
        this.toast.set('You have been logged out.');
        this.recentActivities.set([]);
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

    if (this.activeTab() === 'manualDriver' && !this.hasValidDriverNames()) {
      this.toast.set('First name and last name must contain letters only. Special characters and numbers are not allowed.');
      this.toastIsError.set(true);
      return;
    }

    this.confirmation.set({
      kind: 'operation',
      title: 'Confirm action',
      message: `${this.activeTitle()} will be submitted. Changes that require checker approval will remain pending until approved.`,
      confirmText: 'Continue',
      tone: 'navy'
    });
  }

  confirmDialog(): void {
    const dialog = this.confirmation();
    if (!dialog) {
      return;
    }

    if (dialog.kind === 'operation') {
      this.confirmation.set(null);
      this.runOperation();
      return;
    }

    if (dialog.approval && dialog.approve !== undefined) {
      this.confirmation.set(null);
      this.runApprovalDecision(dialog.approval, dialog.approve, dialog.comment || (dialog.approve ? 'Approved' : 'Declined'));
    }
  }

  closeDialog(): void {
    this.confirmation.set(null);
  }

  updateDialogComment(value: string): void {
    const dialog = this.confirmation();
    if (!dialog) {
      return;
    }

    this.confirmation.set({ ...dialog, comment: value });
  }

  resetForm(): void {
    this.form = {
      user_id: this.session()?.user_id ?? 0,
      atc: '',
      newATC: '',
      trip_id: '',
      reason: '',
      vehicle: '',
      driver_no: null,
      first_name: '',
      last_name: '',
      plant: this.session()?.currentPlant ?? '',
      third_party: false,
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
    return !['trip', 'manualDriver'].includes(this.activeTab());
  }

  showTripId(): boolean {
    return ['swap', 'online', 'trip'].includes(this.activeTab());
  }

  private hasValidDriverNames(): boolean {
    const namePattern = /^[A-Za-z ]+$/;
    return namePattern.test(this.form.first_name.trim()) && namePattern.test(this.form.last_name.trim());
  }

  loadApprovals(): void {
    const session = this.session();
    if (!session?.user_id || !this.canApprove()) {
      this.pendingApprovals.set([]);
      return;
    }

    this.isLoadingApprovals.set(true);
    this.api.getPendingApprovals(session.user_id).pipe(finalize(() => this.isLoadingApprovals.set(false))).subscribe({
      next: (approvals) => {
        this.pendingApprovals.set(approvals ?? []);
        this.notificationCount.set(approvals?.length ?? 0);
      },
      error: (error) => {
        this.toastIsError.set(true);
        this.toast.set(this.api.getErrorMessage(error));
      }
    });
  }

  approveRequest(request: ApprovalRequest): void {
    this.openApprovalDialog(request, true);
  }

  declineRequest(request: ApprovalRequest): void {
    this.openApprovalDialog(request, false);
  }

  approvalMeta(request: ApprovalRequest): string {
    const date = request.requestedOn ? new Date(request.requestedOn).toLocaleString() : 'Date unavailable';
    return `${date} - Requested by ${request.requestedBy || 'Unknown'}`;
  }

  activityTime(activity: RecentActivity): string {
    return activity.time ? new Date(activity.time).toLocaleString() : '--';
  }

  loadRecentActivities(): void {
    if (!this.session()?.user_id) {
      this.recentActivities.set([]);
      return;
    }

    this.api.getRecentActivities(this.activityCount()).subscribe({
      next: (activities) => this.recentActivities.set(activities ?? []),
      error: (error) => {
        this.toastIsError.set(true);
        this.toast.set(this.api.getErrorMessage(error));
      }
    });
  }

  loadMoreActivities(): void {
    this.activityCount.update((count) => count + 5);
    this.loadRecentActivities();
  }

  private openApprovalDialog(request: ApprovalRequest, approve: boolean): void {
    const session = this.session();
    if (!session?.user_id) {
      return;
    }

    this.confirmation.set({
      kind: 'approval',
      title: approve ? 'Approve request' : 'Decline request',
      message: `${request.requestTitle} (${request.atc || 'No reference'}) will be ${approve ? 'approved and applied' : 'declined'}.`,
      confirmText: approve ? 'Approve request' : 'Decline request',
      tone: approve ? 'navy' : 'danger',
      approval: request,
      approve,
      comment: approve ? 'Approved' : 'Declined'
    });
  }

  private runApprovalDecision(request: ApprovalRequest, approve: boolean, comment: string): void {
    const session = this.session();
    if (!session?.user_id) {
      return;
    }

    this.activeApprovalId.set(request.id);
    const payload = { requestId: request.id, user_id: session.user_id, comment };
    const action = approve ? this.api.approveRequest(payload) : this.api.declineRequest(payload);

    action.pipe(finalize(() => this.activeApprovalId.set(null))).subscribe({
      next: (response) => {
        this.toastIsError.set(!response.status);
        this.toast.set(response.msg || (response.status ? 'Request completed successfully.' : 'Request failed.'));
        this.loadApprovals();
        this.loadRecentActivities();
      },
      error: (error) => {
        this.toastIsError.set(true);
        this.toast.set(this.api.getErrorMessage(error));
      }
    });
  }

  private runOperation(): void {
    this.isSubmitting.set(true);
    this.buildRequest().pipe(finalize(() => this.isSubmitting.set(false))).subscribe({
      next: (response: HelperResponse) => {
        this.toastIsError.set(!response.status);
        this.toast.set(response.msg || response.excptn || (response.status ? 'Operation completed successfully.' : 'Operation failed.'));
        if (response.status) {
          this.loadApprovals();
          this.loadRecentActivities();
        }
      },
      error: (error) => {
        this.toastIsError.set(true);
        this.toast.set(this.api.getErrorMessage(error));
      }
    });
  }

  private ensureVisibleTab(): void {
    const tabs = this.visibleOperationTabs();
    if (tabs.length > 0 && !tabs.some((tab) => tab.id === this.activeTab())) {
      this.activeTab.set(tabs[0].id);
    }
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
      case 'manualDriver':
        return this.api.addDriverManually({
          driver_no: Number(this.form.driver_no),
          first_name: this.form.first_name,
          last_name: this.form.last_name,
          plant: this.form.plant,
          third_party: this.form.third_party,
          user_id: this.form.user_id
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

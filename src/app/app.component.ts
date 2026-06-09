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
type FieldErrors = Partial<Record<
  | 'atc'
  | 'newATC'
  | 'trip_id'
  | 'reason'
  | 'driver_no'
  | 'first_name'
  | 'last_name'
  | 'plant'
  | 'driver'
  | 'destination'
  | 'receiver'
  | 'grade',
  string
>>;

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

interface OperationGuidance {
  title: string;
  summary: string;
  notes: string[];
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
    { id: 'repush', label: 'SEND TO POSTING-ERRORS', roles: [1, 3, 4] },
    { id: 'molasses', label: 'Update Molasses', roles: [1, 3, 4] },
    { id: 'removeTrip', label: 'Remove Trip ID', roles: [1, 3, 4] },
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

  readonly atcGrades = [
    { label: 'CHANGE TO 42.5R', value: '42.5R,50KG+BAGGED+CEM2+OBA+LINE+1&2' },
    { label: 'CHANGE TO 32.5R', value: 'CEM II-32.5R -(U)-50KG Bagged Cement' },
    { label: 'CHANGE TO 42.5N', value: 'CEM II-42.5N -(U)-50KG Bagged Cement' },
    { label: 'CH TO BAGM', value: 'BAGBM_ZAM_ZM01' },
    { label: 'CH TO 32.5N', value: 'CEM II-32.5N -(U)-50KG Bagged Cement' }
  ];

  readonly currentYear = new Date().getFullYear();

  activeSection = signal<WorkspaceSection>('operations');
  activeTab = signal<OperationTab>('swap');
  toast = signal('');
  toastIsError = signal(false);
  loginToast = signal('');
  isSubmitting = signal(false);
  isLoggingIn = signal(false);
  isLoadingApprovals = signal(false);
  isLoadingActivities = signal(false);
  activeApprovalId = signal<number | null>(null);
  confirmation = signal<ConfirmationDialog | null>(null);
  session = signal<UserSession | null>(null);
  notificationCount = signal<number | null>(null);
  pendingApprovals = signal<ApprovalRequest[]>([]);
  recentActivities = signal<RecentActivity[]>([]);
  activityCount = signal(5);
  activityLastUpdated = signal<Date | null>(null);
  searchTerm = signal('');
  hasAttemptedSubmit = signal(false);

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
      repush: 'Send to Posting-Errors',
      molasses: 'Update Molasses',
      removeTrip: 'Remove Trip ID',
      fetch: 'Fetch ATC Details',
      gate: 'Fetch Gate Details',
      archive: 'Fetch Archive Details',
      tare: 'Fetch Tare Details',
      quantity: 'Fetch Quantity Details',
      gross: 'Fetch Gross Details'
    };
    return titles[this.activeTab()];
  });

  operationGuidance = computed<OperationGuidance>(() => {
    const guidance: Record<OperationTab, OperationGuidance> = {
      swap: {
        title: 'Before validating an ATC swap',
        summary: 'Use this when a transaction needs to move from one ATC to another under maker-checker approval.',
        notes: [
          'Enter the current ATC in From ATC No. and the replacement ATC in To ATC No.',
          'Pass the trip ID when the swap is tied to a trip transaction.',
          'Tick Swap picking transaction only when the picking transaction should also be swapped.',
          'Add a clear business reason so the checker can approve or decline with context.'
        ]
      },
      manualDriver: {
        title: 'Before adding a driver manually',
        summary: 'Use this when the driver does not already exist in the driver table.',
        notes: [
          'Driver No. must be a positive whole number only.',
          'First name and last name should contain letters and spaces only.',
          'Plant defaults to your current plant but can be reviewed before submission.',
          'Approved requests create the driver with status AV and DDS status ACTIVE.'
        ]
      },
      driver: {
        title: 'Before updating a driver',
        summary: 'Use this when an ATC has the wrong driver details.',
        notes: [
          'Enter the ATC that needs the driver correction.',
          'Pass the new driver value exactly as it should appear after approval.',
          'The change is submitted for checker approval before the transaction is updated.'
        ]
      },
      destination: {
        title: 'Before updating a destination',
        summary: 'Use this when the receiver or destination on an ATC needs correction.',
        notes: [
          'Enter the ATC that requires the destination correction.',
          'Pass the destination value exactly as it should be saved.',
          'The ATC must still be eligible for update; weighed-out transactions may be blocked.',
          'A checker must approve the request before the destination changes.'
        ]
      },
      online: {
        title: 'Before adding an online trip',
        summary: 'Use this when an ATC needs an online trip ID attached.',
        notes: [
          'Enter the ATC number and the online trip ID.',
          'Use the exact trip ID from the source system.',
          'The request remains pending until a checker approves it.'
        ]
      },
      receiver: {
        title: 'Before updating a receiver',
        summary: 'Use this when the receiver/customer name on an ATC needs correction.',
        notes: [
          'Enter the ATC number and the corrected receiver value.',
          'Only submit changes with a verified business reason.',
          'The update follows maker-checker approval before it is applied.'
        ]
      },
      trip: {
        title: 'Before updating a trip',
        summary: 'Use this to validate or update a trip record that is ready for processing.',
        notes: [
          'Enter the trip or ATC identifier in Trip ID.',
          'Confirm the trip is in the expected status before submitting.',
          'The checker approval completes the operational update.'
        ]
      },
      grade: {
        title: 'Before changing ATC grade',
        summary: 'Use this when the grade or item value on an ATC needs correction.',
        notes: [
          'Enter the ATC number that needs the grade change.',
          'Select one of the approved grades from the dropdown; free text is not allowed.',
          'The change is not applied until checker approval is completed.'
        ]
      },
      repush: {
        title: 'Before repushing an offline trip',
        summary: 'Use this when an offline posting error needs to be prepared for repush.',
        notes: [
          'Enter the ATC number with the offline posting issue.',
          'Confirm the transaction is actually in the offline error state.',
          'Approval marks the item for repush.'
        ]
      },
      molasses: {
        title: 'Before updating molasses',
        summary: 'Use this when the item needs to switch between fortified sugar and molasses.',
        notes: [
          'Enter the ATC number to update.',
          'Confirm the current item before submitting.',
          'Checker approval applies the item correction.'
        ]
      },
      removeTrip: {
        title: 'Before removing CTES trip ID',
        summary: 'Use this when a transaction has an invalid CTES trip and delivery combination.',
        notes: [
          'Enter the ATC number with the invalid trip combination.',
          'Approval resets the trip ID for repush handling.',
          'Only use this for confirmed CTES posting errors.'
        ]
      },
      fetch: {
        title: 'Before fetching ATC details',
        summary: 'Use this to inspect ATC details before deciding whether an update is needed.',
        notes: [
          'Enter the ATC number you want to review.',
          'This action is for lookup and validation.',
          'Use the returned details to confirm the next operational action.'
        ]
      },
      gate: {
        title: 'Before fetching gate details',
        summary: 'Use this to review gate-related ATC information.',
        notes: [
          'Enter the ATC number.',
          'Use this when gate access or entry details need verification.',
          'Confirm the plant context before acting on the result.'
        ]
      },
      archive: {
        title: 'Before fetching archive details',
        summary: 'Use this when the active transaction is not enough and archived ATC details are needed.',
        notes: [
          'Enter the ATC number to search in archive data.',
          'Use archive details only for review or correction evidence.',
          'If a change is needed, submit it through the matching operational function.'
        ]
      },
      tare: {
        title: 'Before fetching tare change details',
        summary: 'Use this to review ATC details related to tare change requests.',
        notes: [
          'Enter the ATC number.',
          'Verify the current tare details before taking action.',
          'Checker-only functions remain restricted to approvers.'
        ]
      },
      quantity: {
        title: 'Before fetching quantity update details',
        summary: 'Use this to review ATC details before quantity correction.',
        notes: [
          'Enter the ATC number.',
          'Confirm the current quantity and transaction status.',
          'Use the details to support any follow-up approval request.'
        ]
      },
      gross: {
        title: 'Before fetching gross modification details',
        summary: 'Use this to review ATC details for gross weight modification.',
        notes: [
          'Enter the ATC number.',
          'Confirm the gross weight state before proceeding.',
          'Only authorized checker users can access this function.'
        ]
      }
    };

    return guidance[this.activeTab()];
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
  filteredApprovals = computed(() => {
    const search = this.normalizedSearch();
    const approvals = this.pendingApprovals();
    if (!search) {
      return approvals;
    }

    return approvals.filter((item) =>
      [
        item.requestTitle,
        item.requestType,
        item.atc,
        item.currentValue,
        item.requestedValue,
        item.reason,
        item.requestedBy,
        item.status
      ].some((value) => this.matchesSearch(value, search))
    );
  });
  filteredRecentActivities = computed(() => {
    const search = this.normalizedSearch();
    const activities = this.recentActivities();
    if (!search) {
      return activities;
    }

    return activities.filter((item) =>
      [item.activity, item.reference, item.plant, item.user, item.status].some((value) => this.matchesSearch(value, search))
    );
  });
  activityLastUpdatedLabel = computed(() => {
    const updated = this.activityLastUpdated();
    return updated ? updated.toLocaleString() : 'Not available';
  });
  canLoadMoreActivities = computed(() => this.recentActivities().length >= this.activityCount() && this.recentActivities().length > 0);
  formErrors = computed<FieldErrors>(() => {
    const errors: FieldErrors = {};
    const tab = this.activeTab();

    if (this.requiresAtc() && !this.form.atc.trim()) {
      errors.atc = 'Enter the ATC number.';
    }

    if (tab === 'swap') {
      if (!this.form.newATC.trim()) {
        errors.newATC = 'Enter the destination ATC number.';
      }

      if (!this.form.reason.trim()) {
        errors.reason = 'Enter the reason for the swap.';
      }
    }

    if (this.showTripId()) {
      if (!this.form.trip_id.trim()) {
        errors.trip_id = tab === 'online' ? 'Enter the online trip ID.' : 'Enter the trip ID.';
      } else if (tab === 'online' && !/^\d{1,10}$/.test(this.form.trip_id.trim())) {
        errors.trip_id = 'Online Trip ID must contain only numbers and must not be more than 10 digits.';
      }
    }

    if (tab === 'manualDriver') {
      if (!Number.isInteger(Number(this.form.driver_no)) || Number(this.form.driver_no) <= 0) {
        errors.driver_no = 'Driver number must be a positive whole number.';
      }

      if (!this.hasValidName(this.form.first_name)) {
        errors.first_name = 'Use letters and spaces only.';
      }

      if (!this.hasValidName(this.form.last_name)) {
        errors.last_name = 'Use letters and spaces only.';
      }

      if (!this.form.plant.trim()) {
        errors.plant = 'Enter the plant.';
      }
    }

    if (tab === 'driver' && !this.form.driver.trim()) {
      errors.driver = 'Enter the new driver.';
    }

    if (tab === 'destination' && !this.form.destination.trim()) {
      errors.destination = 'Enter the new destination.';
    }

    if (tab === 'receiver' && !this.form.receiver.trim()) {
      errors.receiver = 'Enter the receiver.';
    }

    if (tab === 'grade' && !this.atcGrades.some((grade) => grade.value === this.form.grade)) {
      errors.grade = 'Select one of the approved ATC grades.';
    }

    return errors;
  });
  hasFormErrors = computed(() => Object.keys(this.formErrors()).length > 0);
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
    this.hasAttemptedSubmit.set(false);
  }

  updateSearch(value: string): void {
    this.searchTerm.set(value);
  }

  clearSearch(): void {
    this.searchTerm.set('');
  }

  selectAtcGrade(grade: string): void {
    this.form.grade = grade;
    this.toast.set('');
    this.toastIsError.set(false);
  }

  sanitizeOnlineTripId(value: string): void {
    if (this.activeTab() !== 'online') {
      return;
    }

    this.form.trip_id = value.replace(/\D/g, '').slice(0, 10);
  }

  allowOnlineTripDigitOnly(event: KeyboardEvent): void {
    if (this.activeTab() !== 'online') {
      return;
    }

    const allowedControlKeys = new Set([
      'Backspace',
      'Delete',
      'Tab',
      'Escape',
      'Enter',
      'ArrowLeft',
      'ArrowRight',
      'ArrowUp',
      'ArrowDown',
      'Home',
      'End'
    ]);

    if (allowedControlKeys.has(event.key) || event.ctrlKey || event.metaKey) {
      return;
    }

    if (!/^\d$/.test(event.key) || this.form.trip_id.length >= 10) {
      event.preventDefault();
    }
  }

  pasteOnlineTripDigitsOnly(event: ClipboardEvent): void {
    if (this.activeTab() !== 'online') {
      return;
    }

    event.preventDefault();
    const pastedValue = event.clipboardData?.getData('text') ?? '';
    this.form.trip_id = `${this.form.trip_id}${pastedValue}`.replace(/\D/g, '').slice(0, 10);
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
    this.hasAttemptedSubmit.set(true);

    if (!this.session()) {
      this.toast.set('Please log in before running an operation.');
      this.toastIsError.set(true);
      return;
    }

    if (this.hasFormErrors()) {
      this.toast.set('Please correct the highlighted fields before continuing.');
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
    this.hasAttemptedSubmit.set(false);
  }

  requiresAtc(): boolean {
    return !['trip', 'manualDriver'].includes(this.activeTab());
  }

  showTripId(): boolean {
    return ['swap', 'online', 'trip'].includes(this.activeTab());
  }

  private hasValidDriverNames(): boolean {
    return this.hasValidName(this.form.first_name) && this.hasValidName(this.form.last_name);
  }

  private hasValidName(value: string): boolean {
    return /^[A-Za-z ]+$/.test(value.trim());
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
      error: () => this.notificationCount.set(this.pendingApprovals().length)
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

    this.isLoadingActivities.set(true);
    this.api.getRecentActivities(this.activityCount()).pipe(finalize(() => this.isLoadingActivities.set(false))).subscribe({
      next: (activities) => {
        this.recentActivities.set(activities ?? []);
        this.activityLastUpdated.set(new Date());
      },
      error: () => this.recentActivities.set(this.recentActivities())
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
          this.hasAttemptedSubmit.set(false);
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

  private normalizedSearch(): string {
    return this.searchTerm().trim().toLowerCase();
  }

  private matchesSearch(value: string | null | undefined, search: string): boolean {
    return (value ?? '').toString().toLowerCase().includes(search);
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

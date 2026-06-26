import { CommonModule } from '@angular/common';
import { Component, HostListener, OnDestroy, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable, finalize } from 'rxjs';
import { ApprovalRequest, DdsApiService, HelperResponse, RecentActivity, ReportDataResponse, UserSession } from './core/dds-api.service';
import {
  ATC_GRADES,
  ConfirmationDialog,
  FieldErrors,
  KpiCard,
  NAV_ITEMS,
  OPERATION_GUIDANCE,
  OPERATION_TABS,
  OPERATION_TITLES,
  OperationTab,
  WorkspaceSection
} from './core/dds-ui.models';
import { OperationFormModel, OperationFormService } from './core/operation-form.service';
import { OperationRequestService } from './core/operation-request.service';

interface ReportFilter {
  fromDate: string;
  toDate: string;
  trxType: string | null;
  product: string;
  truckStatus: string | null;
  driver: string;
  Vehicle: string;
  createdBy: string;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent implements OnDestroy {
  private readonly operationForm = inject(OperationFormService);
  private readonly operationRequests = inject(OperationRequestService);
  private readonly inactivityTimeoutMs = 2 * 60 * 1000;
  private inactivityTimeoutId: ReturnType<typeof setTimeout> | null = null;

  readonly operationTabs = OPERATION_TABS;
  readonly navItems = NAV_ITEMS;
  readonly atcGrades = ATC_GRADES;
  readonly reportTabs = [
    { id: 'gate', label: 'Gate Reports' },
    { id: 'material', label: 'Material Reports' },
    { id: 'trip', label: 'Trip Report' },
    { id: 'posting', label: 'Posting Errors Report' },
    { id: 'stoPosting', label: 'STO Posting Errors Report' }
  ] as const;
  readonly gateTruckStatuses = ['Entry Allowed', 'Weigh-In Successful', 'Weighed Out Successfully', 'Cancelled'];
  readonly gateTransactionTypes = ['ATC', 'Material'];
  readonly tripTruckStatuses = ['Created', 'Approved', 'Dispatched', 'Fuel_Posted', 'CNG_Posted'];
  readonly tripTransactionTypes = ['Trip Creation', 'Trip Closure', 'Trip Cancellation'];
  readonly gateReportColumns = [
    { key: 'atc_no', label: 'atc no' },
    { key: 'customer', label: 'customer' },
    { key: 'truck_no', label: 'truck no.' },
    { key: 'parent_so', label: 'parent so' },
    { key: 'quantity', label: 'qty' },
    { key: 'driver', label: 'driver' },
    { key: 'license', label: 'License' },
    { key: 'entry_datetime', label: 'entery date' },
    { key: 'username', label: 'operator' },
    { key: 'status', label: 'status' },
    { key: 'transaction_type', label: 'trx type' },
    { key: 'fleet_no', label: 'product' },
    { key: 'transporter', label: 'transporter' },
    { key: 'destination', label: 'destination' }
  ];
  readonly materialReportColumns = [
    { key: 'DELIVERY_NO', label: 'delivery no' },
    { key: 'DELIVERY_DOC_TYPE', label: 'type' },
    { key: 'SALES_DOC_TYPE', label: 'trx type' },
    { key: 'ATC', label: 'atc' },
    { key: 'CUSTOMER_NAME', label: 'customer' },
    { key: 'PRODUCT', label: 'product' },
    { key: 'UOM', label: 'UoM' },
    { key: 'DISPATCHED_DATE', label: 'dispatched date' },
    { key: 'TARETIME', label: 'tare time' },
    { key: 'GROSS_TIME', label: 'gross time' },
    { key: 'WAYBILL', label: 'waybill' },
    { key: 'TRUCK_NUMBER', label: 'truck no' },
    { key: 'DRIVER', label: 'driver' },
    { key: 'TARE_WEIGHT', label: 'tare' },
    { key: 'GROSS_WEIGHT', label: 'gross' },
    { key: 'NET', label: 'net' },
    { key: 'DESTINATION', label: 'destination' },
    { key: 'SENDER', label: 'sender' },
    { key: 'Truck_Status', label: 'truck status' }
  ];
  readonly tripCreationReportColumns = [
    { key: 'atc_no', label: 'ATC' },
    { key: 'trip_no', label: 'DDS trip ID' },
    { key: 'trip_id_sap', label: 'SAP trip ID' },
    { key: 'creation_datetime', label: 'Date' },
    { key: 'driver_id_sap', label: 'Driver ID' },
    { key: 'fleet', label: 'Fleet' },
    { key: 'driver_name', label: 'Driver Name' },
    { key: 'source', label: 'Source' },
    { key: 'destination', label: 'Destination' },
    { key: 'status', label: 'Status' },
    { key: 'tms_status', label: 'tms status' },
    { key: 'tms_online_status', label: 'tms online status' },
    { key: 'sold_to_party_sap', label: 'customer' },
    { key: 'cng_allowed', label: 'cng' }
  ];
  readonly tripClosureReportColumns = [
    { key: 'trip_id', label: 'Trip ID' },
    { key: 'waybill', label: 'Waybill' },
    { key: 'closure_date', label: 'Closure Date' },
    { key: 'damaged_qty', label: 'Damaged Qty' },
    { key: 'caked_qty', label: 'Caked Qty' },
    { key: 'short_qty', label: 'Short Qty' },
    { key: 'miss_reason', label: 'Miss Reason' },
    { key: 'driver_id_sap', label: 'Driver ID' },
    { key: 'driver_name', label: 'Driver Name' },
    { key: 'atc_no', label: 'ATC' },
    { key: 'trip_id_sap', label: 'Trip ID (SAP)' },
    { key: 'atc_type', label: 'ATC Type' },
    { key: 'fleet', label: 'Fleet' },
    { key: 'migo_details', label: 'Migo Details' }
  ];
  readonly postingErrorsReportColumns = [
    { key: 'sales_doc_number', label: 'ATC' },
    { key: 'trip_id', label: 'Trip ID' },
    { key: 'quantity', label: 'Qty.' },
    { key: 'sales_type', label: 'Sales Type' },
    { key: 'tare_time', label: 'Weigh-In' },
    { key: 'gross_time', label: 'Weigh-Out' },
    { key: 'tare', label: 'Tare Weight' },
    { key: 'gross', label: 'Gross Weight' },
    { key: 'nett', label: 'Net Weight' },
    { key: 'error_field', label: 'Error Msg' },
    { key: 'vehicle', label: 'Truck No.' },
    { key: 'driver', label: 'Driver' },
    { key: 'parent_sales_order', label: 'BULK Sales Order' }
  ];
  readonly stoPostingErrorsReportColumns = [
    { key: 'po_doc_number', label: 'ATC' },
    { key: 'trip_id', label: 'Trip ID' },
    { key: 'quantity', label: 'Qty.' },
    { key: 'sales_type', label: 'Sales Type' },
    { key: 'tare_time', label: 'Weigh-In' },
    { key: 'gross_time', label: 'Weigh-Out' },
    { key: 'tare', label: 'Tare Weight' },
    { key: 'gross', label: 'Gross Weight' },
    { key: 'nett', label: 'Net Weight' },
    { key: 'error_field', label: 'Error Msg' },
    { key: 'vehicle', label: 'Truck No.' },
    { key: 'driver', label: 'Driver' },
    { key: 'parent_sales_order', label: 'BULK Sales Order' }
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
  isLoadingReports = signal(false);
  activeApprovalId = signal<number | null>(null);
  activeReport = signal<(typeof this.reportTabs)[number]['id']>('gate');
  confirmation = signal<ConfirmationDialog | null>(null);
  session = signal<UserSession | null>(null);
  notificationCount = signal<number | null>(null);
  pendingApprovals = signal<ApprovalRequest[]>([]);
  recentActivities = signal<RecentActivity[]>([]);
  reportRows = signal<Record<string, unknown>[]>([]);
  activityCount = signal(5);
  activityLastUpdated = signal<Date | null>(null);
  searchTerm = signal('');
  hasAttemptedSubmit = signal(false);

  loginForm = {
    username: '',
    password: ''
  };

  form: OperationFormModel = this.operationForm.createDefault();
  reportFilter: ReportFilter = {
    fromDate: '',
    toDate: '',
    trxType: null,
    product: '',
    truckStatus: null,
    driver: '',
    Vehicle: '',
    createdBy: ''
  };

  activeTitle = computed(() => OPERATION_TITLES[this.activeTab()]);
  operationGuidance = computed(() => OPERATION_GUIDANCE[this.activeTab()]);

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
  reportColumns = computed<{ key: string; label: string }[]>(() => {
    if (this.activeReport() === 'gate') {
      return this.gateReportColumns;
    }

    if (this.activeReport() === 'material') {
      return this.materialReportColumns;
    }

    if (this.activeReport() === 'trip' && this.reportFilter.trxType === 'Trip Closure') {
      return this.tripClosureReportColumns;
    }

    if (this.activeReport() === 'trip') {
      return this.tripCreationReportColumns;
    }

    if (this.activeReport() === 'posting') {
      return this.postingErrorsReportColumns;
    }

    if (this.activeReport() === 'stoPosting') {
      return this.stoPostingErrorsReportColumns;
    }

    const row = this.reportRows()[0];
    return row ? Object.keys(row).slice(0, 12).map((key) => ({ key, label: key })) : [];
  });
  reportSectionTitle = computed(() => {
    if (this.activeReport() === 'trip') {
      return this.reportFilter.trxType === 'Trip Closure' ? 'Trip Closure Report' : 'Trip Create Report';
    }

    const active = this.reportTabs.find((report) => report.id === this.activeReport());
    return active?.label ?? 'Report';
  });
  canLoadMoreActivities = computed(() => this.recentActivities().length >= this.activityCount() && this.recentActivities().length > 0);
  formErrors = computed<FieldErrors>(() => this.operationForm.validate(this.activeTab(), this.form, this.atcGrades));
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
    this.api.session$.subscribe((session) => {
      this.session.set(session);
      this.form.user_id = session?.user_id ?? 0;
      this.form.plant = this.form.plant || session?.currentPlant || '';
      this.ensureVisibleTab();
      if (session?.user_id) {
        if (this.isSessionInactive()) {
          this.logoutDueToInactivity();
          return;
        }

        this.api.updateSessionActivity();
        this.scheduleInactivityLogout();
        this.loadApprovals();
        this.loadRecentActivities();
      } else {
        this.clearInactivityLogout();
        this.pendingApprovals.set([]);
        this.recentActivities.set([]);
        this.activeSection.set('operations');
      }
    });
  }

  ngOnDestroy(): void {
    this.clearInactivityLogout();
  }

  @HostListener('document:click')
  @HostListener('document:keydown')
  @HostListener('document:mousemove')
  @HostListener('document:scroll')
  @HostListener('document:touchstart')
  refreshSessionActivity(): void {
    if (!this.session()?.user_id) {
      return;
    }

    this.api.updateSessionActivity();
    this.scheduleInactivityLogout();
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

    this.form.trip_id = this.operationForm.sanitizeOnlineTripId(value);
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
    this.form.trip_id = this.operationForm.sanitizeOnlineTripId(`${this.form.trip_id}${pastedValue}`);
  }

  login(): void {
    this.loginToast.set('');
    this.isLoggingIn.set(true);

    this.api.login(this.loginForm.username, this.loginForm.password).pipe(finalize(() => this.isLoggingIn.set(false))).subscribe({
      next: (response) => {
        if (!response) {
          this.loginToast.set('Login did not return a valid response. Please confirm the backend login endpoint is running correctly.');
          return;
        }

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
    this.clearInactivityLogout();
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
    this.form = this.operationForm.createDefault(this.session());
    this.toast.set('');
    this.toastIsError.set(false);
    this.hasAttemptedSubmit.set(false);
  }

  requiresAtc(): boolean {
    return this.operationForm.requiresAtc(this.activeTab());
  }

  showTripId(): boolean {
    return this.operationForm.showTripId(this.activeTab());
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

  setReport(report: (typeof this.reportTabs)[number]['id']): void {
    this.activeReport.set(report);
    this.reportRows.set([]);

    if (report === 'trip' && !this.reportFilter.trxType) {
      this.reportFilter.trxType = 'Trip Creation';
    }

    if (
      report !== 'trip' &&
      this.reportFilter.trxType &&
      this.tripTransactionTypes.includes(this.reportFilter.trxType)
    ) {
      this.reportFilter.trxType = null;
    }
  }

  loadReport(): void {
    if (!this.session()?.user_id) {
      this.toast.set('Please log in before loading reports.');
      this.toastIsError.set(true);
      return;
    }

    this.toast.set('');
    this.toastIsError.set(false);
    this.isLoadingReports.set(true);

    const reportRequest = this.createReportRequest();
    reportRequest.pipe(finalize(() => this.isLoadingReports.set(false))).subscribe({
      next: (response) => {
        this.reportRows.set(response.data ?? []);
        if ((response.data ?? []).length === 0) {
          this.toast.set('No report records found for the selected filters.');
          this.toastIsError.set(false);
        }
      },
      error: (error) => {
        this.reportRows.set([]);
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
    this.operationRequests.submit(this.activeTab(), this.form).pipe(finalize(() => this.isSubmitting.set(false))).subscribe({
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

  private createReportRequest(): Observable<ReportDataResponse> {
    const base = {
      fromDate: this.reportFilter.fromDate,
      toDate: this.reportFilter.toDate
    };

    switch (this.activeReport()) {
      case 'material':
        return this.api.getMaterialReport({ ...base, product: this.reportFilter.product });
      case 'trip':
        return this.api.getTripDetailsReportDataFilter({
          ...base,
          trxType: this.reportFilter.trxType ?? 'Trip Creation',
          driver: this.reportFilter.driver,
          truckStatus: this.reportFilter.truckStatus ?? undefined,
          Vehicle: this.reportFilter.Vehicle,
          createdBy: this.reportFilter.createdBy
        });
      case 'posting':
        return this.api.getReportPostingErrors(base);
      case 'stoPosting':
        return this.api.getReportSTOPostingErrors(base);
      default:
        return this.api.getReportDataFilter({
          ...base,
          trxType: this.reportFilter.trxType ?? undefined,
          product: this.reportFilter.product,
          truckStatus: this.reportFilter.truckStatus ?? undefined
        });
    }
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

  private scheduleInactivityLogout(): void {
    this.clearInactivityLogout();

    const lastActivityAt = this.api.getLastActivityAt() ?? new Date();
    const remainingMs = this.inactivityTimeoutMs - this.getInactiveDurationMs(lastActivityAt);

    if (remainingMs <= 0) {
      this.logoutDueToInactivity();
      return;
    }

    this.inactivityTimeoutId = setTimeout(() => this.logoutDueToInactivity(), remainingMs);
  }

  private clearInactivityLogout(): void {
    if (this.inactivityTimeoutId) {
      clearTimeout(this.inactivityTimeoutId);
      this.inactivityTimeoutId = null;
    }
  }

  private logoutDueToInactivity(): void {
    if (!this.session()?.user_id) {
      this.clearInactivityLogout();
      return;
    }

    this.confirmation.set(null);
    this.clearInactivityLogout();
    this.api.logout().subscribe({
      next: () => {
        this.toastIsError.set(false);
        this.toast.set('You have been logged out after 2 minutes of inactivity.');
        this.recentActivities.set([]);
      },
      error: () => {
        this.api.clearSession();
        this.toastIsError.set(false);
        this.toast.set('You have been logged out after 2 minutes of inactivity.');
      }
    });
  }

  private isSessionInactive(): boolean {
    const lastActivityAt = this.api.getLastActivityAt();
    return lastActivityAt !== null && this.getInactiveDurationMs(lastActivityAt) >= this.inactivityTimeoutMs;
  }

  private getInactiveDurationMs(lastActivityAt: Date): number {
    return Date.now() - lastActivityAt.getTime();
  }

}
